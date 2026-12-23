"""Tools for timers, reminders, messages and energy."""

from collections import defaultdict
from datetime import timedelta
import logging
from typing import Any, override

import probatio as vol

from homeassistant.const import STATE_HOME, STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.llm import LLMContext, Tool, ToolAnnotations, ToolInput
from homeassistant.util import dt as dt_util
from homeassistant.util.json import JsonObjectType

from .const import DOMAIN
from .store import OrbData, Timer, same_name

_LOGGER = logging.getLogger(__name__)

CHANGES = ToolAnnotations(destructive=False, open_world=False)
READ_ONLY = ToolAnnotations(
    read_only=True, destructive=False, idempotent=True, open_world=False
)
MAX_TIMER = timedelta(hours=24)
MAX_REMINDER = timedelta(days=366)
# The Android app takes messages starting with these words for orders.
PHONE_COMMANDS = ("command_", "clear_", "remove_", "delete_", "request_", "update_", "tts")


def _describe(timer: Timer) -> dict[str, Any]:
    end = dt_util.parse_datetime(timer["end"], raise_on_error=True)
    return {
        "id": timer["id"],
        "kind": timer["kind"],
        "name": timer["name"],
        "ends_at": dt_util.as_local(end).strftime("%Y-%m-%d %H:%M:%S"),
        "seconds_left": max(0, round((end - dt_util.utcnow()).total_seconds())),
    }


class DataTool(Tool):
    """A tool using what the assistant remembers."""

    annotations = CHANGES
    integration = DOMAIN

    def __init__(self, data: OrbData) -> None:
        """Initialize."""
        self.data = data


class StartTimer(DataTool):
    """Start a countdown."""

    name = f"{DOMAIN}__start_timer"
    title = "Start timer"
    description = (
        "Start a countdown shown on the screen, which rings at the end."
        " Use it for a duration, like 10 minutes for the pasta."
    )
    parameters = vol.Schema(
        {
            vol.Optional("name", default="", description="What it is for"): str,
            vol.Optional("hours", default=0): vol.All(vol.Coerce(int), vol.Range(0, 24)),
            vol.Optional("minutes", default=0): vol.All(
                vol.Coerce(int), vol.Range(0, 1440)
            ),
            vol.Optional("seconds", default=0): vol.All(
                vol.Coerce(int), vol.Range(0, 86400)
            ),
        }
    )

    @override
    async def async_call(
        self, hass: HomeAssistant, tool_input: ToolInput, llm_context: LLMContext
    ) -> JsonObjectType:
        """Start it."""
        args = self.parameters(tool_input.tool_args)
        length = timedelta(
            hours=args["hours"], minutes=args["minutes"], seconds=args["seconds"]
        )
        if not timedelta(0) < length <= MAX_TIMER:
            return {"success": False, "error": "Between 1 second and 24 hours"}
        timer = self.data.add_timer(
            "timer", args["name"].strip()[:60], dt_util.utcnow() + length
        )
        if timer is None:
            return {"success": False, "error": "Too many timers"}
        return {"success": True, "timer": _describe(timer)}


class SetReminder(DataTool):
    """Say something later."""

    name = f"{DOMAIN}__set_reminder"
    title = "Set reminder"
    description = (
        "Say a sentence out loud on the screens at a date and time. For a duration"
        " with ringing, use the timer instead."
    )
    parameters = vol.Schema(
        {
            vol.Required(
                "text", description="What to remind, in the user's language"
            ): str,
            vol.Required(
                "at", description="Local date and time, like 2026-01-31 18:30"
            ): str,
        }
    )

    @override
    async def async_call(
        self, hass: HomeAssistant, tool_input: ToolInput, llm_context: LLMContext
    ) -> JsonObjectType:
        """Plan it."""
        args = self.parameters(tool_input.tool_args)
        text = args["text"].strip()[:200]
        when = dt_util.parse_datetime(args["at"].strip())
        now = dt_util.now()
        if when is None or not text:
            return {"success": False, "error": "A text and YYYY-MM-DD HH:MM are needed"}
        if when.tzinfo is None:
            when = when.replace(tzinfo=dt_util.get_default_time_zone())
        if not now < when <= now + MAX_REMINDER:
            return {
                "success": False,
                "error": "The date must be in the coming year",
                "now": now.strftime("%Y-%m-%d %H:%M"),
            }
        timer = self.data.add_timer("reminder", text, when)
        if timer is None:
            return {"success": False, "error": "Too many reminders"}
        return {"success": True, "reminder": _describe(timer)}


