// Complément de orb-jarvis-card : page de réglages (bouton « Modifier » de la carte).
// S'appuie sur le formulaire de Home Assistant (ha-form) : listes d'appareils, de pièces, etc.
// Seuls les réglages différents des valeurs par défaut sont écrits dans la carte.
const REGLAGES_VERSION = "1.1.0";
const TAG = "orb-jarvis-editor";

const DEFAULTS = {
  name: "Assistant",
  fullscreen: false,
  show_text_input: true,
  continue_conversation: true,
  wake_word: false,
  wake_sound: true,
  silence_seconds: 1.4,
  look_to_wake: 0,
  faces: true,
  battery_threshold: 5,
  idle_screen: true,
  keep_screen_on: false,
  show_widgets: true,
  text_with_cards: false,
  text_seconds: 60,
  weather_seconds: 45,
  device_seconds: 15,
  sensors_seconds: 30,
  school_seconds: 45,
  doorbell_seconds: 60,
  alarm_alert: true,
  alarm_siren: true,
  announce_entity: "text.orb_jarvis_assistant_announcement",
  timers_entity: "sensor.orb_jarvis_assistant_timers",
  theme: "classic",
  shape: "orb",
  season: "off",
  night_volume: 40,
  diagnostic_button: true,
};

// [français, anglais]
const TEXT = {
  sec_assistant: ["Assistant", "Assistant"],
  sec_voice: ["Voix et réveil", "Voice and wake-up"],
  sec_home: ["Ma maison", "My home"],
  sec_screen: ["Affichage", "Display"],
  sec_time: ["Durée des cartes", "Card durations"],
  sec_style: ["Style et nuit", "Style and night"],
  theme: ["Couleurs", "Colours"],
  shape: ["Forme de l'orbe", "Orb shape"],
  season: ["Ambiance de fête", "Festive look"],
  night_from: ["Nuit : de", "Night: from"],
  night_until: ["Nuit : à", "Night: to"],
  night_volume: ["Volume de la voix la nuit (%)", "Voice volume at night (%)"],
  todo_entity: ["Liste de courses", "Shopping list"],
  media_player: ["Lecteur de musique", "Music player"],
  diagnostic_button: ["Bouton de diagnostic 🩺 (administrateurs)", "Check-up button 🩺 (administrators)"],
  timers_entity: ["Capteur des minuteurs", "Timers sensor"],
  sec_more: ["Avancé", "Advanced"],
  name: ["Nom de l'assistant", "Assistant name"],
  greeting: ["Message d'accueil", "Greeting"],
  color: ["Couleur (ex. #31d0ff)", "Colour (e.g. #31d0ff)"],
  size: ["Taille de l'orbe (ex. 260px)", "Orb size (e.g. 260px)"],
  pipeline_id: ["Assistant vocal utilisé", "Voice assistant"],
  fullscreen: ["Plein écran", "Full screen"],
  wake_word: ["Réveil par mot (ex. « Hey Jarvis »)", "Wake word (e.g. “Hey Jarvis”)"],
  wake_sound: ["Bip au réveil", "Beep on wake-up"],
  look_to_wake: ["Réveil par le regard (secondes, 0 = non)", "Wake by looking (seconds, 0 = off)"],
  faces: ["Reconnaître les visages", "Recognise faces"],
  continue_conversation: ["Réécouter après une question", "Keep listening after a question"],
  silence_seconds: ["Silence qui termine la phrase (secondes)", "Silence that ends a sentence (seconds)"],
  speaker_entity: ["Enceinte pour les réponses", "Speaker for replies"],
  speaker_devices: ["Appareils qui utilisent l'enceinte", "Devices that use the speaker"],
  look_devices: ["Appareils avec réveil par le regard", "Devices with look-to-wake"],
  weather_entity: ["Météo", "Weather"],
  alarm_entity: ["Alarme", "Alarm"],
  calendars: ["Agendas", "Calendars"],
  trash_day: ["Jour des poubelles", "Bin day"],
  ignore_entities: ["Capteurs à ne jamais montrer", "Sensors never shown"],
  battery_threshold: ["Pile faible sous (%)", "Low battery below (%)"],
  doorbells: ["Sonnettes", "Doorbells"],
  event: ["Sonnette", "Doorbell"],
  camera: ["Caméra", "Camera"],
  idle_screen: ["Écran de repos (heure, météo…)", "Idle screen (time, weather…)"],
  keep_screen_on: ["Garder l'écran allumé", "Keep the screen on"],
  show_text_input: ["Champ pour écrire", "Text field"],
  show_widgets: ["Cartes pendant les réponses", "Cards with replies"],
  text_with_cards: ["Garder le texte quand une carte s'affiche", "Keep the text when a card shows"],
  alarm_alert: ["Orbe rouge si l'alarme se déclenche", "Red orb when the alarm triggers"],
  alarm_siren: ["Sirène si l'alarme se déclenche", "Siren when the alarm triggers"],
  text_seconds: ["Texte (0 = reste)", "Text (0 = stays)"],
  weather_seconds: ["Météo", "Weather"],
  device_seconds: ["Appareils", "Devices"],
  sensors_seconds: ["Capteurs", "Sensors"],
  school_seconds: ["École", "School"],
  doorbell_seconds: ["Caméra de la sonnette", "Doorbell camera"],
  speaking_entity: ["Interrupteur allumé quand il parle", "Toggle on while speaking"],
  announce_entity: ["Texte des annonces", "Announcement text"],
  h_auto: ["Vide = trouvé automatiquement", "Empty = found automatically"],
  h_pipeline: ["Vide = l'assistant préféré de Home Assistant", "Empty = Home Assistant's preferred assistant"],
  h_devices: ["Modèle de l'appareil, ex. A39. Vide = tous", "Device model, e.g. A39. Empty = all"],
  h_look: ["La caméra avant reste allumée tant que la carte est affichée", "The front camera stays on while the card is shown"],
  h_wake: ["Le mot se choisit dans les réglages de l'assistant vocal", "The word is chosen in the voice assistant's settings"],
  people: ["Personnes", "People"],
  people_text: [
    "Apprenez un visage avec la caméra ou une photo. Aucune photo n'est gardée : seulement une empreinte en chiffres, dans votre Home Assistant.",
    "Teach a face with the camera or a photo. No photo is kept: only a numeric fingerprint, in your Home Assistant.",
  ],
  people_none: ["Personne pour l'instant", "Nobody yet"],
  people_btn: ["Apprendre ou effacer un visage", "Teach or delete a face"],
  people_missing: ["Le module orb-faces n'est pas installé.", "The orb-faces module is not installed."],
  people_need: ["Activez « Réveil par le regard » pour que la carte reconnaisse les visages.", "Turn on “Wake by looking” so the card can recognise faces."],
};
const CHOICES = {
  classic: ["Classique", "Classic"], ocean: ["Océan", "Ocean"], forest: ["Forêt", "Forest"], ember: ["Braise", "Ember"],
  gold: ["Or", "Gold"], rose: ["Rose", "Rose"], violet: ["Violet", "Violet"], white: ["Blanc", "White"],
  orb: ["Orbe", "Orb"], crystal: ["Cristal", "Crystal"], ring: ["Anneau", "Ring"], flower: ["Fleur", "Flower"],
  off: ["Aucune", "None"], auto: ["Automatique", "Automatic"], christmas: ["Noël", "Christmas"], halloween: ["Halloween", "Halloween"],
  valentine: ["Saint-Valentin", "Valentine's Day"], newyear: ["Nouvel An", "New Year"],
};
const DAYS = {
  mon: ["Lundi", "Monday"],
  tue: ["Mardi", "Tuesday"],
  wed: ["Mercredi", "Wednesday"],
  thu: ["Jeudi", "Thursday"],
  fri: ["Vendredi", "Friday"],
  sat: ["Samedi", "Saturday"],
  sun: ["Dimanche", "Sunday"],
};
const HELP = {
  pipeline_id: "h_pipeline",
  wake_word: "h_wake",
  look_to_wake: "h_look",
  speaker_devices: "h_devices",
  look_devices: "h_devices",
  weather_entity: "h_auto",
  alarm_entity: "h_auto",
  calendars: "h_auto",
  doorbells: "h_auto",
};

