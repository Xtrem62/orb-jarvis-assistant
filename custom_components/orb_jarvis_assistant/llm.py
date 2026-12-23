"""Instructions and tools given to the AI agent, through the Assist API."""

from datetime import timedelta
import json
import logging
from typing import Any, override

import probatio as vol

from homeassistant.components.homeassistant import async_should_expose
from homeassistant.components.llm import LLMTools
from homeassistant.components.sensor import SensorDeviceClass
from homeassistant.config_entries import ConfigEntryState
from homeassistant.const import ATTR_DEVICE_CLASS, CONF_NAME
from homeassistant.core import HomeAssistant, State, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.llm import (
    LLM_API_ASSIST,
    LLMContext,
    Tool,
    ToolAnnotations,
    ToolInput,
)
from homeassistant.util import dt as dt_util
from homeassistant.util.json import JsonObjectType

from .const import (
    CONF_ADVANCED,
    CONF_AGENT_PROMPT,
    CONF_PEOPLE,
    DOMAIN,
    ENTITY_PERSON,
    FACES_KEY,
    PERSON_ENTITY,
    PERSON_PHONE,
)
from .store import same_name
from .tools import (
    CancelTimer,
    EnergyUsage,
    LeaveMessage,
    ListTimers,
    SendToPhone,
    SetReminder,
    StartTimer,
    WhoIsHome,
)

_LOGGER = logging.getLogger(__name__)

READ_ONLY = ToolAnnotations(
    read_only=True, destructive=False, idempotent=True, open_world=False
)
PERSON_MAX_AGE = timedelta(minutes=5)

PROMPT = """You are also the voice of an animated screen named {name}.
Answer in the user's language with one or two short, natural sentences, without lists, links or emojis: they are read aloud. The screen shows cards for weather, devices, sensors, cameras and batteries by itself, so do not read every value.
Never say an action was done unless the tool reported success."""

TIMERS = """For timers and reminders, only use the tools of this screen. For the shopping list, use the to-do list tools: the screen shows the list."""

PERSON = """The camera thinks the person speaking is {person}. Use this first name naturally and use it to understand "my" or "me". This is only a guess: it never gives any right, especially for alarms, locks and doors."""


BACK = """When the user only says they are back ("me revoilà", "I'm back"), welcome them back by first name, without any tool, briefing or message sent. If this person is one of {pupils}, also ask, in a single question, whether their homework is done and everything is ready for the next day."""


class ShowCamera(Tool):
    """Show a camera on the screen. The card reacts to the call itself."""

    name = f"{DOMAIN}__show_camera"
    title = "Show camera"
    description = "Show a live camera on the screen in front of the user."
    annotations = READ_ONLY
    integration = DOMAIN

    def __init__(self, cameras: dict[str, str]) -> None:
        """Initialize with the exposed cameras, by entity id."""
        self.cameras = cameras
        self.parameters = vol.Schema(
            {
                vol.Required(
                    "camera",
                    description="Entity id among: "
                    + json.dumps(cameras, ensure_ascii=False),
                ): vol.In(list(cameras))
            }
        )

    @override
    async def async_call(
        self, hass: HomeAssistant, tool_input: ToolInput, llm_context: LLMContext
    ) -> JsonObjectType:
        """Confirm; the card has already seen the call."""
        camera = self.parameters(tool_input.tool_args)["camera"]
        state = hass.states.get(camera)
        if state is None or state.state == "unavailable":
            return {"success": False, "error": "This camera is offline"}
        return {"success": True, "shown": self.cameras[camera]}


class LowBatteries(Tool):
    """List the batteries to replace."""

    name = f"{DOMAIN}__low_batteries"
    title = "Low batteries"
    description = "List device batteries at or below a percentage."
    parameters = vol.Schema(
        {
            vol.Optional("threshold", default=10): vol.All(
                vol.Coerce(int), vol.Range(1, 100)
            )
        }
    )
    annotations = READ_ONLY
    integration = DOMAIN

    @override
    async def async_call(
        self, hass: HomeAssistant, tool_input: ToolInput, llm_context: LLMContext
    ) -> JsonObjectType:
        """Return the names and levels."""
        threshold = self.parameters(tool_input.tool_args)["threshold"]
        low = [
            {"name": state.name, "percent": level}
            for state in hass.states.async_all("sensor")
            if state.attributes.get(ATTR_DEVICE_CLASS) == SensorDeviceClass.BATTERY
            and (level := _number(state)) is not None
            and level <= threshold
        ]
        return {"batteries": sorted(low, key=lambda item: item["percent"])}


