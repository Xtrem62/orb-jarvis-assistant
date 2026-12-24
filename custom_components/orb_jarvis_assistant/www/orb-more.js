// Complément de orb-jarvis-card : minuteurs, liste de courses, musique, énergie, messages de la
// famille, bonjour personnalisé, thèmes, ambiances, mode nuit et page de diagnostic 🩺.
const MORE_VERSION = "1.5.0";
window.orbJarvisVersion = new URL(import.meta.url).searchParams.get("v"); // lue par orb-panel.js
const DOMAIN = "orb_jarvis_assistant";

const tx = (fr, en) =>
  String(window.orbJarvisLang || document.documentElement.lang || navigator.language || "en").startsWith("fr") ? fr : en;
const loc = () => window.orbJarvisLang || document.documentElement.lang || navigator.language || "en";
const plain = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Couleurs : repos, écoute, réflexion, parole
const THEMES = {
  ocean: ["#1f9dff", "#2ee6c9", "#5b6cff", "#7fdcff"],
  forest: ["#2fbf71", "#b6e34a", "#2a9d8f", "#8ef0a8"],
  ember: ["#ff6b3d", "#ffc24b", "#ff3d8a", "#ffa14b"],
  gold: ["#e8b23a", "#fff0a8", "#c98a2b", "#ffd76a"],
  rose: ["#ff6fa8", "#ffb3cf", "#c76bff", "#ff8fb8"],
  violet: ["#9b5cff", "#5cc8ff", "#d05cff", "#c79bff"],
  white: ["#cfd8e6", "#ffffff", "#9fb4d6", "#e9eef7"],
  christmas: ["#1fc56a", "#ffe08a", "#ff5a5f", "#ff4d5a"],
  halloween: ["#ff7a18", "#8bff3d", "#a03cff", "#ffb01f"],
  valentine: ["#ff3d6e", "#ffa3c4", "#d13cff", "#ff6b8f"],
  newyear: ["#ff9a2e", "#ffe9a8", "#5b8cff", "#ffb347"],
};
// Fêtes : premier et dernier jour (mois × 100 + jour ; un début après la fin passe le 1er janvier)
const SEASONS = { christmas: [1201, 1226], newyear: [1231, 102], valentine: [210, 214], halloween: [1024, 1031] };
const PARTY = ["#ffd76a", "#ff5a8a", "#5cc8ff", "#8ef0a8", "#c79bff", "#fff3c4"];
const SHAPES = { orb: 0, crystal: 1, ring: 2, flower: 3 };
const VARS = ["--avatar-color", "--avatar-listen-color", "--avatar-think-color", "--avatar-speak-color"];

const TODO_WORDS = /liste (de|des) (mes |nos )?(courses|t[âa]ches)|(ma|la|notre) liste\b|shopping list|grocer(y|ies)|to.?do list/i;
const MUSIC_WORDS = /musique|chanson|playlist|\bradio\b|\bmusic\b|\bsongs?\b|qu.est.ce qui (joue|passe)|what.s playing/i;

const CSS = `
  .timers { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; position: relative; z-index: 1; }
  .timers:empty { display: none; }
  .tm { display: flex; align-items: center; gap: 8px; border-radius: 20px; padding: 6px 6px 6px 14px; font-size: .95em;
    color: var(--primary-text-color); background: color-mix(in srgb, var(--c) 16%, transparent); border: 1px solid color-mix(in srgb, var(--c) 40%, transparent); }
  .tm b { font-variant-numeric: tabular-nums; font-weight: 600; }
  .tm button { border: 0; background: none; color: inherit; font-size: 18px; width: 30px; height: 30px; cursor: pointer; opacity: .7; }
  .tm.ring { background: #ffb547; color: #1d1400; border-color: #ffb547; animation: tm-ring 1s ease-in-out infinite; }
  .tm.ring button { opacity: 1; width: auto; padding: 0 10px; font-size: .95em; font-weight: 600; }
  @keyframes tm-ring { 50% { transform: scale(1.06); } }
  .stage svg.count { position: absolute; inset: -4%; width: 108%; height: 108%; transform: rotate(-90deg); pointer-events: none; overflow: visible; }
  .stage svg.count circle { fill: none; stroke-width: 1.6; stroke: color-mix(in srgb, var(--c) 18%, transparent); }
  .stage svg.count .left { stroke: var(--c); stroke-linecap: round; transition: stroke-dashoffset .5s linear; }
  /* Bonjour : plusieurs cartes à la fois, plus serrées sur les petits écrans */
  .widgets[data-brief] > .wg { flex-shrink: 0; }
  @media (orientation: landscape) and (max-height: 760px), (max-width: 500px) {
    .widgets[data-brief] :is(.wx-fc, .wx-loc, .wx-meta) { display: none; }
    .widgets[data-brief] { zoom: .85; }
  }
  @media (orientation: landscape) and (max-height: 860px) {
    .widgets[data-brief] :is(.wx-fc, .wx-loc, .wx-meta) { display: none; }
  }
  /* Qui est à la maison : vert présent, rouge absent, gris inconnu */
  .pp { display: flex; justify-content: space-around; flex-wrap: wrap; gap: 10px 6px; padding: 8px 0 4px; }
  .pp div { --p: #9aa0a6; width: 68px; text-align: center; font-size: 13px; line-height: 1.35; }
  .pp .home { --p: #4caf50; }
  .pp .away { --p: #f44336; }
  .pp i { display: grid; place-items: center; width: 54px; height: 54px; margin: 0 auto 6px; box-sizing: border-box; border-radius: 50%;
    border: 3px solid var(--p); box-shadow: 0 0 12px var(--p); background: #8883 center / cover; font: 500 22px/1 inherit; font-style: normal; }
  .pp .away i { filter: saturate(.5); }
  .pp small { display: block; color: var(--p); }
  .pn .ic { font-size: 24px; width: 34px; text-align: center; flex: none; }
  .td { display: flex; align-items: center; gap: 10px; width: 100%; text-align: left; font: inherit; font-size: .92em; color: inherit; background: none; border: 0;
    border-top: 1px solid color-mix(in srgb, var(--c) 12%, transparent); padding: 8px 2px; cursor: pointer; }
  .td i { width: 18px; height: 18px; border-radius: 50%; border: 2px solid var(--secondary-text-color); flex: none; box-sizing: border-box; }
  .td.done { opacity: .45; text-decoration: line-through; } .td.done i { background: #3ddc84; border-color: #3ddc84; }
  .mu { display: flex; gap: 14px; align-items: center; }
  .mu .art { width: 92px; height: 92px; border-radius: 12px; object-fit: cover; background: color-mix(in srgb, var(--c) 20%, transparent); display: grid; place-items: center; font-size: 34px; flex: none; }
  .mu .tx { min-width: 0; flex: 1; } .mu .tx > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: block; }
  .mu small { color: var(--secondary-text-color); }
  .mu .bt { display: flex; gap: 4px; margin-top: 6px; }
  .mu .bt button { width: 42px; height: 42px; border-radius: 50%; border: 0; font-size: 17px; cursor: pointer; color: inherit; background: color-mix(in srgb, var(--c) 18%, transparent); }
  .pn input[type=range] { width: 100%; margin-top: 10px; accent-color: var(--c); }
  .en-t { font-size: 2em; font-weight: 300; line-height: 1.1; } .en-t small { font-size: .45em; color: var(--secondary-text-color); }
  .en-b { display: flex; align-items: flex-end; gap: 2px; height: 90px; margin-top: 12px; border-bottom: 1px solid color-mix(in srgb, var(--primary-text-color) 25%, transparent); }
  .en-b button { flex: 1; min-width: 0; height: 100%; padding: 0; border: 0; background: none; display: flex; align-items: flex-end; justify-content: center; cursor: pointer; }
  .en-b i { display: block; width: 100%; max-width: 22px; min-height: 1px; border-radius: 4px 4px 0 0; background: #3d8bfd; }
  .en-b button:hover i, .en-b button.on i { background: #8ab8ff; }
  .en-x { display: flex; justify-content: space-between; font-size: .72em; color: var(--secondary-text-color); margin-top: 3px; }
  .en-v { font-size: .8em; min-height: 1.4em; margin-top: 4px; color: var(--secondary-text-color); }
  .msg-t { font-size: 1.15em; line-height: 1.4; }
  .season { position: absolute; inset: 0; overflow: hidden; pointer-events: none; z-index: 0; }
  .season span { position: absolute; top: -8%; animation: snow linear infinite; color: #fff; opacity: .7; }
  .season.halloween span { top: auto; left: -12%; animation-name: bat; }
  .season.valentine span { top: auto; bottom: -10%; animation-name: heart; }
  .season.newyear .conf { width: 6px; height: 11px; border-radius: 1px; background: currentColor; }
  .season.newyear .fire { width: 4px; height: 4px; border-radius: 50%; animation: fire 4s ease-out infinite; }
  @keyframes heart { 25% { transform: translate(3vw, -31vh) rotate(12deg); } 50% { transform: translate(-2vw, -62vh) rotate(-12deg); } 75% { transform: translate(3vw, -93vh) rotate(12deg); } to { transform: translate(0, -125vh); } }
  @keyframes fire { 0% { opacity: 0; transform: scale(.05); } 6% { opacity: 1; } 35% { opacity: .9; transform: scale(1); } 60%, to { opacity: 0; transform: translateY(24px) scale(1.12); } }
  @keyframes snow { to { transform: translate(6vw, 125vh) rotate(200deg); } }
  @keyframes bat { 25% { transform: translate(35vw, -8vh); } 50% { transform: translate(65vw, 5vh); } to { transform: translate(135vw, -10vh); } }
  .dim { position: absolute; inset: 0; background: #000; opacity: 0; pointer-events: none; transition: opacity 1.5s; z-index: 5; }
  .wrap[data-night] ~ .dim { opacity: .7; }
  .wrap[data-night]:not([data-state="idle"]) ~ .dim, .wrap[data-night]:has(.widgets > *, .tm.ring) ~ .dim { opacity: .3; transition-duration: .3s; }
  .wrap[data-alarm] ~ .dim { opacity: 0 !important; }
  .diag-btn { position: fixed; top: calc(12px + var(--bar, 0px)); right: calc(12px + var(--n, 0) * 52px); width: 44px; height: 44px; border-radius: 50%; border: 0; background: #ffffff14; font-size: 20px; opacity: .6; z-index: 10; cursor: pointer; }
  @media (orientation: portrait) { .diag-btn { right: 12px; top: calc(12px + var(--bar, 0px) + var(--n, 0) * 50px); } }
  .set-btn { position: fixed; top: calc(16px + var(--bar, 0px)); right: calc(16px + var(--n, 0) * 52px); width: 36px; height: 36px; padding: 0; display: grid; place-items: center; border: 0; border-radius: 50%;
    background: none; color: var(--primary-text-color, #e8eaf0); --mdc-icon-size: 20px; opacity: .3; z-index: 10; cursor: pointer; transition: opacity .2s; }
  @media (orientation: portrait) { .set-btn { right: 16px; top: calc(12px + var(--bar, 0px) + var(--n, 0) * 50px); } }
  .set-btn:is(:hover, :focus-visible, :active) { opacity: .9; }
  .row .on-i { --mdc-icon-size: 22px; color: #ffd257; flex: none; }
  .pn-h .on-i { --mdc-icon-size: 32px; color: #ffd257; flex: none; }
  .pn.ok .pn-h .on-i { color: #3ddc84; }
  .diag { position: fixed; inset: 0; z-index: 20; background: #0b0f18; color: #e8eef5; overflow: auto; padding: 24px 20px; box-sizing: border-box; font-size: 16px; }
  .diag > div { max-width: 640px; margin: 0 auto; display: flex; flex-direction: column; gap: 10px; }
  .diag h2 { margin: 0; font-weight: 500; } .diag p { margin: 0; opacity: .75; }
  .diag .ck { display: flex; gap: 12px; background: #1b2230; border-radius: 12px; padding: 12px 14px; }
  .diag .ck small { display: block; opacity: .8; margin-top: 2px; line-height: 1.4; }
  .diag .ft { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 6px; }
  .diag .ft button { font-size: 16px; padding: 12px 18px; border-radius: 12px; border: 0; background: #2a3550; color: inherit; cursor: pointer; }
  .diag .ft .go { background: #2f7bff; }
  @media (prefers-reduced-motion: reduce) { .season { display: none; } .tm.ring { animation: none; } }
`;