const bool = (name) => ({ name, selector: { boolean: {} } });
const text = (name) => ({ name, selector: { text: {} } });
const texts = (name) => ({ name, selector: { text: { multiple: true } } });
const num = (name, min, max, step = 1) => ({ name, selector: { number: { min, max, step, mode: "box" } } });
const entity = (name, domain, more = {}) => ({ name, selector: { entity: { filter: { domain, ...more.filter }, multiple: !!more.multiple } } });

function schema(t) {
  const section = (title, icon, items, expanded = false) => ({ type: "expandable", name: "", flatten: true, title: t(title), icon, expanded, schema: items });
  const grid = (items) => ({ type: "grid", name: "", schema: items });
  const pick = (name, list) => ({ name, selector: { select: { mode: "dropdown", options: list.map((v) => ({ value: v, label: t(v, CHOICES) })) } } });
  const time = (name) => ({ name, selector: { time: {} } });
  return [
    section("sec_assistant", "mdi:account-voice", [text("name"), text("greeting"), { name: "pipeline_id", selector: { assist_pipeline: {} } }, grid([text("color"), text("size")]), bool("fullscreen")], true),
    section("sec_voice", "mdi:microphone", [
      bool("wake_word"),
      bool("wake_sound"),
      num("look_to_wake", 0, 15, 0.5),
      bool("faces"),
      bool("continue_conversation"),
      num("silence_seconds", 0.5, 5, 0.1),
      entity("speaker_entity", "media_player"),
      texts("speaker_devices"),
      texts("look_devices"),
    ]),
    section("sec_home", "mdi:home", [
      entity("weather_entity", "weather"),
      entity("alarm_entity", "alarm_control_panel"),
      entity("calendars", "calendar", { multiple: true }),
      {
        name: "trash_day",
        selector: { select: { mode: "dropdown", options: Object.keys(DAYS).map((d) => ({ value: d, label: t(d, DAYS) })) } },
      },
      {
        name: "doorbells",
        selector: {
          object: {
            multiple: true,
            label_field: "event",
            description_field: "camera",
            fields: {
              event: { label: t("event"), required: true, selector: { entity: { filter: { domain: "event" } } } },
              camera: { label: t("camera"), required: true, selector: { entity: { filter: { domain: "camera" } } } },
            },
          },
        },
      },
      entity("todo_entity", "todo"),
      entity("media_player", "media_player"),
      entity("ignore_entities", "binary_sensor", { multiple: true }),
      num("battery_threshold", 1, 50),
    ]),
    section("sec_screen", "mdi:monitor", ["idle_screen", "keep_screen_on", "show_text_input", "show_widgets", "text_with_cards", "alarm_alert", "alarm_siren"].map(bool)),
    section("sec_style", "mdi:palette", [
      pick("theme", ["classic", "ocean", "forest", "ember", "gold", "rose", "violet", "white"]),
      pick("shape", ["orb", "crystal", "ring", "flower"]),
      pick("season", ["off", "auto", "christmas", "newyear", "valentine", "halloween"]),
      grid([time("night_from"), time("night_until")]),
      num("night_volume", 5, 100, 5),
    ]),
    section("sec_time", "mdi:timer-outline", [
      grid(["text_seconds", "weather_seconds", "device_seconds", "sensors_seconds", "school_seconds", "doorbell_seconds"].map((n) => num(n, n === "text_seconds" ? 0 : 5, 600))),
    ]),
    section("sec_more", "mdi:cog", [entity("speaking_entity", ["switch", "input_boolean"]), entity("announce_entity", ["text", "input_text"]), entity("timers_entity", "sensor"), bool("diagnostic_button")]),
  ];
}

