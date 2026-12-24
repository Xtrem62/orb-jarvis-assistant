"""Orb Jarvis Assistant: an animated voice assistant for Home Assistant."""

from datetime import time, timedelta
from pathlib import Path
from typing import Any

import probatio as vol

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.const import CONF_NAME, Platform
from homeassistant.core import (
    HomeAssistant,
    ServiceCall,
    ServiceResponse,
    SupportsResponse,
)
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.typing import ConfigType
from homeassistant.loader import async_get_integration
from homeassistant.util import dt as dt_util

from .const import (
    CONF_ADVANCED,
    CONF_AGENT_PROMPT,
    CONF_GREET,
    CONF_PEOPLE,
    CONF_SIDEBAR,
    DOMAIN,
    ENTITY_ANNOUNCEMENT,
    ENTITY_PERSON,
    ENTITY_SPEAKING,
    ENTITY_TIMERS,
    MAX_MESSAGE,
    MODULES,
    NIGHT_FROM,
    NIGHT_UNTIL,
    PANEL_URL,
    STATIC_URL,
)
from .store import OrbData, same_name

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
PLATFORMS = [Platform.SENSOR, Platform.SWITCH, Platform.TEXT]


_NOT_FOR_THE_CARD = (
    CONF_ADVANCED,
    CONF_AGENT_PROMPT,
    CONF_GREET,
    CONF_PEOPLE,
    CONF_SIDEBAR,
)


def _is_night(options: dict[str, Any]) -> bool:
    """Return True during the quiet hours of the settings."""
    start, end = (
        dt_util.parse_time(str(options.get(key) or ""))
        for key in (NIGHT_FROM, NIGHT_UNTIL)
    )
    if start is None or end is None or start == end:
        return False
    now: time = dt_util.now().time()
    return start <= now < end if start < end else now >= start or now < end


def card_config(options: dict[str, Any]) -> dict[str, Any]:
    """Return the card configuration matching the options."""
    card = {
        key: value
        for key, value in options.items()
        if key not in _NOT_FOR_THE_CARD
        and value not in (None, "", [])
        and not (key == "pipeline_id" and value == "preferred")
    }
    return {
        "announce_entity": ENTITY_ANNOUNCEMENT,
        "person_entity": ENTITY_PERSON,
        "speaking_entity": ENTITY_SPEAKING,
        "timers_entity": ENTITY_TIMERS,
        **card,
        **(options.get(CONF_ADVANCED) or {}),
    }


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Serve the web files and register the action."""
    await hass.http.async_register_static_paths(
        [StaticPathConfig(STATIC_URL, str(Path(__file__).parent / "www"), True)]
    )

    def loaded() -> ConfigEntry:
        for entry in hass.config_entries.async_entries(DOMAIN):
            if entry.state is ConfigEntryState.LOADED:
                return entry
        raise ServiceValidationError("Orb Jarvis Assistant is not set up")

    async def announce(call: ServiceCall) -> None:
        """Say a message on every open screen."""
        data: OrbData = loaded().runtime_data
        await data.async_announce(call.data["message"], call.context)

    async def start_timer(call: ServiceCall) -> None:
        """Start a countdown."""
        data: OrbData = loaded().runtime_data
        if not data.add_timer(
            "timer", call.data["name"], dt_util.utcnow() + call.data["duration"]
        ):
            raise ServiceValidationError("Too many timers")

    async def cancel_timer(call: ServiceCall) -> None:
        """Cancel a timer or stop its ringing (also used by the card)."""
        loaded().runtime_data.cancel_timer(call.data["id"])

    async def person_seen(call: ServiceCall) -> ServiceResponse:
        """The card recognised someone: give the messages to say."""
        entry = loaded()
        data: OrbData = entry.runtime_data
        options = dict(entry.options)
        name = call.data["name"].strip()
        if _is_night(options):
            return {"messages": [], "greet": False, "back": False, "pupil": False}
        polite = bool(options.get(CONF_GREET))
        away = data.is_back(name)
        greet = polite and data.first_today(name)
        return {
            "messages": [
                {"from": item["sender"], "text": item["text"], "at": item["at"]}
                for item in data.take_messages(name)
            ],
            "greet": greet,
            "back": polite and away and not greet,
            "pupil": any(
                same_name(one["name"], name) and one.get("homework")
                for one in options.get(CONF_PEOPLE) or []
            ),
        }

    message = vol.All(cv.string, vol.Length(min=1, max=MAX_MESSAGE))
    name = vol.All(cv.string, vol.Length(min=1, max=30))
    hass.services.async_register(
        DOMAIN, "announce", announce, vol.Schema({vol.Required("message"): message})
    )
    hass.services.async_register(
        DOMAIN,
        "start_timer",
        start_timer,
        vol.Schema(
            {
                vol.Required("duration"): vol.All(
                    cv.positive_time_period,
                    vol.Range(min=timedelta(seconds=1), max=timedelta(hours=24)),
                ),
                vol.Optional("name", default=""): vol.All(
                    cv.string, vol.Length(max=60)
                ),
            }
        ),
    )
    hass.services.async_register(
        DOMAIN, "cancel_timer", cancel_timer, vol.Schema({vol.Required("id"): cv.string})
    )
    hass.services.async_register(
        DOMAIN,
        "person_seen",
        person_seen,
        vol.Schema({vol.Required("name"): name}),
        supports_response=SupportsResponse.ONLY,
    )
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Load the card on every page and add the full-screen page."""
    data = OrbData(hass)
    await data.async_load()
    entry.runtime_data = data

    version = (await async_get_integration(hass, DOMAIN)).version
    for module in MODULES:
        url = f"{STATIC_URL}/{module}?v={version}"
        frontend.add_extra_js_url(hass, url)
        entry.async_on_unload(
            lambda url=url: frontend.remove_extra_js_url(hass, url)
        )

    if entry.options.get(CONF_SIDEBAR, True):
        await panel_custom.async_register_panel(
            hass,
            PANEL_URL,
            "orb-jarvis-panel",
            sidebar_title=entry.options[CONF_NAME],
            sidebar_icon="mdi:orbit",
            module_url=f"{STATIC_URL}/orb-panel.js?v={version}",
            config={"card": card_config(dict(entry.options)), "version": str(version)},
        )
        entry.async_on_unload(
            lambda: frontend.async_remove_panel(hass, PANEL_URL)
        )

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload the entry."""
    if not await hass.config_entries.async_unload_platforms(entry, PLATFORMS):
        return False
    await entry.runtime_data.async_unload()
    return True


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Forget timers and messages."""
    await OrbData(hass).async_remove()