const HOME_TOOL = /who_is_home$/;
// « Qu'est-ce qui est allumé ? » : une question sur tous les appareils (les lumières seules ont déjà leur carte).
const ON_WORDS = /(ce qui|quoi|quels?|quelles?|appareils?|prises?|des (choses|trucs)|quelque chose|tout)\b.*(allum[ée]|activ[ée]|branch[ée]|en marche|fonctionne|\btourne)|(allum[ée]|activ[ée]).*\b(quoi|quelque chose)|(what|which|anything|everything|devices?)\b.*(turned on|switched on|running|\bon\b(?= *(\?|\.|$|right now|now|at home|in the house)))/i;
const ON_NOT = /lumi[eè]re|lampe|[ée]clairage|\blights?\b|\blamps?\b|alarm|musique|\bmusic\b|calend|agenda|[ée]teins|[ée]teindre|\b(allumer?|allumes|turn (on|off)|switch (on|off))\b/i;
const ON_ICONS = { light: "mdi:lightbulb", switch: "mdi:power-plug", fan: "mdi:fan", climate: "mdi:thermostat", media_player: "mdi:television", humidifier: "mdi:air-humidifier", vacuum: "mdi:robot-vacuum" };
const make = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const clock = (sec) => {
  const s = Math.max(0, Math.ceil(sec));
  const p = (n) => String(n).padStart(2, "0");
  return s >= 3600 ? `${Math.floor(s / 3600)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}` : `${Math.floor(s / 60)}:${p(s % 60)}`;
};

class More {
  constructor(card) {
    this.card = card;
    this.silenced = new Set();
    this.offset = 0; // horloge de l'appareil − horloge de Home Assistant
    const root = card.shadowRoot;
    root.append(make("style", "", CSS));
    this.timers = make("div", "timers");
    card._you.before(this.timers);
    this.dim = make("div", "dim");
    root.querySelector("ha-card").append(this.dim);
    // Toucher l'écran pendant la sonnerie l'arrête, sans lancer l'écoute.
    card._wrap.addEventListener(
      "click",
      (e) => {
        if (!this.ringing?.length || e.target.closest?.(".tm")) return;
        e.stopPropagation();
        e.preventDefault();
        this.ringing.forEach((t) => this.cancel(t.id));
      },
      true
    );
    this.config();
    this.onHass();
  }

  start() {
    if (!this.tick) this.tick = setInterval(() => this.everyHalfSecond(), 500);
  }

  stop() {
    clearInterval(this.tick);
    this.tick = null;
    this.closeDiag?.();
  }

  get hass() {
    return this.card._hass;
  }

  call(service, data, domain = DOMAIN) {
    return Promise.resolve(this.hass.callService(domain, service, data)).catch(() => {});
  }

  // ---------- Style ----------
  config() {
    const c = this.card._config;
    const season = this.season(c.season);
    // Une couleur choisie passe avant celles de la fête (la neige, les cœurs… restent).
    const colors = THEMES[c.theme] || (!c.color && THEMES[season]) || [];
    VARS.forEach((v, i) => {
      const color = (!i && c.color) || colors[i];
      if (color) this.card._wrap.style.setProperty(v, color);
      else this.card._wrap.style.removeProperty(v);
    });
    this.card._shape = SHAPES[c.shape] || 0;
    this.card._orbDirty = true;
    if (season !== this.shown) {
      this.shown = season;
      this.flakes?.remove();
      this.flakes = null;
      if (season) this.card._wrap.prepend((this.flakes = this.decor(season)));
    }
    this.night();
  }

