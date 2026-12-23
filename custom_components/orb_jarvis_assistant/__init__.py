"""Orb Jarvis Assistant: an animated voice assistant for Home Assistant."""

from pathlib import Path
from typing import Any

import voluptuous as vol

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.const import CONF_NAME, Platform
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.typing import ConfigType
from homeassistant.loader import async_get_integration
from homeassistant.util import dt as dt_util

from .const import (
    CONF_ADVANCED,
    CONF_AGENT_PROMPT,
    CONF_SIDEBAR,
    DOMAIN,
    ENTITY_ANNOUNCEMENT,
    ENTITY_PERSON,
    ENTITY_SPEAKING,
    MAX_MESSAGE,
    MODULES,
    PANEL_URL,
    STATIC_URL,
)

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
PLATFORMS = [Platform.SWITCH, Platform.TEXT]


def card_config(options: dict[str, Any]) -> dict[str, Any]:
    """Return the card configuration matching the options."""
    card = {
        key: value
        for key, value in options.items()
        if key not in (CONF_ADVANCED, CONF_AGENT_PROMPT, CONF_SIDEBAR)
        and value not in (None, "", [])
        and not (key == "pipeline_id" and value == "preferred")
    }
    return {
        "announce_entity": ENTITY_ANNOUNCEMENT,
        "person_entity": ENTITY_PERSON,
        "speaking_entity": ENTITY_SPEAKING,
        **card,
        **(options.get(CONF_ADVANCED) or {}),
    }


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Serve the web files and register the action."""
    await hass.http.async_register_static_paths(
        [StaticPathConfig(STATIC_URL, str(Path(__file__).parent / "www"), True)]
    )

    async def announce(call: ServiceCall) -> None:
        """Say a message on every open screen."""
        entries = hass.config_entries.async_entries(DOMAIN)
        if not any(entry.state is ConfigEntryState.LOADED for entry in entries):
            raise ServiceValidationError("Orb Jarvis Assistant is not set up")
        # The timestamp allows the same message to be said twice.
        await hass.services.async_call(
            "text",
            "set_value",
            {
                "entity_id": ENTITY_ANNOUNCEMENT,
                "value": f"{int(dt_util.utcnow().timestamp())}|{call.data['message']}",
            },
            blocking=True,
            context=call.context,
        )

    hass.services.async_register(
        DOMAIN,
        "announce",
        announce,
        vol.Schema(
            {vol.Required("message"): vol.All(cv.string, vol.Length(1, MAX_MESSAGE))}
        ),
    )
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Load the card on every page and add the full-screen page."""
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
            config={"card": card_config(dict(entry.options))},
        )
        entry.async_on_unload(
            lambda: frontend.async_remove_panel(hass, PANEL_URL)
        )

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload the entry."""
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
