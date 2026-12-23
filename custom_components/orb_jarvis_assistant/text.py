"""Texts used by the card: the announcement to say and the person speaking."""

from homeassistant.components.text import TextEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .const import DOMAIN, ENTITY_ANNOUNCEMENT, ENTITY_PERSON


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add the texts."""
    async_add_entities(
        [
            OrbText("announcement", ENTITY_ANNOUNCEMENT, "mdi:bullhorn"),
            OrbText("person", ENTITY_PERSON, "mdi:account-voice"),
        ]
    )


class OrbText(TextEntity):
    """A text written by the card or by the announce action."""

    _attr_entity_category = EntityCategory.DIAGNOSTIC
    _attr_has_entity_name = True
    _attr_native_max = 255
    _attr_native_value = ""
    _attr_should_poll = False

    def __init__(self, key: str, entity_id: str, icon: str) -> None:
        """Initialize."""
        self.entity_id = entity_id
        self._attr_icon = icon
        self._attr_translation_key = key
        self._attr_unique_id = f"{DOMAIN}_{key}"

    async def async_set_value(self, value: str) -> None:
        """Store the text."""
        self._attr_native_value = value
        self.async_write_ha_state()