  season(wanted, now = new Date()) {
    if (wanted !== "auto") return SEASONS[wanted] ? wanted : "";
    const day = (now.getMonth() + 1) * 100 + now.getDate();
    const on = ([a, b]) => (a <= b ? day >= a && day <= b : day >= a || day <= b);
    return Object.keys(SEASONS).find((k) => on(SEASONS[k])) || "";
  }

  decor(season) {
    const box = make("div", `season ${season}`);
    box.setAttribute("aria-hidden", "true");
    const [count, signs, size, more, time] = {
      christmas: [26, ["❄"], 8, 14, 12],
      halloween: [6, ["🦇"], 18, 16, 14],
      valentine: [16, ["❤", "♥", "💕"], 12, 18, 14],
      newyear: [22, [""], 8, 0, 9],
    }[season];
    for (let i = 0; i < count; i++) {
      const s = make("span", season === "newyear" ? "conf" : "", signs[i % signs.length]);
      const r = Math.random();
      if (season === "halloween") s.style.top = `${10 + Math.random() * 70}%`;
      else s.style.left = `${Math.random() * 100}%`;
      if (season === "valentine") s.style.color = ["#ff4d7d", "#ff8fb8", "#ff3355"][i % 3];
      if (season === "newyear") s.style.color = PARTY[i % PARTY.length];
      s.style.fontSize = `${size + r * more}px`;
      s.style.animationDuration = `${time + r * 14}s`;
      s.style.animationDelay = `${-Math.random() * 26}s`;
      box.append(s);
    }
    if (season === "newyear") {
      // Feux d'artifice : un point dont les ombres forment les étincelles.
      for (let i = 0; i < 6; i++) {
        const s = make("span", "fire");
        const color = PARTY[i];
        s.style.left = `${[14, 82, 30, 68, 8, 90][i]}%`;
        s.style.top = `${[18, 14, 34, 38, 52, 46][i]}%`;
        s.style.boxShadow = Array.from({ length: 30 }, (_, n) => {
          const far = n < 18 ? 68 : 38;
          const a = (n / (n < 18 ? 18 : 12)) * 2 * Math.PI;
          return `${Math.round(Math.cos(a) * far)}px ${Math.round(Math.sin(a) * far)}px 0 ${n % 3 ? color : "#fff"}`;
        }).join(",");
        s.style.animationDelay = `${-i * 0.67}s`;
        box.append(s);
      }
    }
    return box;
  }

  isNight(now = new Date()) {
    const min = (t) => {
      const m = String(t || "").match(/^(\d{1,2}):(\d{2})/);
      return m ? +m[1] * 60 + +m[2] : null;
    };
    const a = min(this.card._config.night_from);
    const b = min(this.card._config.night_until);
    if (a == null || b == null || a === b) return false;
    const n = now.getHours() * 60 + now.getMinutes();
    return a < b ? n >= a && n < b : n >= a || n < b;
  }

  night() {
    const on = this.isNight();
    this.card._wrap.toggleAttribute("data-night", on && !!this.card._config.fullscreen);
    const volume = on ? Math.min(100, Math.max(5, Number(this.card._config.night_volume) || 40)) / 100 : 1;
    if (volume === this.card._volume) return;
    this.card._volume = volume;
    if (this.card._voiceOut) this.card._voiceOut.gain.value = volume;
  }

  // ---------- Minuteurs ----------
  onHass() {
    if (!this.hass) return;
    const st = this.hass.states[this.card._config.timers_entity || `sensor.${DOMAIN}_timers`];
    if (st !== this.timerState) {
      if (this.timerState && st && document.visibilityState === "visible") {
        // L'heure du changement vient de Home Assistant : une tablette mal à l'heure compte juste.
        const gap = Date.now() - Date.parse(st.last_updated);
        if (Math.abs(gap) < 864e5) this.offset = Math.abs(gap) > 1500 ? gap : 0;
      }
      this.timerState = st;
      this.list = st?.attributes?.timers || [];
      this.ringing = (st?.attributes?.finished || []).filter((t) => !this.silenced.has(t.id));
      this.drawTimers();
    }
    const el = this.card._widgets.querySelector('.pn[data-kind="music"]');
    if (el && this.musicSig(el._id) !== el._music) this.drawMusic(el);
    this.button();
  }

  left(t) {
    return (Date.parse(t.end) + this.offset - Date.now()) / 1000;
  }

  drawTimers() {
    this.timers.textContent = "";
    this.rows = [];
    for (const t of this.ringing || []) {
      const row = make("div", "tm ring");
      row.append(make("span", "", `⏰ ${t.name || tx("Minuteur terminé", "Timer done")}`));
      const b = make("button", "", tx("Arrêter", "Stop"));
      b.onclick = () => this.cancel(t.id);
      row.append(b);
      this.timers.append(row);
    }
    const soon = (this.list || []).filter((t) => t.kind === "timer" || this.left(t) < 43200).slice(0, 4);
    for (const t of soon) {
      const row = make("div", "tm");
      const time = make("b");
      const label = t.name.length > 28 ? `${t.name.slice(0, 27)}…` : t.name;
      row.append(t.kind === "timer" ? "⏱" : "🔔", time, make("span", "", label));
      const b = make("button", "", "×");
      b.setAttribute("aria-label", tx("Annuler", "Cancel"));
      b.onclick = () => this.cancel(t.id);
      row.append(b);
      this.timers.append(row);
      this.rows.push([t, time]);
    }
    this.everyHalfSecond();
  }

  cancel(id) {
    this.silenced.add(id);
    this.ringing = (this.ringing || []).filter((t) => t.id !== id);
    this.call("cancel_timer", { id });
    this.drawTimers();
  }

  everyHalfSecond() {
    this.button(); // le bouton 👤 peut arriver plus tard : on se range à la suite
    this.gear();
    // Les boutons restent sous la barre de Home Assistant, sinon ils cachent son crayon.
    const bar = !this.card._config.fullscreen ? 0 : Math.max(0, Math.min(120, Math.round(this.card.getBoundingClientRect().top)));
    if (bar !== this.bar) this.card.style.setProperty("--bar", `${(this.bar = bar)}px`);
    for (const [t, el] of this.rows || []) {
      el.textContent =
        t.kind === "timer"
          ? clock(this.left(t))
          : new Date(Date.parse(t.end)).toLocaleTimeString(loc(), { hour: "2-digit", minute: "2-digit" });
    }
    const next = (this.list || []).find((t) => t.kind === "timer");
    const stage = this.card.shadowRoot.querySelector(".stage");
    let svg = stage.querySelector("svg.count");
    if (next && !svg) {
      stage.insertAdjacentHTML(
        "beforeend",
        `<svg class="count" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48"/><circle class="left" cx="50" cy="50" r="48" pathLength="100" stroke-dasharray="100"/></svg>`
      );
      svg = stage.querySelector("svg.count");
    } else if (!next && svg) svg.remove();
    if (next) svg.querySelector(".left").style.strokeDashoffset = 100 - Math.max(0, Math.min(100, (100 * this.left(next)) / next.seconds));
    const now = Date.now();
    if (this.ringing?.length && now - (this.lastRing || 0) > 2400) this.ring(now);
    if (now - (this.lastSlow || 0) > 15000) {
      this.lastSlow = now;
      this.config();
      this.button();
    }
  }

