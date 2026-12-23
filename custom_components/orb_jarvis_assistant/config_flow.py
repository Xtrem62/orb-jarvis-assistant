"""Set up Orb Jarvis Assistant from the interface."""

from typing import Any

import probatio as vol

from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    OptionsFlowWithReload,
)
from homeassistant.const import CONF_NAME
from homeassistant.core import callback
from homeassistant.data_entry_flow import section
from homeassistant.helpers import selector as sel

from .const import (
    CONF_ADVANCED,
    CONF_AGENT_PROMPT,
    CONF_GREET,
    CONF_PEOPLE,
    CONF_SIDEBAR,
    DOMAIN,
    NIGHT_FROM,
    NIGHT_UNTIL,
    PERSON_ENTITY,
    PERSON_PHONE,
)


def _entity(domain: str, multiple: bool = False) -> sel.EntitySelector:
    return sel.EntitySelector(
        sel.EntitySelectorConfig(domain=domain, multiple=multiple)
    )


def _choice(key: str, options: list[str]) -> sel.SelectSelector:
    return sel.SelectSelector(
        sel.SelectSelectorConfig(options=options, translation_key=key, mode="dropdown")
    )


PEOPLE = sel.ObjectSelector(
    sel.ObjectSelectorConfig(
        multiple=True,
        label_field="name",
        translation_key="people",
        fields={
            "name": {"required": True, "selector": {"text": {}}},
            "calendars": {
                "selector": {"entity": {"domain": "calendar", "multiple": True}}
            },
            "homework": {"selector": {"entity": {"domain": "sensor"}}},
            PERSON_ENTITY: {"selector": {"entity": {"domain": "person"}}},
            PERSON_PHONE: {
                "selector": {
                    "entity": {"domain": "notify", "integration": "mobile_app"}
                }
            },
        },
    )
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
    vol.Optional("todo_entity"): _entity("todo"),
    vol.Optional("media_player"): _entity("media_player"),
    vol.Required(CONF_AGENT_PROMPT, default=True): sel.BooleanSelector(),
    vol.Required(CONF_SIDEBAR, default=True): sel.BooleanSelector(),
    vol.Optional(CONF_ADVANCED): sel.ObjectSelector(),
}


# Shown as folded groups, but saved flat like the other options.
GROUPS: dict[str, dict[vol.Marker, Any]] = {
    "family": {
        vol.Required(CONF_GREET, default=False): sel.BooleanSelector(),
        vol.Optional(CONF_PEOPLE): PEOPLE,
    },
    "style": {
        vol.Required("theme", default="classic"): _choice(
            "theme",
            ["classic", "ocean", "forest", "ember", "gold", "rose", "violet", "white"],
        ),
        vol.Required("shape", default="orb"): _choice(
            "shape", ["orb", "crystal", "ring", "flower"]
        ),
        vol.Required("season", default="off"): _choice(
            "season",
            ["off", "auto", "christmas", "newyear", "valentine", "halloween"],
        ),
    },
    "night": {
        vol.Optional(NIGHT_FROM): sel.TimeSelector(),
        vol.Optional(NIGHT_UNTIL): sel.TimeSelector(),
        vol.Required("night_volume", default=40): sel.NumberSelector(
            sel.NumberSelectorConfig(
                min=5, max=100, step=5, unit_of_measurement="%", mode="slider"
            )
        ),
    },
}


def _flat(user_input: dict[str, Any]) -> dict[str, Any]:
    """Take the options out of their groups."""
    flat = {key: value for key, value in user_input.items() if key not in GROUPS}
    for group in GROUPS:
        flat.update(user_input.get(group, {}))
    return flat


def _grouped(options: dict[str, Any]) -> dict[str, Any]:
    """Put the options in their groups."""
    return dict(options) | {
        group: {str(key): options[key] for key in fields if key in options}
        for group, fields in GROUPS.items()
    }


def _check(user_input: dict[str, Any]) -> dict[str, str]:
    if not user_input[CONF_NAME].strip():
        return {CONF_NAME: "empty_name"}
    advanced = user_input.get(CONF_ADVANCED)
    if advanced and not isinstance(advanced, dict):
        return {CONF_ADVANCED: "not_a_mapping"}
    if any(not str(one["name"]).strip() for one in user_input.get(CONF_PEOPLE) or []):
        return {"base": "empty_name"}
    if bool(user_input.get(NIGHT_FROM)) != bool(user_input.get(NIGHT_UNTIL)):
        return {"base": "night_hours"}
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
        if user_input is not None:
            user_input = _flat(user_input)
        if user_input is not None and not (errors := _check(user_input)):
            return self.async_create_entry(data=user_input)
        return self.async_show_form(
            step_id="init",
            data_schema=self.add_suggested_values_to_schema(
                vol.Schema(
                    {
                        **FIRST,
                        **MORE,
                        **{
                            vol.Required(group): section(
                                vol.Schema(fields), {"collapsed": True}
                            )
                            for group, fields in GROUPS.items()
                        },
                    }
                ),
                _grouped(user_input or dict(self.config_entry.options)),
            ),
            errors=errors,
        )