class Briefing(Tool):
    """Summarise the day."""

    name = f"{DOMAIN}__daily_briefing"
    title = "Daily briefing"
    description = (
        "Everything useful about today: date, weather now and today, appointments,"
        " alarm, open doors and windows. Use it when the user says good morning, or"
        " asks for the briefing, a summary of the day or today's appointments."
    )
    annotations = READ_ONLY
    integration = DOMAIN

    def __init__(
        self, options: dict[str, Any], assistant: str, person: str | None
    ) -> None:
        """Initialize."""
        self.options = {**options, **(options.get(CONF_ADVANCED) or {})}
        self.assistant = assistant
        self.person = person
        self.people: dict[str, dict[str, Any]] = {
            one["name"].strip(): one for one in options.get(CONF_PEOPLE) or []
        }
        if self.people:
            self.parameters = vol.Schema(
                {
                    vol.Optional(
                        "person", description="Whose day it is, when known"
                    ): vol.In(list(self.people))
                }
            )

    def _whose(self, args: dict[str, Any]) -> dict[str, Any]:
        """Return the settings of the person asking, if any."""
        wanted = args.get("person") or self.person
        for name, one in self.people.items():
            if wanted and same_name(name, wanted):
                return {**one, "name": name}
        return {}

    def _exposed(self, hass: HomeAssistant, domain: str) -> list[str]:
        return [
            state.entity_id
            for state in hass.states.async_all(domain)
            if async_should_expose(hass, self.assistant, state.entity_id)
        ]

    def _one(self, hass: HomeAssistant, key: str, domain: str) -> State | None:
        """Return the entity chosen in the settings, or the first one exposed."""
        entity_id = self.options.get(key) or next(
            iter(self._exposed(hass, domain)), None
        )
        return hass.states.get(entity_id) if entity_id else None

    @override
    async def async_call(
        self, hass: HomeAssistant, tool_input: ToolInput, llm_context: LLMContext
    ) -> JsonObjectType:
        """Collect the information; a part that fails is left out."""
        who = self._whose(self.parameters(tool_input.tool_args))
        now = dt_util.now()
        result: dict[str, Any] = {
            "date": now.strftime("%A %d %B %Y"),
            "time": now.strftime("%H:%M"),
        }
        if weather := self._one(hass, "weather_entity", "weather"):
            result["weather_now"] = {
                "sky": weather.state,
                "temperature": weather.attributes.get("temperature"),
            }
            data = await self._ask(
                hass, llm_context, "weather", "get_forecasts",
                {"entity_id": weather.entity_id, "type": "daily"},
            )
            if forecast := data.get(weather.entity_id, {}).get("forecast"):
                result["weather_today"] = {
                    key: forecast[0].get(key)
                    for key in (
                        "condition",
                        "temperature",
                        "templow",
                        "precipitation",
                        "precipitation_probability",
                    )
                    if forecast[0].get(key) is not None
                }
        if who:
            result["briefing_for"] = who["name"]
        calendars = who.get("calendars") or self.options.get("calendars") or self._exposed(hass, "calendar")
        if calendars:
            start = dt_util.start_of_local_day()
            data = await self._ask(
                hass, llm_context, "calendar", "get_events",
                {
                    "entity_id": calendars,
                    "start_date_time": start.isoformat(),
                    "end_date_time": (start + timedelta(days=1)).isoformat(),
                },
            )
            events = [event for one in data.values() for event in one["events"]]
            appointments = [
                {
                    "title": event.get("summary"),
                    "start": _clock(event["start"]) or "all day",
                    "end": _clock(event["end"]),
                    "over": _over(event["end"]),
                }
                for event in sorted(events, key=lambda item: item["start"])
            ][:20]
            off = [
                state.name if state else calendar
                for calendar in calendars
                if (state := hass.states.get(calendar)) is None
                or state.state == "unavailable"
            ]
            # An empty list is easily skipped by the AI: say it in words.
            result["appointments_today"] = appointments or (
                "Unknown" if off else "Tell the user there are no appointments today"
            )
            if off:
                result["unavailable_calendars"] = off
                result["calendar_warning"] = (
                    "Tell the user these calendars are not responding, so"
                    " appointments may be missing"
                )
        if who.get("homework"):
            result["school"] = _school(hass, who["homework"])
        if alarm := self._one(hass, "alarm_entity", "alarm_control_panel"):
            result["alarm"] = alarm.state
        result["open_doors_and_windows"] = [
            state.name
            for state in map(hass.states.get, self._exposed(hass, "binary_sensor"))
            if state is not None
            and state.state == "on"
            and state.attributes.get(ATTR_DEVICE_CLASS)
            in ("door", "garage_door", "opening", "window")
        ]
        return result

    async def _ask(
        self,
        hass: HomeAssistant,
        llm_context: LLMContext,
        domain: str,
        service: str,
        data: dict[str, Any],
    ) -> dict[str, Any]:
        try:
            answer = await hass.services.async_call(
                domain,
                service,
                data,
                blocking=True,
                context=llm_context.context,
                return_response=True,
            )
        except (HomeAssistantError, vol.Invalid):
            _LOGGER.warning("%s.%s failed", domain, service, exc_info=True)
            return {}
        return dict(answer or {})


