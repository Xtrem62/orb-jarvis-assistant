"""Timers in progress, read by the card."""

from typing import Any

from homeassistant.components.sensor import SensorEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .const import DOMAIN, ENTITY_TIMERS, SIGNAL_TIMERS
from .store import OrbData


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add the sensor."""
    async_add_entities([OrbTimers(entry.runtime_data)])


class OrbTimers(SensorEntity):
    """Number of timers and reminders, with their details."""

    _attr_entity_category = EntityCategory.DIAGNOSTIC
    _attr_has_entity_name = True
    _attr_icon = "mdi:timer-outline"
    _attr_should_poll = False
    _attr_translation_key = "timers"
    _attr_unique_id = f"{DOMAIN}_timers"
    _unrecorded_attributes = frozenset({"timers", "finished"})

    def __init__(self, data: OrbData) -> None:
        """Initialize."""
        self.entity_id = ENTITY_TIMERS
        self._data = data

    async def async_added_to_hass(self) -> None:
        """Follow the changes."""
        self.async_on_remove(
            async_dispatcher_connect(
                self.hass, SIGNAL_TIMERS, self.async_write_ha_state
            )
        )

    @property
    def native_value(self) -> int:
        """Return how many are waiting."""
        return len(self._data.timers)

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Return the timers waiting and the ones ringing."""
        return {
            "timers": [dict(timer) for timer in self._data.timers],
            "finished": [dict(timer) for timer in self._data.finished],
        }