  // Trois notes, sauf pendant qu'on parle. Une seule carte sonne par page.
  ring(now) {
    this.lastRing = now;
    if (document.hidden || ["speaking", "listening", "thinking"].includes(this.card._state)) return;
    if (now - (window.orbJarvisRing || 0) < 2000) return;
    window.orbJarvisRing = now;
    try {
      const ctx = this.card._ensureAudioCtx();
      [784, 988, 1319].forEach((f, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        const at = ctx.currentTime + 0.02 + i * 0.16;
        o.type = "triangle";
        o.frequency.value = f;
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(0.35, at + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
        o.connect(g).connect(ctx.destination);
        o.start(at);
        o.stop(at + 0.55);
      });
    } catch (e) {}
  }

  // ---------- Réponses de l'assistant ----------
  onTool(run, delta) {
    for (const call of delta.tool_calls || []) {
      const name = call.tool_name || "";
      if (/^todo__|HassList|HassShoppingList/.test(name)) run.todo = call.tool_args?.name || call.tool_args?.todo_list || true;
      if (/HassMedia|HassSetVolume/.test(name)) run.music = true;
      if (/daily_briefing$/.test(name)) run.brief = run.brief || {};
      if (HOME_TOOL.test(name) && this.card._config.show_widgets) this.card._cardsOnly(true);
    }
    if (this.card._config.show_widgets && this.asksOn(run.text)) this.card._cardsOnly(true);
    if (delta.role !== "tool_result") return;
    const data = delta.result?.data || delta.tool_result || {};
    if (/LiveContext/i.test(delta.tool_name || "")) run.context = JSON.stringify(data);
    if (/energy_usage$/.test(delta.tool_name || "") && data.chart?.length) run.energy = data;
    if (/daily_briefing$/.test(delta.tool_name || "") && data.date) run.brief = data;
    if (HOME_TOOL.test(delta.tool_name || "") && data.people) run.people = data.people;
  }

  show(run) {
    const text = run.text || "";
    if (run.todo || TODO_WORDS.test(text)) this.showList(typeof run.todo === "string" ? run.todo : "", text);
    if (run.energy) this.showEnergy(run.energy);
    if (run.music || MUSIC_WORDS.test(text)) this.showMusic(run.player);
    this.card._widgets.toggleAttribute("data-brief", !!run.brief);
    if (run.brief) this.showBriefing(run);
    if (run.people) this.showPeople(run.people);
    // « Te revoilà » : tous les devoirs à faire, pas seulement ceux de demain
    if (this.back && text === this.back.text) {
      const kid = this.card._pronote(this.back.name);
      if (kid) this.card._showHomework(kid, "", [], this.card._config.school_seconds);
      this.back = null;
    }
    if (!run.devShown && this.asksOn(text)) this.showOn(run);
  }

  // ---------- Ce qui est allumé ----------
  asksOn(text) {
    return ON_WORDS.test(text || "") && !ON_NOT.test(text);
  }

  // Les appareils que l'assistant connaît. La liste est réservée aux administrateurs : sinon, ceux qu'il vient
  // de consulter, et à défaut tous sauf les réglages techniques.
  async known(run) {
    const h = this.hass;
    const all = Object.keys(h.states).filter((id) => {
      const e = h.entities?.[id];
      return ON_ICONS[id.split(".")[0]] && !e?.entity_category && !e?.hidden && e?.platform !== "browser_mod" && !Array.isArray(h.states[id].attributes.entity_id);
    });
    if (h.user?.is_admin) {
      try {
        const list = (await h.connection.sendMessagePromise({ type: "homeassistant/expose_entity/list" })).exposed_entities;
        return all.filter((id) => list[id]?.conversation);
      } catch (e) { /* liste indisponible */ }
    }
    if (!run.context) return all;
    return all.filter((id) => run.context.includes((h.states[id].attributes.friendly_name || id).trim()));
  }

  async showOn(run) {
    const ids = await this.known(run);
    if (!ids.length || (this.card._run && this.card._run !== run)) return;
    this.card._panel("on", null, (el) => this.drawOn(el, ids), () => ids);
  }

  drawOn(el, ids) {
    const S = this.hass.states;
    const on = ids.filter((id) => {
      const s = S[id]?.state;
      const d = id.split(".")[0];
      if (d === "climate") return s && !["off", "unavailable", "unknown"].includes(s);
      return d === "media_player" ? ["on", "playing", "buffering"].includes(s) : d === "vacuum" ? s === "cleaning" : s === "on";
    });
    const rank = (id) => Object.keys(ON_ICONS).indexOf(id.split(".")[0]);
    on.sort((a, b) => rank(a) - rank(b)); // les lumières d'abord
    const icon = (name) => {
      const i = make("ha-icon", "on-i");
      i.setAttribute("icon", name);
      return i;
    };
    el.classList.toggle("lit", !!on.length);
    el.classList.toggle("ok", !on.length);
    const t = make("div");
    const n = on.length;
    t.append(make("b", "", tx("Allumé en ce moment", "On right now")), make("small", "", n ? `${n} ${tx(n > 1 ? "appareils" : "appareil", n > 1 ? "devices" : "device")}` : tx("✓ Tout est éteint", "✓ Everything is off")));
    el.querySelector(".pn-h").replaceChildren(icon(n ? "mdi:power" : "mdi:power-off"), t);
    const rows = on.slice(0, 8).map((id) => {
      const a = S[id].attributes;
      const d = id.split(".")[0];
      const row = make("div", "row lit");
      const value = d === "light" && a.brightness ? `${Math.round((a.brightness / 255) * 100)} %` : d === "climate" && a.temperature != null ? `${a.temperature}°` : tx("Allumé", "On");
      row.append(icon(a.icon || ON_ICONS[d]), make("span", "rn", (a.friendly_name || id).replace(/\s+/g, " ").trim()), make("span", "rv", value));
      return row;
    });
    if (n > 8) rows.push(make("div", "row", tx(`et ${n - 8} de plus`, `and ${n - 8} more`)));
    el.querySelector(".pn-l").replaceChildren(...rows);
  }

  // ---------- Qui est à la maison ----------
  // people : { prénom: "person.…" }. La carte suit les arrivées et les départs tant qu'elle est affichée.
  showPeople(people) {
    const all = Object.entries(people).filter(([, id]) => this.hass.states[id]);
    if (all.length) this.card._panel("people", null, (el) => this.drawPeople(el, all), () => all.map(([, id]) => id));
  }

  drawPeople(el, all) {
    const state = (id) => this.hass.states[id]?.state;
    const head = el.querySelector(".pn-h");
    head.textContent = "";
    const t = make("div");
    const n = all.filter(([, id]) => state(id) === "home").length;
    const unsure = all.some(([, id]) => ["unknown", "unavailable"].includes(state(id)));
    t.append(make("b", "", tx("À la maison", "At home")), make("small", "", n ? `${n} ${tx("sur", "of")} ${all.length}` : unsure ? tx("Présence incertaine", "Not sure") : tx("Personne", "Nobody")));
    head.append(make("span", "ic", "🏠"), t);
    const list = make("div", "pp");
    for (const [name, id] of all) {
      const s = state(id);
      const lost = !s || s === "unknown" || s === "unavailable";
      const one = make("div", lost ? "" : s === "home" ? "home" : "away");
      const face = make("i");
      const pic = this.hass.states[id]?.attributes.entity_picture;
      if (pic) face.style.backgroundImage = `url(${JSON.stringify(pic)})`;
      else face.textContent = name[0];
      one.append(face, name, make("small", "", lost ? tx("Inconnu", "Unknown") : s === "home" ? tx("Présent", "Home") : tx("Absent", "Away")));
      list.append(one);
    }
    el.querySelector(".pn-l").replaceChildren(list);
  }

  // ---------- Bonjour et briefing ----------
  // Une carte par sujet annoncé, sous la météo : rendez-vous, ouvertures, alarme.
  showBriefing(run) {
    const c = this.card;
    if (run.brief.appointments_today) c._panel("day", null, (el) => this.drawDay(el, run.brief), () => []);
    c._showOpenings("");
    const alarm = c._alarmEntity();
    if (alarm) c._showDevices(run, [alarm]);
    ['.pn[data-kind="day"]', '.pn[data-kind="open"]', `.dev[data-id="${alarm}"]`].forEach((q, i) => {
      const el = c._widgets.querySelector(q);
      if (!el) return;
      el.style.order = i + 1;
      c._armWidget(el, c._config.weather_seconds); // toutes les cartes partent ensemble
    });
  }

  drawDay(el, brief) {
    const list = Array.isArray(brief.appointments_today) ? brief.appointments_today : []; // sinon : une phrase pour l'IA
    const off = brief.unavailable_calendars?.length;
    const note = off ? tx("Un agenda ne répond pas", "A calendar is not responding") : list.length ? "" : tx("Aucun aujourd'hui", "None today");
    const head = el.querySelector(".pn-h");
    head.textContent = "";
    const t = make("div");
    const left = list.filter((e) => !e.over).length;
    t.append(make("b", "", tx("Rendez-vous", "Appointments")), make("small", "", note || (left ? tx("Aujourd'hui", "Today") : tx("Plus rien aujourd'hui", "Nothing left today"))));
    head.append(make("span", "ic", "📅"), t);
    const rows = el.querySelector(".pn-l");
    rows.textContent = "";
    for (const e of list.slice(0, 5)) {
      const row = make("div", "row");
      if (e.over) row.style.opacity = 0.5;
      row.append(make("span", "rn", e.title || "—"), make("span", "rv", /^\d/.test(e.start) ? e.start : tx("Journée", "All day")));
      rows.append(row);
    }
    if (list.length > 5) rows.append(make("small", "", `+ ${list.length - 5}`));
  }

  // ---------- Liste de courses ----------
  listFor(name, text) {
    const h = this.hass;
    const ids = Object.keys(h.states).filter((id) => id.startsWith("todo.") && this.card._visible(id));
    const label = (id) => plain(h.states[id].attributes.friendly_name || id);
    return (
      ids.find((id) => name && label(id) === plain(name)) ||
      ids.find((id) => text && label(id).length > 3 && plain(text).includes(label(id))) ||
      (h.states[this.card._config.todo_entity] && this.card._config.todo_entity) ||
      ids.find((id) => /course|shopping|grocer/.test(`${id} ${label(id)}`)) ||
      ids[0]
    );
  }

  showList(name, text) {
    const id = this.listFor(name, text);
    if (!id) return;
    const old = this.card._widgets.querySelector('.pn[data-kind="todo"]');
    if (old && old._id !== id) this.card._dropWidget(old, true);
    this.card._panel("todo", null, (el) => this.drawList(el), () => [id], 60);
    const el = this.card._widgets.querySelector('.pn[data-kind="todo"]');
    if (el._unsub) return;
    el._id = id;
    el._unsub = () => (el._unsub = null);
    this.hass.connection
      .subscribeMessage(
        (m) => {
          el._items = m.items || [];
          this.drawList(el);
        },
        { type: "todo/item/subscribe", entity_id: id }
      )
      .then((unsub) => (el.isConnected ? (el._unsub = unsub) : unsub()))
      .catch(() => {});
  }

  drawList(el) {
    const st = this.hass.states[el._id];
    if (!st) return;
    const open = (el._items || []).filter((i) => i.status !== "completed");
    const head = el.querySelector(".pn-h");
    head.textContent = "";
    const t = make("div");
    t.append(make("b", "", st.attributes.friendly_name || el._id), make("small", "", el._items ? (open.length ? `${open.length} ${tx("à prendre ou à faire", "left")}` : tx("Tout est coché", "All done")) : "…"));
    head.append(make("span", "ic", "🛒"), t);
    const list = el.querySelector(".pn-l");
    list.textContent = "";
    for (const item of open.slice(0, 15)) {
      const b = make("button", "td");
      b.append(make("i"), make("span", "", item.summary));
      b.onclick = () => {
        b.classList.add("done");
        this.call("update_item", { entity_id: el._id, item: item.uid || item.summary, status: "completed" }, "todo");
        this.card._armWidget(el, 60);
      };
      list.append(b);
    }
    if (open.length > 15) list.append(make("small", "", `+ ${open.length - 15}`));
  }

  // ---------- Musique ----------
  playerFor(id) {
    const h = this.hass;
    const all = Object.keys(h.states).filter((x) => x.startsWith("media_player.") && this.card._visible(x));
    const st = (s) => all.find((x) => h.states[x].state === s && h.states[x].attributes.media_title);
    if (id && h.states[id]) return id;
    return st("playing") || (h.states[this.card._config.media_player] && this.card._config.media_player) || st("paused");
  }

  showMusic(id) {
    id = this.playerFor(id);
    if (!id || ["unavailable", "unknown"].includes(this.hass.states[id].state)) return;
    this.card._panel("music", null, (el) => { el._id = id; this.drawMusic(el); }, () => [id], 45);
  }

  musicSig(id) {
    const s = this.hass.states[id];
    const a = s?.attributes || {};
    return [s?.state, a.media_title, a.media_artist, a.entity_picture].join("|");
  }

  drawMusic(el) {
    const id = el._id;
    const s = this.hass.states[id];
    if (!s) return;
    el._music = this.musicSig(id);
    const a = s.attributes;
    const can = (bit) => (a.supported_features & bit) !== 0;
    el.querySelector(".pn-h").textContent = "";
    const body = el.querySelector(".pn-l");
    body.textContent = "";
    const box = make("div", "mu");
    let art = make("div", "art", "🎵");
    if (a.entity_picture) {
      art = make("img", "art");
      art.alt = "";
      art.src = this.hass.hassUrl ? this.hass.hassUrl(a.entity_picture) : a.entity_picture;
      art.onerror = () => art.replaceWith(make("div", "art", "🎵"));
    }
    const right = make("div", "tx");
    right.append(
      make("b", "", a.media_title || tx("Rien en cours", "Nothing playing")),
      make("small", "", [a.media_artist, a.media_album_name].filter(Boolean).join(" · ") || " "),
      make("small", "", a.friendly_name || id)
    );
    const bt = make("div", "bt");
    const add = (icon, label, service) => {
      const b = make("button", "", icon);
      b.setAttribute("aria-label", label);
      b.onclick = () => {
        this.call(service, { entity_id: id }, "media_player");
        this.card._armWidget(el, 45);
      };
      bt.append(b);
    };
    if (can(16)) add("⏮", tx("Précédent", "Previous"), "media_previous_track");
    if (s.state === "playing" ? can(1) : can(16384))
      s.state === "playing" ? add("⏸", "Pause", "media_pause") : add("▶", tx("Lecture", "Play"), "media_play");
    if (can(32)) add("⏭", tx("Suivant", "Next"), "media_next_track");
    right.append(bt);
    box.append(art, right);
    body.append(box);
    if (can(4) && a.volume_level != null) {
      const v = make("input");
      v.type = "range";
      v.min = 0;
      v.max = 100;
      v.value = Math.round(a.volume_level * 100);
      v.setAttribute("aria-label", "Volume");
      v.onchange = () => {
        this.call("volume_set", { entity_id: id, volume_level: v.value / 100 }, "media_player");
        this.card._armWidget(el, 45);
      };
      body.append(v);
    }
  }

  // ---------- Énergie ----------
  showEnergy(data) {
    this.card._panel("energy", null, (el) => this.drawEnergy(el, data), () => [], 45);
  }

  drawEnergy(el, d) {
    const num = (v, n = 1) => Number(v).toLocaleString(loc(), { maximumFractionDigits: n });
    const title = { today: tx("Aujourd'hui", "Today"), yesterday: tx("Hier", "Yesterday"), last_7_days: tx("7 derniers jours", "Last 7 days"), this_month: tx("Ce mois-ci", "This month") }[d.period];
    const label = (c) => {
      const t = new Date(c.start);
      return d.step === "hour" ? t.toLocaleTimeString(loc(), { hour: "numeric" }) : t.toLocaleDateString(loc(), { weekday: "short", day: "numeric" });
    };
    const head = el.querySelector(".pn-h");
    head.textContent = "";
    const t = make("div");
    t.append(make("b", "", tx("Électricité", "Electricity")), make("small", "", title));
    head.append(make("span", "ic", "⚡"), t);
    const body = el.querySelector(".pn-l");
    body.textContent = "";
    const total = make("div", "en-t", `${num(d.total_kwh)} kWh `);
    if (d.cost != null) {
      let cost = `${num(d.cost, 2)} ${d.currency}`;
      try { cost = Number(d.cost).toLocaleString(loc(), { style: "currency", currency: d.currency }); } catch (e) {}
      total.append(make("small", "", cost));
    }
    const max = Math.max(...d.chart.map((c) => c.kwh), 0.001);
    const bars = make("div", "en-b");
    const value = make("div", "en-v", `${tx("Maximum", "Highest")} : ${num(max, 2)} kWh`);
    for (const c of d.chart) {
      const b = make("button");
      const bar = make("i");
      bar.style.height = `${(100 * c.kwh) / max}%`;
      b.append(bar);
      const words = `${label(c)} : ${num(c.kwh, 2)} kWh`;
      b.title = words;
      b.setAttribute("aria-label", words);
      const pick = () => {
        bars.querySelector(".on")?.classList.remove("on");
        b.classList.add("on");
        value.textContent = words;
      };
      b.onclick = b.onpointerenter = b.onfocus = pick;
      bars.append(b);
    }
    const axis = make("div", "en-x");
    axis.append(make("span", "", label(d.chart[0])));
    if (d.chart.length > 1) axis.append(make("span", "", label(d.chart[d.chart.length - 1])));
    body.append(total, bars, axis, value);
    for (const x of d.top_devices || []) {
      const row = make("div", "row");
      const v = make("span", "rv", `${num(x.kwh)} kWh`);
      row.append(make("span", "rn", x.name), v);
      body.append(row);
    }
  }

  // ---------- Famille ----------
  // Un visage vient d'être reconnu : messages en attente, puis bonjour du jour, ou « te revoilà » les fois suivantes.
  async seen(name) {
    this.waiting = name;
    if (this.meeting) return;
    this.meeting = true;
    try {
      for (let i = 0; i < 60; i++) {
        const c = this.card;
        if (!c.isConnected || c._visages?.who !== this.waiting) return;
        if (c._state === "idle" && !c._announcing && !c._annQueue?.length && (!c._run || c._waitingWake()) && !this.ringing?.length) return await this.meet(this.waiting);
        await wait(1000);
      }
    } catch (e) {
      this.card._visages?.log(`famille : ${e.message || e.code}`);
    } finally {
      this.meeting = false;
    }
  }

  async meet(name) {
    if (this.met?.name === name && Date.now() - this.met.at < 30000) return;
    this.met = { name, at: Date.now() };
    const res = await this.hass.connection.sendMessagePromise({
      type: "call_service",
      domain: DOMAIN,
      service: "person_seen",
      service_data: { name },
      return_response: true,
    });
    const { messages = [], greet, back, pupil } = res.response || {};
    const card = this.card;
    if (messages.length) {
      card._annQueue = card._annQueue || [];
      for (const m of messages)
        card._annQueue.push(
          m.from ? tx(`${name}, un message de ${m.from} : ${m.text}`, `${name}, a message from ${m.from}: ${m.text}`) : tx(`${name}, un message pour vous : ${m.text}`, `${name}, a message for you: ${m.text}`)
        );
      this.showMessages(name, messages);
      card._pumpAnnounce();
    }
    if (back && !pupil) {
      (card._annQueue ||= []).push(tx(`Te revoilà, ${name}.`, `Welcome back, ${name}.`));
      card._pumpAnnounce();
      return;
    }
    if (!greet && !back) return;
    for (let i = 0; i < 120 && (card._announcing || card._annQueue?.length || card._state !== "idle"); i++) await wait(1000);
    if (!card.isConnected || card._state !== "idle") return;
    card._conversationId = null; // une nouvelle personne ne continue pas la discussion d'avant
    if (back) {
      // L'IA a la consigne (llm.py, BACK) : elle demande si les devoirs sont faits, puis écoute la réponse.
      const text = tx(`Me revoilà, c'est ${name}.`, `I'm back, this is ${name}.`);
      this.back = { name, text };
      card._ask(text);
      return;
    }
    card._ask(tx(`Bonjour, c'est ${name}. Dis-moi bonjour et fais mon point du jour.`, `Hello, this is ${name}. Greet me and give me my briefing.`));
  }

  showMessages(name, messages) {
    this.card._panel(
      "message",
      null,
      (el) => {
        const head = el.querySelector(".pn-h");
        head.textContent = "";
        const t = make("div");
        t.append(make("b", "", tx(`Pour ${name}`, `For ${name}`)), make("small", "", `${messages.length} message${messages.length > 1 ? "s" : ""}`));
        head.append(make("span", "ic", "💌"), t);
        const list = el.querySelector(".pn-l");
        list.textContent = "";
        for (const m of messages) {
          const at = new Date(m.at).toLocaleString(loc(), { weekday: "short", hour: "2-digit", minute: "2-digit" });
          list.append(make("div", "msg-t", m.text), make("small", "", [m.from, at].filter(Boolean).join(" · ")));
        }
      },
      () => [],
      120
    );
  }

  // ---------- Diagnostic ----------
  button() {
    const c = this.card;
    const want = c._config.fullscreen && c._config.diagnostic_button !== false && this.hass?.user?.is_admin;
    if (!want) {
      this.btn?.remove();
      this.btn = null;
      return;
    }
    if (!this.btn) {
      this.btn = make("button", "diag-btn", "🩺");
      this.btn.setAttribute("aria-label", tx("Diagnostic", "Check-up"));
      this.btn.onclick = () => this.openDiag();
      c.shadowRoot.append(this.btn);
    }
    this.btn.style.setProperty("--n", c._visages ? 1 : 0); // à la suite du bouton 👤
  }

  // Roue crantée : ouvre la fiche de réglages de la carte, même si Kiosk Mode cache le menu.
  // Seulement sur une page pleine (page de la barre latérale ou vue panneau), et pour un administrateur.
  gear() {
    const c = this.card;
    const view = c._config.fullscreen && c._config.settings_button !== false && this.hass?.user?.is_admin && (this.sidebar() || this.view());
    if (!view) {
      this.set?.remove();
      this.set = null;
      return;
    }
    this.set?.style.setProperty("--n", (c._visages ? 1 : 0) + (this.btn ? 1 : 0)); // toujours le dernier bouton
    if (this.set) return;
    this.set = make("button", "set-btn");
    this.set.setAttribute("aria-label", tx("Réglages", "Settings"));
    const icon = make("ha-icon");
    icon.setAttribute("icon", "mdi:cog");
    this.set.append(icon);
    this.set.onclick = () => this.openSettings();
    c.shadowRoot.append(this.set);
    this.gear();
  }

  // La vue du tableau de bord qui contient la carte (null dans l'aperçu de l'éditeur).
  view() {
    let panel = false;
    for (let e = this.card; e; e = e.parentNode || e.host) {
      if (e.localName === "hui-panel-view") panel = true;
      if (e.localName === "hui-view") return panel ? e : null;
    }
    return null;
  }

  // Page ouverte depuis la barre latérale : elle se règle dans l'intégration.
  sidebar() {
    return this.card.parentNode?.localName === "orb-jarvis-panel";
  }

  openSettings() {
    if (this.sidebar()) {
      history.pushState(null, "", `/config/integrations/integration/${DOMAIN}`);
      window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
      return;
    }
    const view = this.view();
    const cards = view?.lovelace?.config?.views?.[view.index]?.cards || [];
    const n = cards.findIndex((k) => k.type === "custom:orb-jarvis-card");
    if (n < 0) return;
    view.dispatchEvent(new CustomEvent("ll-edit-card", { detail: { path: [view.index, n] }, bubbles: true, composed: true }));
  }

  openDiag() {
    if (this.panel) return;
    const c = this.card;
    const p = (this.panel = make("div", "diag"));
    const box = make("div");
    const list = make("div");
    list.style.cssText = "display:flex;flex-direction:column;gap:10px";
    const foot = make("div", "ft");
    const go = make("button", "go", tx("Lancer le diagnostic", "Start the check-up"));
    const copy = make("button", "", tx("Copier le rapport", "Copy the report"));
    const close = make("button", "", tx("Fermer", "Close"));
    copy.hidden = true;
    foot.append(go, copy, close);
    box.append(
      make("h2", "", tx("Diagnostic", "Check-up")),
      make("p", "", tx("Environ 30 secondes. Une question est posée à l'IA, et vous devrez parler un instant.", "About 30 seconds. One question is asked to the AI, and you will have to speak for a moment.")),
      list,
      foot
    );
    p.append(box);
    ["click", "pointerdown", "keydown"].forEach((t) => p.addEventListener(t, (e) => e.stopPropagation()));
    c.shadowRoot.append(p);
    // Pendant ce temps, ni veille ni réveil par le regard.
    c._stopAll();
    clearTimeout(c._wakeTimer);
    c._setState("idle");
    if (c._regard) c._regard.paused = true;
    this.closeDiag = () => {
      this.closeDiag = null;
      this.stopped = true;
      p.remove();
      this.panel = null;
      c._stopPlayback();
      if (c._regard) c._regard.paused = false;
      if (c.isConnected) c._scheduleWake(300);
    };
    close.onclick = () => this.closeDiag?.();
    go.onclick = async () => {
      go.disabled = true;
      copy.hidden = true;
      list.textContent = "";
      this.stopped = false;
      const report = [];
      const show = (name) => {
        const row = make("div", "ck");
        const icon = make("span", "", "⏳");
        const text = make("div");
        const more = make("small");
        text.append(make("b", "", name), more);
        row.append(icon, text);
        list.append(row);
        row.scrollIntoView?.({ block: "nearest" });
        const set = (m) => (more.textContent = m);
        set.done = (r, m) => {
          icon.textContent = { ok: "✅", warn: "⚠️", bad: "❌", off: "➖" }[r];
          set(m);
          report.push(`[${r}] ${name} : ${m}`);
        };
        return set;
      };
      await this.runDiag(show);
      if (!this.panel) return;
      go.disabled = false;
      go.textContent = tx("Recommencer", "Start again");
      copy.hidden = false;
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(report.join("\n"));
          copy.textContent = tx("Copié ✓", "Copied ✓");
        } catch (e) {
          copy.textContent = tx("Copie impossible", "Could not copy");
        }
      };
    };
  }

  async runDiag(show) {
    const h = this.hass;
    const c = this.card;
    const step = async (name, fn) => {
      if (this.stopped) return;
      const set = show(name);
      try {
        const [r, m] = await fn(set);
        set.done(r, m);
      } catch (e) {
        set.done("bad", e.message || e.code || String(e));
      }
    };
    const AGENT = tx("Paramètres → Assistants vocaux", "Settings → Voice assistants");

    await step(tx("Adresse", "Address"), async () =>
      window.isSecureContext
        ? ["ok", tx("Sécurisée : le micro est possible.", "Secure: the microphone can work.")]
        : ["bad", tx("Ouvrez Home Assistant en https ou avec son application : sans cela, le navigateur interdit le micro.", "Open Home Assistant with https or its app: without it the browser blocks the microphone.")]
    );

    await step("Micro", async (say) => {
      if (!navigator.mediaDevices?.getUserMedia) return ["bad", tx("Micro interdit à cette adresse.", "Microphone not allowed at this address.")];
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (e) {
        return ["bad", e.name === "NotAllowedError" ? tx("Refusé : autorisez le micro pour cette application ou ce site.", "Refused: allow the microphone for this app or site.") : `${tx("Introuvable ou déjà utilisé :", "Not found or already in use:")} ${e.message}`];
      }
      try {
        say(tx("Parlez maintenant…", "Speak now…"));
        const ctx = c._ensureAudioCtx();
        const node = ctx.createAnalyser();
        ctx.createMediaStreamSource(stream).connect(node);
        const buf = new Float32Array(node.fftSize);
        let peak = 0;
        for (let i = 0; i < 40 && !this.stopped; i++) {
          node.getFloatTimeDomainData(buf);
          for (const v of buf) peak = Math.max(peak, Math.abs(v));
          await wait(100);
        }
        if (peak < 0.003) return ["bad", tx("Il ne capte que du silence. Vérifiez l'autorisation, ou une autre application qui l'utilise.", "It only picks up silence. Check its permission, or another app using it.")];
        if (peak < 0.03) return ["warn", tx("Il entend, mais très faiblement. Rapprochez-vous.", "It hears, but very faintly. Come closer.")];
        return ["ok", tx("Il vous entend bien.", "It hears you well.")];
      } finally {
        stream.getTracks().forEach((t) => t.stop());
      }
    });

    let pipe = null;
    await step(tx("Assistant vocal", "Voice assistant"), async () => {
      pipe = await h.callWS({ type: "assist_pipeline/pipeline/get", ...(c._config.pipeline_id ? { pipeline_id: c._config.pipeline_id } : {}) });
      const miss = [
        !pipe.stt_engine && tx("reconnaissance vocale", "speech-to-text"),
        !pipe.tts_engine && tx("voix", "text-to-speech"),
      ].filter(Boolean);
      return miss.length ? ["bad", `${pipe.name} — ${tx("il manque :", "missing:")} ${miss.join(", ")}. ${AGENT}.`] : ["ok", `${pipe.name} (${pipe.language})`];
    });

    await step(tx("Mot de réveil", "Wake word"), async () => {
      if (!c._config.wake_word) return ["off", tx("Désactivé dans les réglages de l'orbe.", "Turned off in the orb's settings.")];
      const id = pipe?.wake_word_entity;
      if (!id) return ["bad", `${tx("Aucun moteur choisi (openWakeWord).", "No engine chosen (openWakeWord).")} ${AGENT}.`];
      if (["unavailable", undefined].includes(h.states[id]?.state)) return ["bad", tx("Le moteur ne répond pas : redémarrez openWakeWord.", "The engine is not answering: restart openWakeWord.")];
      return ["ok", c._wakePhrase || pipe.wake_word_id || id];
    });

    await step(tx("Appareils autorisés", "Exposed devices"), async () => {
      const r = await h.callWS({ type: "homeassistant/expose_entity/list" });
      const n = Object.values(r.exposed_entities || {}).filter((x) => x.conversation).length;
      return n ? ["ok", `${n} ${tx("appareils et capteurs", "devices and sensors")}`] : ["bad", `${tx("Aucun : il ne pourra rien commander.", "None: it cannot control anything.")} ${AGENT} → ${tx("Exposer", "Expose")}.`];
    });

    await step("IA", async (say) => {
      say(tx("Je lui demande le point du jour…", "Asking for the briefing…"));
      const r = await this.askAgent(tx("Donne-moi le briefing du jour en une phrase.", "Give me today's briefing in one sentence."));
      const sec = tx(`en ${r.sec.toFixed(1)} s`, `in ${r.sec.toFixed(1)} s`);
      if (r.error) return ["bad", r.error];
      if (/^(homeassistant|conversation\.home_assistant)$/.test(pipe?.conversation_engine || ""))
        return ["warn", `${tx("Pas d'IA : seules des phrases simples seront comprises.", "No AI: only simple sentences will be understood.")} ${AGENT}.`];
      if (!r.tools) return ["warn", tx(`Elle répond ${sec}, mais sans utiliser les outils. Dans ses réglages, activez « Contrôler Home Assistant : Assist ».`, `It answers ${sec}, but without using the tools. In its settings, turn on “Control Home Assistant: Assist”.`)];
      return [r.sec > 12 ? "warn" : "ok", tx(`Elle répond ${sec} et peut agir.`, `It answers ${sec} and can act.`)];
    });

    await step(tx("Voix", "Voice"), async (say) => {
      if (!pipe?.tts_engine) return ["bad", tx("Aucune voix choisie.", "No voice chosen.")];
      const res = await h.callApi("POST", "tts_get_url", {
        engine_id: pipe.tts_engine,
        message: tx("Voilà ma voix.", "This is my voice."),
        language: pipe.tts_language || pipe.language,
        ...(pipe.tts_voice ? { options: { voice: pipe.tts_voice } } : {}),
      });
      say(tx("Vous devez m'entendre…", "You should hear me…"));
      const ok = await Promise.race([c._play(res.path || res.url), wait(15000).then(() => false)]);
      if (!ok) return ["bad", tx("Le son est bloqué ou n'a pas pu être créé.", "The sound is blocked or could not be created.")];
      return ["ok", c._config.speaker_entity ? tx("Envoyée sur votre enceinte. Rien entendu ? Vérifiez l'enceinte.", "Sent to your speaker. Heard nothing? Check the speaker.") : tx("Lue par cet appareil. Rien entendu ? Montez le volume.", "Played by this device. Heard nothing? Turn up the volume.")];
    });

    await step(tx("Regard et visages", "Look and faces"), async () => {
      if (!(c._config.look_to_wake > 0)) return ["off", tx("Désactivé dans les réglages de l'orbe.", "Turned off in the orb's settings.")];
      if (!c._regard?.stream) return ["bad", tx("La caméra ne démarre pas : vérifiez son autorisation.", "The camera does not start: check its permission.")];
      const n = Object.keys(c._visages?.people || {}).length;
      return ["ok", `${tx("Caméra prête", "Camera ready")}, ${n} ${tx("visage(s) appris", "face(s) taught")}`];
    });

    await step("Version", async () => ["ok", `Orb ${MORE_VERSION} · Home Assistant ${h.config?.version || "?"}`]);
  }

  // Une question à l'IA, sans voix et sans toucher à la discussion en cours.
  askAgent(text) {
    const start = performance.now();
    return new Promise((resolve) => {
      let tools = false;
      let unsub = null;
      const end = (error) => {
        clearTimeout(timer);
        resolve({ error, tools, sec: (performance.now() - start) / 1000 });
        Promise.resolve(unsub?.()).catch(() => {});
      };
      const timer = setTimeout(() => end(tx("Pas de réponse après 40 secondes.", "No answer after 40 seconds.")), 40000);
      this.hass.connection
        .subscribeMessage(
          (ev) => {
            if (ev.data?.chat_log_delta?.tool_calls?.length) tools = true;
            if (ev.type === "error") end(ev.data?.message || ev.data?.code);
            if (ev.type === "run-end") end();
          },
          {
            type: "assist_pipeline/run",
            start_stage: "intent",
            end_stage: "intent",
            input: { text },
            ...(this.card._config.pipeline_id ? { pipeline: this.card._config.pipeline_id } : {}),
          },
          { resubscribe: false }
        )
        .then((u) => (unsub = u))
        .catch((e) => end(e.message || e.code));
    });
  }
}

