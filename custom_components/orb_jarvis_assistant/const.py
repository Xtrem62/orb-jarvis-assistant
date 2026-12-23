"""Constants for Orb Jarvis Assistant."""

DOMAIN = "orb_jarvis_assistant"

PANEL_URL = "orb-jarvis"
STATIC_URL = f"/{DOMAIN}"
# Loaded in this order on every page, so the card also works on dashboards.
MODULES = ("orb-card.js", "orb-look.js", "orb-faces.js", "orb-more.js", "orb-editor.js")

CONF_ADVANCED = "advanced"
CONF_AGENT_PROMPT = "agent_prompt"
CONF_GREET = "greet_people"
CONF_PEOPLE = "people"
CONF_SIDEBAR = "sidebar"

# For each person of the settings.
PERSON_ENTITY = "person"
PERSON_PHONE = "phone"

NIGHT_FROM = "night_from"
NIGHT_UNTIL = "night_until"

FACES_KEY = "jarvis_visages"
SIGNAL_TIMERS = f"{DOMAIN}_timers"

ENTITY_ANNOUNCEMENT = f"text.{DOMAIN}_announcement"
ENTITY_PERSON = f"text.{DOMAIN}_person"
ENTITY_SPEAKING = f"switch.{DOMAIN}_speaking"
ENTITY_TIMERS = f"sensor.{DOMAIN}_timers"

# "timestamp|message" must fit in a state (255 characters).
MAX_MESSAGE = 240