class ListTimers(DataTool):
    """List timers and reminders."""

    name = f"{DOMAIN}__list_timers"
    title = "List timers and reminders"
    description = "List the timers and reminders, with the time left."
    annotations = READ_ONLY

    @override
    async def async_call(
        self, hass: HomeAssistant, tool_input: ToolInput, llm_context: LLMContext
    ) -> JsonObjectType:
        """Return them."""
        return {
            "timers": [_describe(timer) for timer in self.data.timers],
            "ringing_now": [_describe(timer) for timer in self.data.finished],
        }


class CancelTimer(DataTool):
    """Cancel a timer or a reminder."""

    name = f"{DOMAIN}__cancel_timer"
    title = "Cancel timer or reminder"
    description = (
        "Cancel a timer or a reminder by id or name, or stop the ringing. Without"
        " a target: the ringing one, or the only one."
    )
    parameters = vol.Schema(
        {vol.Optional("target", default="", description="Id or name"): str}
    )

    @override
    async def async_call(
        self, hass: HomeAssistant, tool_input: ToolInput, llm_context: LLMContext
    ) -> JsonObjectType:
        """Cancel it, or ask which one."""
        target = self.parameters(tool_input.tool_args)["target"].strip()
        everything = [*self.data.finished, *self.data.timers]
        if target:
            found = [
                timer
                for timer in everything
                if timer["id"] == target or same_name(timer["name"], target)
            ]
        else:
            found = list(self.data.finished) or everything
        if not found or (len(found) > 1 and (target or not self.data.finished)):
            return {
                "success": False,
                "error": "Not found" if not found else "Several match, ask which one",
                "existing": [_describe(timer) for timer in everything],
            }
        for timer in found:
            self.data.cancel_timer(timer["id"])
        return {"success": True, "cancelled": [timer["name"] for timer in found]}


class LeaveMessage(DataTool):
    """Leave a message for someone in the family."""

    name = f"{DOMAIN}__leave_message"
    title = "Leave a message"
    description = (
        "Keep a message for one person of the home. It is said when the camera"
        " recognises this person, never before. Only when the user asks to leave a"
        " message or to say it when the person comes by, if a phone tool exists."
    )

    def __init__(self, data: OrbData, people: list[str], sender: str | None) -> None:
        """Initialize with the known faces."""
        super().__init__(data)
        self.sender = sender or ""
        self.parameters = vol.Schema(
            {
                vol.Required("to"): vol.In(people),
                vol.Required(
                    "message",
                    description="The message, addressed to that person",
                ): str,
            }
        )

    @override
    async def async_call(
        self, hass: HomeAssistant, tool_input: ToolInput, llm_context: LLMContext
    ) -> JsonObjectType:
        """Keep it."""
        args = self.parameters(tool_input.tool_args)
        text = args["message"].strip()[:180]
        if not text:
            return {"success": False, "error": "The message is empty"}
        if not self.data.add_message(args["to"], self.sender, text):
            return {"success": False, "error": "Too many messages are waiting"}
        return {"success": True, "will_be_said_to": args["to"]}