// Garde l'ordre et les options inconnues ; retire ce qui est vide ou égal à la valeur par défaut.
function clean(before, value) {
  const out = { ...before };
  for (const [k, v] of Object.entries(value)) {
    const empty = v == null || v === "" || (k === "pipeline_id" && v === "preferred") || (Array.isArray(v) && !v.length);
    if (empty || v === DEFAULTS[k]) delete out[k];
    else out[k] = v;
  }
  for (const k of Object.keys(before)) if (!(k in value)) delete out[k];
  return out;
}

class AvatarEditor extends HTMLElement {
  setConfig(config) {
    this._config = config;
    this._render();
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (this._form) this._form.hass = hass;
    if (first) {
      this._render();
      this._people();
    }
  }

  _t(key, from = TEXT) {
    const fr = (this._hass?.locale?.language || this._hass?.language || "fr").startsWith("fr");
    return from[key]?.[fr ? 0 : 1] ?? key;
  }

  async _render() {
    if (!this._hass || !this._config) return;
    if (!this._form) {
      const f = (this._form = document.createElement("ha-form"));
      f.computeLabel = (s) => this._t(s.name);
      f.computeHelper = (s) => (HELP[s.name] ? this._t(HELP[s.name]) : undefined);
      f.schema = schema((k, from) => this._t(k, from));
      f.addEventListener("value-changed", (e) => {
        e.stopPropagation();
        this._config = clean(this._config, e.detail.value);
        f.data = { ...DEFAULTS, ...this._config };
        this._need();
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: this._config }, bubbles: true, composed: true }));
      });
      const box = (this._box = document.createElement("div"));
      box.innerHTML = `<style>
        .p{border:1px solid var(--divider-color,#444);border-radius:12px;padding:16px;margin-top:16px;color:var(--primary-text-color)}
        .p h3{margin:0 0 6px;font-weight:500;font-size:16px} .p p{margin:0 0 10px;color:var(--secondary-text-color);font-size:14px}
        .p .names{margin-bottom:12px;font-weight:500} .p .need{color:var(--warning-color,#ffa600)}
        .p button{font:inherit;padding:10px 16px;border:0;border-radius:20px;background:var(--primary-color,#03a9f4);color:var(--text-primary-color,#fff);cursor:pointer}
      </style><div class="p"><h3></h3><p class="t"></p><p class="need"></p><div class="names"></div><button type="button"></button></div>`;
      box.querySelector("h3").textContent = this._t("people");
      box.querySelector(".t").textContent = this._t("people_text");
      const btn = box.querySelector("button");
      btn.textContent = this._t("people_btn");
      btn.onclick = () => this._teach();
      this.append(f, box);
    }
    this._form.hass = this._hass;
    this._form.data = { ...DEFAULTS, ...this._config };
    this._need();
  }

  _need() {
    const c = this._config;
    this._box.querySelector(".need").textContent = c.look_to_wake > 0 && c.faces !== false ? "" : this._t("people_need");
  }

  async _people() {
    const names = this._box?.querySelector(".names");
    if (!names) return;
    if (!window.OrbJarvisFaces) {
      names.textContent = this._t("people_missing");
      this._box.querySelector("button").hidden = true;
      return;
    }
    try {
      const get = (k) => this._hass.connection.sendMessagePromise({ type: `frontend/get_${k}_data`, key: "jarvis_visages" });
      const [a, b] = await Promise.all([get("system"), get("user")]);
      const list = Object.keys({ ...a?.value, ...b?.value });
      names.textContent = list.length ? list.join(", ") : this._t("people_none");
    } catch (e) {
      names.textContent = e.message || e.code || "";
    }
  }

  // La page « Apprendre un visage » du module orb-faces, sur une carte factice : un
  // <dialog> passe au-dessus de la fenêtre de réglages. La caméra ne tourne que pendant ce temps.
  _teach() {
    if (this._dialog) return;
    const dlg = (this._dialog = document.createElement("dialog"));
    dlg.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;border:0;padding:0;background:#0b0f18";
    const stub = document.createElement("div");
    stub.attachShadow({ mode: "open" });
    stub._hass = this._hass;
    stub._config = { ...this._config, look_to_wake: 3, look_devices: null };
    stub._state = "settings"; // jamais « idle » : le regard ne réveille rien ici
    dlg.append(stub);
    document.body.append(dlg);
    dlg.showModal();
    const regard = window.OrbJarvisLook ? new window.OrbJarvisLook(stub) : (stub._regard = { stop() {}, log() {}, note() {} });
    const faces = new window.OrbJarvisFaces(stub);
    regard.note = (m) => !regard.stream && faces.say(m);
    const end = () => {
      if (!this._dialog) return;
      this._dialog = null;
      stub._config = {};
      regard.stop();
      clearTimeout(regard.report);
      dlg.close();
      dlg.remove();
      this._people();
    };
    faces.onClose = end;
    dlg.addEventListener("cancel", (e) => {
      e.preventDefault();
      faces.close();
    });
    this._endTeach = () => faces.close();
    faces.open();
    regard.sync?.();
  }

  connectedCallback() {
    window.orbJarvisEditing = (window.orbJarvisEditing || 0) + 1; // la carte d'aperçu n'allume pas la caméra
  }

  disconnectedCallback() {
    window.orbJarvisEditing--;
    if (this._dialog) this._endTeach();
  }
}

if (!customElements.get(TAG)) customElements.define(TAG, AvatarEditor);

customElements.whenDefined("orb-jarvis-card").then((Card) => {
  Card = Card || customElements.get("orb-jarvis-card");
  Card.getConfigElement = async () => {
    // ha-form n'est chargé par Home Assistant qu'avec un de ses propres éditeurs.
    if (!customElements.get("ha-form")) {
      try {
        const helpers = await window.loadCardHelpers();
        const card = await helpers.createCardElement({ type: "button" });
        await card.constructor.getConfigElement?.();
      } catch (e) {
        console.warn("orb-editor :", e);
      }
    }
    return document.createElement(TAG);
  };
  console.info(`orb-editor ${REGLAGES_VERSION}`);
});
