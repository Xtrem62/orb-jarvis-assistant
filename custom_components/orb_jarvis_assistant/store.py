"""Timers, reminders and messages, kept across restarts."""

import asyncio
from datetime import datetime, timedelta
from typing import Any, TypedDict
from uuid import uuid4

from homeassistant.core import CALLBACK_TYPE, Context, HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import async_track_point_in_utc_time
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN, ENTITY_ANNOUNCEMENT, MAX_MESSAGE, SIGNAL_TIMERS

MAX_TIMERS = 50
MAX_MESSAGES = 50
RINGING = timedelta(seconds=60)
# Home Assistant was off when it ended: a late timer is useless, a reminder is not.
LATE_TIMER = timedelta(minutes=10)
LATE_REMINDER = timedelta(hours=12)
# Seen again after this long: "welcome back".
AWAY = timedelta(minutes=10)


class Timer(TypedDict):
    """A timer (rings) or a reminder (is said)."""

    id: str
    kind: str
    name: str
    seconds: int
    end: str


class Message(TypedDict):
    """A message left for someone."""

    to: str
    sender: str
    text: str
    at: str


def same_name(one: str, other: str) -> bool:
    """Compare two names."""
    return one.strip().casefold() == other.strip().casefold()


class OrbData:
    """What the assistant has to remember."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Initialize."""
        self.hass = hass
        self.timers: list[Timer] = []
        self.finished: list[Timer] = []
        self.messages: list[Message] = []
        self.greeted: dict[str, str] = {}
        self._last_seen: dict[str, datetime] = {}
        self._store: Store[dict[str, Any]] = Store(hass, 1, DOMAIN)
        self._unsub: dict[str, CALLBACK_TYPE] = {}
        self._lock = asyncio.Lock()

    async def async_load(self) -> None:
        """Read the file, then wait for the start to say what is late."""
        data = await self._store.async_load() or {}
        self.timers = data.get("timers", [])
        self.messages = data.get("messages", [])
        self.greeted = data.get("greeted", {})
        self._unsub["start"] = async_at_started(self.hass, self._started)

    async def _started(self, hass: HomeAssistant) -> None:
        now = dt_util.utcnow()
        for timer in list(self.timers):
            late = now - _end(timer)
            limit = LATE_REMINDER if timer["kind"] == "reminder" else LATE_TIMER
            if late > limit:
                self.timers.remove(timer)
            elif late > timedelta(0):
                # The screens need a moment to come back.
                self._schedule(timer, now + timedelta(seconds=45))
            else:
                self._schedule(timer)
        self._changed()

    async def async_unload(self) -> None:
        """Stop the clocks and write the file."""
        for unsub in self._unsub.values():
            unsub()
        self._unsub.clear()
        await self._store.async_save(self._data())

    async def async_remove(self) -> None:
        """Delete the file."""
        await self._store.async_remove()

    def _data(self) -> dict[str, Any]:
        return {
            "timers": self.timers,
            "messages": self.messages,
            "greeted": self.greeted,
        }

    @callback
    def _changed(self) -> None:
        self._store.async_delay_save(self._data, 1)
        async_dispatcher_send(self.hass, SIGNAL_TIMERS)

    # Timers and reminders

    @callback
    def add_timer(self, kind: str, name: str, end: datetime) -> Timer | None:
        """Start a timer or a reminder; None when there are too many."""
        if len(self.timers) >= MAX_TIMERS:
            return None
        timer = Timer(
            id=uuid4().hex[:8],
            kind=kind,
            name=name,
            seconds=max(1, round((end - dt_util.utcnow()).total_seconds())),
            end=dt_util.as_utc(end).isoformat(),
        )
        self.timers = sorted([*self.timers, timer], key=lambda item: item["end"])
        self._schedule(timer)
        self._changed()
        return timer

    @callback
    def _schedule(self, timer: Timer, when: datetime | None = None) -> None:
        async def done(now: datetime) -> None:
            self._unsub.pop(timer["id"], None)
            if timer not in self.timers:
                return
            self.timers.remove(timer)
            if timer["kind"] == "timer":
                self.finished.append(timer)
                self._unsub[f"ring {timer['id']}"] = async_track_point_in_utc_time(
                    self.hass, quiet, dt_util.utcnow() + RINGING
                )
            self._changed()
            await self.async_announce(self._sentence(timer))

        @callback
        def quiet(now: datetime) -> None:
            self.cancel_timer(timer["id"])

        self._unsub[timer["id"]] = async_track_point_in_utc_time(
            self.hass, done, when or _end(timer)
        )

    def _sentence(self, timer: Timer) -> str:
        french = self.hass.config.language.startswith("fr")
        name = timer["name"]
        if timer["kind"] == "reminder":
            return f"Rappel : {name}" if french else f"Reminder: {name}"
        if not name:
            return "Le minuteur est terminé." if french else "Your timer is done."
        return f"Minuteur terminé : {name}." if french else f"Timer done: {name}."

    @callback
    def cancel_timer(self, timer_id: str) -> Timer | None:
        """Cancel a timer or a reminder, or stop its ringing."""
        for key in (timer_id, f"ring {timer_id}"):
            if unsub := self._unsub.pop(key, None):
                unsub()
        for items in (self.timers, self.finished):
            for timer in items:
                if timer["id"] == timer_id:
                    items.remove(timer)
                    self._changed()
                    return timer
        return None

    # Messages and the first hello of the day

    @callback
    def add_message(self, to: str, sender: str, text: str) -> bool:
        """Keep a message until its recipient is recognised."""
        if len(self.messages) >= MAX_MESSAGES:
            return False
        self.messages.append(
            Message(to=to, sender=sender, text=text, at=dt_util.now().isoformat())
        )
        self._changed()
        return True

    @callback
    def take_messages(self, name: str) -> list[Message]:
        """Return the messages for someone and forget them."""
        mine = [item for item in self.messages if same_name(item["to"], name)]
        if mine:
            self.messages = [item for item in self.messages if item not in mine]
            self._changed()
        return mine

    @callback
    def first_today(self, name: str) -> bool:
        """Return True the first time someone is seen in the day."""
        today = dt_util.now().date().isoformat()
        if self.greeted.get(name.casefold()) == today:
            return False
        self.greeted = {
            key: day for key, day in self.greeted.items() if day == today
        } | {name.casefold(): today}
        self._changed()
        return True

    @callback
    def is_back(self, name: str) -> bool:
        """Return True when someone was not seen for a while."""
        now = dt_util.utcnow()
        last = self._last_seen.get(name.casefold())
        self._last_seen[name.casefold()] = now
        return last is None or now - last >= AWAY

    # Announcements

    async def async_announce(self, message: str, context: Context | None = None) -> None:
        """Say a message on every open screen."""
        async with self._lock:
            # The timestamp allows the same message to be said twice.
            await self.hass.services.async_call(
                "text",
                "set_value",
                {
                    "entity_id": ENTITY_ANNOUNCEMENT,
                    "value": f"{int(dt_util.utcnow().timestamp())}|{message[:MAX_MESSAGE]}",
                },
                blocking=True,
                context=context,
            )
            # Two announcements at once: give the screens time to see both.
            await asyncio.sleep(1)


def _end(timer: Timer) -> datetime:
    return dt_util.parse_datetime(timer["end"], raise_on_error=True)
