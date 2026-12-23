"""Set up Orb Jarvis Assistant from the interface."""

from typing import Any

import voluptuous as vol

from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    OptionsFlowWithReload,
)
from homeassistant.const import CONF_NAME
from homeassistant.core import callback
from homeassistant.helpers import selector as sel

from .const import CONF_ADVANCED, CONF_AGENT_PROMPT, CONF_SIDEBAR, DOMAIN


def _entity(domain: str, multiple: bool = False) -> sel.EntitySelector:
    return sel.EntitySelector(
        sel.EntitySelectorConfig(domain=domain, multiple=multiple)
    )


FIRST: dict[vol.Marker, Any] = {
    vol.Required(CONF_NAME, default="Jarvis"): sel.TextSelector(),
    vol.Optional("pipeline_id"): sel.AssistPipelineSelector(),
    vol.Required("wake_word", default=False): sel.BooleanSelector(),
    vol.Optional("weather_entity"): _entity("weather"),
    vol.Optional("alarm_entity"): _entity("alarm_control_panel"),
    vol.Optional("speaker_entity"): _entity("media_player"),
}
MORE: dict[vol.Marker, Any] = {
    vol.Optional("greeting"): sel.TextSelector(),
    vol.Optional("calendars"): _entity("calendar", True),
    vol.Required("look_to_wake", default=0): sel.NumberSelector(
        sel.NumberSelectorConfig(min=0, max=15, step=0.5, mode="box")
    ),
    vol.Required("faces", default=True): sel.BooleanSelector(),
    vol.Required(CONF_AGENT_PROMPT, default=True): sel.BooleanSelector(),
    vol.Required(CONF_SIDEBAR, default=True): sel.BooleanSelector(),
    vol.Optional(CONF_ADVANCED): sel.ObjectSelector(),
}


def _check(user_input: dict[str, Any]) -> dict[str, str]:
    if not user_input[CONF_NAME].strip():
        return {CONF_NAME: "empty_name"}
    advanced = user_input.get(CONF_ADVANCED)
    if advanced and not isinstance(advanced, dict):
        return {CONF_ADVANCED: "not_a_mapping"}
    return {}


class OrbJarvisConfigFlow(ConfigFlow, domain=DOMAIN):
    """First set-up."""

    VERSION = 1

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Ask for the essentials."""
        errors: dict[str, str] = {}
        if user_input is not None and not (errors := _check(user_input)):
            return self.async_create_entry(
                title=user_input[CONF_NAME], data={}, options=user_input
            )
        return self.async_show_form(
            step_id="user",
            data_schema=self.add_suggested_values_to_schema(
                vol.Schema(FIRST), user_input
            ),
            errors=errors,
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> "OrbJarvisOptionsFlow":
        """Return the options flow."""
        return OrbJarvisOptionsFlow()


class OrbJarvisOptionsFlow(OptionsFlowWithReload):
    """Change every option later."""

    async def async_step_init(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Ask for all options."""
        errors: dict[str, str] = {}
        if user_input is not None and not (errors := _check(user_input)):
            return self.async_create_entry(data=user_input)
        return self.async_show_form(
            step_id="init",
            data_schema=self.add_suggested_values_to_schema(
                vol.Schema({**FIRST, **MORE}), user_input or self.config_entry.options
            ),
            errors=errors,
        )