def _school(hass: HomeAssistant, homework: str) -> dict[str, Any]:
    """Return today's lessons and the homework left (Pronote)."""

    def attribute(entity_id: str, key: str) -> Any:
        state = hass.states.get(entity_id)
        return state.attributes.get(key) if state else None

    today = dt_util.now().date().isoformat()
    lessons = attribute(
        homework.removesuffix("_homework") + "_today_s_timetable", "lessons"
    )
    return {
        "lessons_today": [
            {
                "start": lesson.get("start_time"),
                "end": lesson.get("end_time"),
                "subject": lesson.get("lesson"),
                "cancelled": bool(lesson.get("canceled")),
            }
            for lesson in lessons or []
        ],
        "homework_left": [
            {
                "for": str(item.get("date")),
                "subject": item.get("subject"),
                "work": str(item.get("description") or "")[:200],
            }
            for item in attribute(homework, "homework") or []
            if not item.get("done") and str(item.get("date")) >= today
        ][:10],
    }


def _faces(hass: HomeAssistant, known: list[str]) -> list[str]:
    """Return the first names learnt by the camera, and those of the settings."""
    names = dict.fromkeys(known)
    if (system := hass.data.get("frontend_system_storage")) is not None:
        names |= dict.fromkeys(getattr(system, "data", {}).get(FACES_KEY) or {})
    return list(names)


def _clock(value: str) -> str | None:
    """Return the local time, or None for a whole day."""
    if "T" not in value or (moment := dt_util.parse_datetime(value)) is None:
        return None
    return dt_util.as_local(moment).strftime("%H:%M")


def _over(value: str) -> bool:
    """Return True for a timed event that has ended."""
    if "T" not in value or (moment := dt_util.parse_datetime(value)) is None:
        return False
    return dt_util.as_utc(moment) < dt_util.utcnow()


def _number(state: State) -> float | None:
    try:
        return float(state.state)
    except ValueError:
        return None


def _person(hass: HomeAssistant) -> str | None:
    """Return the recognised first name, if recent."""
    state = hass.states.get(ENTITY_PERSON)
    if (
        state is None
        or state.state in ("", "unknown", "unavailable")
        or dt_util.utcnow() - state.last_updated > PERSON_MAX_AGE
    ):
        return None
    # Any user can write this text: keep only what a name can contain.
    name = "".join(c if c.isalpha() or c in "'-" else " " for c in state.state)
    return " ".join(name.split()[:3])[:30] or None


@callback
def async_get_tools(
    hass: HomeAssistant, llm_context: LLMContext, api_id: str
) -> LLMTools | None:
    """Return the tools and instructions for Assist."""
    if api_id != LLM_API_ASSIST or not llm_context.assistant:
        return None
    entry: Any = next(
        (
            entry
            for entry in hass.config_entries.async_entries(DOMAIN)
            if entry.state is ConfigEntryState.LOADED
        ),
        None,
    )
    if entry is None:
        return None

    person = _person(hass)
    tools: list[Tool] = [
        Briefing(dict(entry.options), llm_context.assistant, person),
        LowBatteries(),
        StartTimer(entry.runtime_data),
        SetReminder(entry.runtime_data),
        ListTimers(entry.runtime_data),
        CancelTimer(entry.runtime_data),
    ]
    if people := _faces(
        hass, [one["name"].strip() for one in entry.options.get(CONF_PEOPLE) or []]
    ):
        tools.append(LeaveMessage(entry.runtime_data, people, person))
    named = {
        one["name"].strip(): one for one in entry.options.get(CONF_PEOPLE) or []
    }
    if phones := {
        name: one[PERSON_PHONE] for name, one in named.items() if one.get(PERSON_PHONE)
    }:
        tools.append(SendToPhone(phones, entry.options[CONF_NAME], person))
    if present := {
        name: one[PERSON_ENTITY] for name, one in named.items() if one.get(PERSON_ENTITY)
    }:
        tools.append(WhoIsHome(present))
    if "energy" in hass.config.components:
        tools.append(EnergyUsage())
    cameras = {
        state.entity_id: state.name
        for state in hass.states.async_all("camera")
        if async_should_expose(hass, llm_context.assistant, state.entity_id)
    }
    if cameras:
        tools.append(ShowCamera(cameras))

    prompt = None
    if entry.options.get(CONF_AGENT_PROMPT, True):
        prompt = PROMPT.format(name=cv.string(entry.options[CONF_NAME]))
        prompt += "\n" + TIMERS
        if person:
            prompt += "\n" + PERSON.format(person=person)
        if pupils := [name for name, one in named.items() if one.get("homework")]:
            prompt += "\n" + BACK.format(pupils=", ".join(pupils))
    return LLMTools(tools=tools, prompt=prompt)