// ---------- Écoute ----------
// La carte décide elle-même de la fin de la phrase, dans tous les cas (mot d'activation, regard,
// toucher, question de JARVIS) : le détecteur de Home Assistant attend 15 s quand personne ne parle.
const BLOCK = 1024 / 16000; // 64 ms de son
const WAIT = 5; // secondes sans parole avant de refermer
const WAIT_WAKE = 6; // un peu plus après « Hey Jarvis »
const LONGEST = 15; // au-delà, c'est une conversation autour
const GAIN = 20; // volume de la voix remonté côté Home Assistant (0 à 31)

const lowest = (list, n) => Math.min(...list.slice(-n));

// Suit un bloc de son. Renvoie "vide" (personne n'a parlé), "long", "fin" (phrase finie) ou null.
function hear(run, rms, silence, floor) {
  const seen = (run.levels ||= []);
  seen.push(rms);
  if (seen.length > 96) seen.shift();
  if (!run.woke) {
    // Veille : le bruit de fond est le niveau le plus bas des 6 dernières secondes.
    run.floor = lowest(seen, 96) * 1.3;
    return null;
  }
  const ep = (run.ep ||= { t: 0, n: 0, speech: 0, silence: 0, peak: 0, started: false });
  ep.t += BLOCK;
  ep.n++;
  // Fin du mot d'activation et petit bip : ce n'est pas la demande.
  if (ep.t < (run.direct ? 0.35 : 0.9)) return null;
  let noise = run.floor ?? floor ?? 0;
  // Le micro amplifie le bruit quand la voix s'arrête : on suit ce bruit sur la dernière seconde et demie.
  if (ep.n >= 24) noise = Math.max(noise, lowest(seen, 24) * 1.3);
  let limit = Math.max(0.006, noise * 2.2);
  if (ep.started) limit = Math.max(Math.min(limit, ep.peak * 0.5), ep.peak * 0.15, 0.006);
  ep.limit = limit;
  if (rms > limit) {
    ep.speech += BLOCK;
    ep.silence = 0;
    ep.peak = Math.max(ep.peak, rms);
    if (ep.speech >= 0.18) ep.started = true;
  } else {
    ep.silence += BLOCK;
    if (!ep.started) ep.speech = ep.peak = 0;
  }
  if (!ep.started) return ep.t >= (run.direct ? WAIT : WAIT_WAKE) ? "vide" : null;
  if (ep.silence >= silence) return "fin";
  return ep.t >= LONGEST ? "long" : null;
}

