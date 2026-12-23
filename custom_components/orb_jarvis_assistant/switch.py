"""On while the assistant is speaking (for automations)."""

from typing import Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .const import DOMAIN, ENTITY_SPEAKING


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add the switch."""
    async_add_entities([OrbSpeaking()])


class OrbSpeaking(SwitchEntity):
    """Turned on and off by the card."""

    _attr_entity_category = EntityCategory.DIAGNOSTIC
    _attr_has_entity_name = True
    _attr_icon = "mdi:account-voice"
    _attr_is_on = False
    _attr_should_poll = False
    _attr_translation_key = "speaking"
    _attr_unique_id = f"{DOMAIN}_speaking"

    def __init__(self) -> None:
        """Initialize."""
        self.entity_id = ENTITY_SPEAKING

    async def async_turn_on(self, **kwargs: Any) -> None:
        """The card started speaking."""
        self._attr_is_on = True
        self.async_write_ha_state()

    async def async_turn_off(self, **kwargs: Any) -> None:
        """The card stopped speaking."""
        self._attr_is_on = False
        self.async_write_ha_state()
