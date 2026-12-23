"""Constants for Orb Jarvis Assistant."""

DOMAIN = "orb_jarvis_assistant"

PANEL_URL = "orb-jarvis"
STATIC_URL = f"/{DOMAIN}"
# Loaded in this order on every page, so the card also works on dashboards.
MODULES = ("orb-card.js", "orb-look.js", "orb-faces.js", "orb-editor.js")

CONF_ADVANCED = "advanced"
CONF_AGENT_PROMPT = "agent_prompt"
CONF_SIDEBAR = "sidebar"

ENTITY_ANNOUNCEMENT = f"text.{DOMAIN}_announcement"
ENTITY_PERSON = f"text.{DOMAIN}_person"
ENTITY_SPEAKING = f"switch.{DOMAIN}_speaking"

# "timestamp|message" must fit in a state (255 characters).
MAX_MESSAGE = 240