customElements.whenDefined("orb-jarvis-card").then((Card) => {
  Card = Card || customElements.get("orb-jarvis-card");
  const P = Card.prototype;
  const more = (card) => {
    if (!card._wrap || !card._config) return null;
    card._more ||= new More(card);
    if (card.isConnected) card._more.start();
    return card._more;
  };
  const after = (name, fn) => {
    const old = P[name];
    P[name] = function (...args) {
      const r = old.apply(this, args);
      fn.call(this, ...args);
      return r;
    };
  };
  after("setConfig", function () {
    more(this)?.config();
  });
  // Carte affichée avant le chargement de ce fichier : on s'y accroche à la première image dessinée.
  after("_tick", function () {
    if (!this._more) more(this);
  });
  after("connectedCallback", function () {
    this._more?.start();
  });
  after("disconnectedCallback", function () {
    this._more?.stop();
  });
  after("_toolEvent", function (run, delta) {
    if (delta) more(this)?.onTool(run, delta);
  });
  after("_showSensors", function (run) {
    if (this._config.show_widgets) more(this)?.show(run);
  });
  // Écoute : voir hear().
  const startRun = P._startRun;
  P._startRun = function (o) {
    if (!["wake_word", "stt"].includes(o.start_stage)) return startRun.call(this, o);
    const done = startRun.call(this, { ...o, input: { ...o.input, no_vad: true, auto_gain_dbfs: GAIN } });
    const run = this._run;
    if (run && o.start_stage === "stt") run.direct = run.wake = run.woke = true;
    return done;
  };
  P._endpoint = function (run, rms) {
    if (run.audioEnded) return;
    const end = hear(run, rms, this._config.silence_seconds, this._floor);
    if (run.floor != null) this._floor = run.floor;
    if (!end) return;
    // Pour régler l'écoute à distance : des chiffres, jamais de son ni de mots.
    const n = (v) => (v || 0).toFixed(3);
    this._regard?.log(`écoute ${MORE_VERSION} : ${end} en ${run.ep.t.toFixed(1)} s, voix ${run.ep.speech.toFixed(1)} s, pic ${n(run.ep.peak)}, seuil ${n(run.ep.limit)}, bruit ${n(this._floor)}, micro ${this._micMode || 0}`);
    if (end === "fin") {
      this._endAudioStream();
      this._setState("thinking");
      return;
    }
    run.audioEnded = true;
    this._stopAll();
    this._setState("idle", end === "vide" ? tx("Je n'ai rien entendu", "I heard nothing") : tx("Trop de bruit, redites-moi", "Too noisy, please repeat"));
    this._scheduleWake(1200);
  };
  // Aucun mot reconnu : retour en veille tout de suite, sans message d'erreur.
  const onEvent = P._onEvent;
  P._onEvent = function (run, ev) {
    const nothing = ev.type === "error" && ["stt-stream-failed", "stt-no-text-recognized"].includes(ev.data?.code);
    if (!nothing || this._run !== run || !(this._mic?.peak >= 0.003)) return onEvent.call(this, run, ev);
    this._stopAll();
    this._setState("idle", tx("Je n'ai pas compris, redites-moi", "I did not catch that, please repeat"));
    this._scheduleWake(400);
  };
  // Un lecteur piloté : la carte musique remplace la petite vignette.
  const devices = P._showDevices;
  P._showDevices = function (run, ids) {
    const player = ids.find((id) => id?.startsWith("media_player.") && this._hass?.states[id]);
    if (player && this._config.show_widgets) {
      run.player = player;
      run.music = true;
    }
    return devices.call(this, run, ids.filter((id) => !id?.startsWith("media_player.")));
  };
  const hass = Object.getOwnPropertyDescriptor(P, "hass");
  Object.defineProperty(P, "hass", {
    ...hass,
    set(h) {
      hass.set.call(this, h);
      more(this)?.onHass();
    },
  });
  console.info(`orb-more ${MORE_VERSION}`);
});
