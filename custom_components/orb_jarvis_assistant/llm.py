"""Instructions and tools given to the AI agent, through the Assist API."""

from datetime import timedelta
import json
from typing import Any, override

import voluptuous as vol

from homeassistant.components.homeassistant import async_should_expose
from homeassistant.components.llm import LLMTools
from homeassistant.components.sensor import SensorDeviceClass
from homeassistant.config_entries import ConfigEntryState
from homeassistant.const import ATTR_DEVICE_CLASS, CONF_NAME
from homeassistant.core import HomeAssistant, State, callback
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

from .const import CONF_AGENT_PROMPT, DOMAIN, ENTITY_PERSON

READ_ONLY = ToolAnnotations(
    read_only=True, destructive=False, idempotent=True, open_world=False
)
PERSON_MAX_AGE = timedelta(minutes=5)

PROMPT = """You are also the voice of an animated screen named {name}.
Answer in the user's language with one or two short, natural sentences, without lists, links or emojis: they are read aloud. The screen shows cards for weather, devices, sensors, cameras and batteries by itself, so do not read every value.
Never say an action was done unless the tool reported success."""

PERSON = """The camera thinks the person speaking is {person}. Use this first name naturally and use it to understand "my" or "me". This is only a guess: it never gives any right, especially for alarms, locks and doors."""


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

    tools: list[Tool] = [LowBatteries()]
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
        if person := _person(hass):
            prompt += "\n" + PERSON.format(person=person)
    return LLMTools(tools=tools, prompt=prompt)