class SendToPhone(Tool):
    """Send a notification to someone's phone."""

    name = f"{DOMAIN}__send_to_phone"
    title = "Send to phone"
    description = (
        "Send a notification now to the phone of one or several people of the home."
        " Use it when the user asks to tell someone something, or speaks to that"
        " person directly, like: Léa, tidy your room. Not for a question about a"
        " person. Say who it was sent to, never that it was read."
    )
    annotations = CHANGES
    integration = DOMAIN

    def __init__(self, phones: dict[str, str], title: str, sender: str | None) -> None:
        """Initialize with the notify entities, by first name."""
        self.phones = phones
        self.heading = f"{title} · {sender}" if sender else title
        self.parameters = vol.Schema(
            {
                vol.Required("to", description="Everyone: give all the names"): vol.All(
                    [vol.In(list(phones))], vol.Length(min=1)
                ),
                vol.Required(
                    "message",
                    description="The message as that person must read it, nothing added",
                ): str,
            }
        )

    @override
    async def async_call(
        self, hass: HomeAssistant, tool_input: ToolInput, llm_context: LLMContext
    ) -> JsonObjectType:
        """Send it to each phone, and tell which ones failed."""
        args = self.parameters(tool_input.tool_args)
        text = args["message"].strip()[:500]
        if not text:
            return {"success": False, "error": "The message is empty"}
        if text.casefold().startswith(PHONE_COMMANDS):
            text = f"“{text}”"
        sent, failed = [], []
        for name in dict.fromkeys(args["to"]):
            state = hass.states.get(self.phones[name])
            if state is None or state.state == STATE_UNAVAILABLE:
                failed.append(name)
                continue
            try:
                await hass.services.async_call(
                    "notify",
                    "send_message",
                    {
                        "entity_id": self.phones[name],
                        "title": self.heading,
                        "message": text,
                    },
                    blocking=True,
                    context=llm_context.context,
                )
            except HomeAssistantError:
                _LOGGER.warning("Message not sent to %s", name, exc_info=True)
                failed.append(name)
            else:
                sent.append(name)
        return {"success": bool(sent), "sent_to": sent, "not_sent_to": failed}


class WhoIsHome(Tool):
    """Tell who is home. The card shows a photo of each person."""

    name = f"{DOMAIN}__who_is_home"
    title = "Who is home"
    description = (
        "Tell who is home and who is away. Use it to know who is there, if someone is"
        " home, or if one person is back. Answer with the first names."
    )
    annotations = READ_ONLY
    integration = DOMAIN

    def __init__(self, people: dict[str, str]) -> None:
        """Initialize with the person entities, by first name."""
        self.people = people

    @override
    async def async_call(
        self, hass: HomeAssistant, tool_input: ToolInput, llm_context: LLMContext
    ) -> JsonObjectType:
        """Sort them."""
        result: dict[str, Any] = {"at_home": [], "away": [], "position_unknown": []}
        for name, entity_id in self.people.items():
            state = hass.states.get(entity_id)
            if state is None or state.state in (STATE_UNKNOWN, STATE_UNAVAILABLE):
                result["position_unknown"].append(name)
            else:
                result["at_home" if state.state == STATE_HOME else "away"].append(name)
        return {**result, "people": self.people}


class EnergyUsage(Tool):
    """Read the energy dashboard."""

    name = f"{DOMAIN}__energy_usage"
    title = "Energy usage"
    description = (
        "Electricity used by the home, from the energy dashboard, with the devices"
        " that used the most. The screen shows a chart."
    )
    parameters = vol.Schema(
        {
            vol.Optional("period", default="today"): vol.In(
                ["today", "yesterday", "last_7_days", "this_month"]
            )
        }
    )
    annotations = READ_ONLY
    integration = DOMAIN

    @override
    async def async_call(
        self, hass: HomeAssistant, tool_input: ToolInput, llm_context: LLMContext
    ) -> JsonObjectType:
        """Add up the meters."""
        # Only imported when the energy dashboard is there.
        from homeassistant.components.energy.data import (  # noqa: PLC0415
            async_get_manager,
        )
        from homeassistant.components.recorder import get_instance  # noqa: PLC0415
        from homeassistant.components.recorder.statistics import (  # noqa: PLC0415
            statistics_during_period,
        )

        period = self.parameters(tool_input.tool_args)["period"]
        prefs = (await async_get_manager(hass)).data
        meters, costs = _meters((prefs or {}).get("energy_sources", []))
        if not meters:
            return {"error": "The energy dashboard is not set up in Home Assistant"}
        devices = {
            item["stat_consumption"]: item.get("name")
            for item in (prefs or {}).get("device_consumption", [])
            if not item.get("included_in_stat")
        }

        today = dt_util.start_of_local_day()
        start, end, step = {
            "today": (today, None, "hour"),
            "yesterday": (_days(today, -1), today, "hour"),
            "last_7_days": (_days(today, -6), None, "day"),
            "this_month": (today.replace(day=1), None, "day"),
        }[period]
        rows = await get_instance(hass).async_add_executor_job(
            statistics_during_period,
            hass,
            dt_util.as_utc(start),
            dt_util.as_utc(end) if end else None,
            {*meters, *costs, *devices},
            step,
            {"energy": "kWh"},
            {"change"},
        )

        def total(stat: str) -> float:
            return sum(row.get("change") or 0 for row in rows.get(stat, []))

        slots: dict[float, float] = defaultdict(float)
        for stat, sign in meters.items():
            for row in rows.get(stat, []):
                slots[row["start"]] += sign * (row.get("change") or 0)
        if not slots:
            return {"error": "No energy data yet for this period"}
        top = sorted(
            (
                {
                    "name": name
                    or (state.name if (state := hass.states.get(stat)) else stat),
                    "kwh": round(total(stat), 2),
                }
                for stat, name in devices.items()
            ),
            key=lambda item: -item["kwh"],
        )
        result: dict[str, Any] = {
            "period": period,
            "total_kwh": round(max(0, sum(slots.values())), 2),
            "top_devices": [item for item in top if item["kwh"] > 0][:3],
            "step": step,
            "chart": [
                {
                    "start": dt_util.utc_from_timestamp(slot)
                    .astimezone(start.tzinfo)
                    .strftime("%Y-%m-%dT%H:%M"),
                    "kwh": round(max(0, value), 3),
                }
                for slot, value in sorted(slots.items())
            ],
        }
        if costs and any(rows.get(stat) for stat in costs):
            result["cost"] = round(sum(map(total, costs)), 2)
            result["currency"] = hass.config.currency
        return result


def _days(day: Any, count: int) -> Any:
    """Move by whole local days, also when the clocks change."""
    return dt_util.start_of_local_day(day.date() + timedelta(days=count))


def _meters(sources: list[Any]) -> tuple[dict[str, int], list[str]]:
    """Return the electricity meters with their sign, and the costs."""
    costs = [
        source["stat_cost"]
        for source in sources
        if source["type"] == "grid" and source.get("stat_cost")
    ]
    home = [
        source["stat_energy_to"] for source in sources if source["type"] == "home"
    ]
    if home:
        return {home[0]: 1}, costs
    meters: dict[str, int] = {}
    for source in sources:
        if source["type"] not in ("grid", "solar", "battery"):
            continue
        total = {
            sign: source.get(f"stat_energy_{way}")
            for way, sign in (("from", 1), ("to", -1))
        }
        for key, stat in source.items():
            if not key.startswith("stat_energy_") or not stat:
                continue
            sign = 1 if key.startswith("stat_energy_from") else -1
            # A battery may give its total, or each direction.
            directions = key not in ("stat_energy_from", "stat_energy_to")
            if source["type"] == "battery":
                sign = _battery_sign(key)
                if directions and total[sign]:
                    continue
            meters[stat] = sign
    return meters, costs


def _battery_sign(key: str) -> int:
    """Energy taken out feeds the home; energy put in does not."""
    return (
        1
        if key in ("stat_energy_from", "stat_energy_to_home", "stat_energy_to_grid")
        else -1
    )
