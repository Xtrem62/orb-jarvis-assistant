// Complément de orb-jarvis-card : regarder la tablette quelques secondes réveille JARVIS.
// Option de la carte : look_to_wake: 3 (secondes ; absent = désactivé, la caméra reste éteinte).
// look_devices: ["A39"] limite la fonction à certains appareils (bout du « user agent »).
// Les images sont analysées dans l'appareil : elles ne sont ni enregistrées ni envoyées.
const REGARD_VERSION = "1.5.0";
const LIB = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
const MODEL =
  "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite";
const PERIOD = 300; // ms entre deux analyses
const GRACE = 1200; // un clignement ou une image ratée ne remet pas le compteur à zéro
const AWAY = 1200; // détourner le regard aussi longtemps réarme tout de suite
// Si on continue à regarder, réarmement après ce temps de repos, de plus en plus long :
// quelqu'un assis devant l'écran ne doit pas le réveiller sans arrêt.
const REST = [2000, 6000, 15000, 30000];

// Textes : français si Home Assistant est en français, anglais sinon.
const tx = (fr, en) =>
  String(window.orbJarvisLang || document.documentElement.lang || navigator.language || "en").startsWith("fr") ? fr : en;

// Visage assez proche et tourné vers l'écran : le nez reste au milieu des yeux.
function facing(det, width, height, min = 0.07) {
  const k = det.keypoints || [];
  if (k.length < 4 || !det.boundingBox || det.boundingBox.width / width < min) return false;
  const [a, b, nose, mouth] = k.map((p) => ({ x: p.x * width, y: p.y * height }));
  const eyes = Math.hypot(a.x - b.x, a.y - b.y);
  if (eyes < det.boundingBox.width * 0.25) return false; // profil : les yeux se rapprochent
  const midX = (a.x + b.x) / 2;
  const midY = (a.y + b.y) / 2;
  if (Math.abs(nose.x - midX) / eyes > 0.35) return false; // tête tournée de côté
  const drop = (nose.y - midY) / Math.max(1, mouth.y - midY);
  return drop > 0.1 && drop < 0.95; // tête très baissée ou très levée
}

// Personne trop loin : on analyse le milieu de l'image, agrandi, et on remet le résultat à l'échelle.
const ZOOMS = [null, { x: 0.2, y: 0.1, size: 0.6 }, { x: 0.3, y: 0.18, size: 0.4 }];
function unzoom(det, zoom, width, height) {
  const b = det.boundingBox;
  const z = zoom.size;
  return {
    ...det,
    boundingBox: { ...b, originX: b.originX + zoom.x * width, originY: b.originY + zoom.y * height },
    keypoints: (det.keypoints || []).map((p) => ({ ...p, x: zoom.x + p.x * z, y: zoom.y + p.y * z })),
  };
}

// Compteur de regard, séparé de la caméra pour pouvoir le tester.
class LookTimer {
  constructor(seconds) {
    this.need = seconds * 1000;
    this.since = null;
    this.last = null;
    this.locked = false;
    this.wakes = 0; // réveils de suite sans avoir détourné le regard
    this.freeSince = null;
  }
  // JARVIS est au repos : au bout d'un moment, le regard compte à nouveau.
  rest(now) {
    this.freeSince ??= now;
    if (this.locked && now - this.freeSince >= REST[Math.min(Math.max(this.wakes, 1), REST.length) - 1]) this.locked = false;
  }
  reset() {
    this.since = null;
  }
  // Renvoie l'avancement de 0 à 1 ; 1 = réveil.
  update(looking, now) {
    if (looking) {
      this.last = now;
      if (this.locked) return 0;
      if (this.since == null) this.since = now;
      if (now - this.since < this.need) return (now - this.since) / this.need;
      this.since = null;
      this.locked = true;
      this.wakes++;
      return 1;
    }
    const gone = this.last == null ? Infinity : now - this.last;
    if (gone > GRACE) this.since = null;
    if (gone > AWAY) {
      this.locked = false;
      this.wakes = 0;
    }
    return this.since == null ? 0 : Math.min(0.99, (this.last - this.since) / this.need);
  }
}

let detectorPromise = null;
function loadDetector(c) {
  detectorPromise ||= (async () => {
    const lib = c.look_lib || LIB;
    const { FaceDetector, FilesetResolver } = await import(`${lib}/vision_bundle.mjs`);
    const files = await FilesetResolver.forVisionTasks(`${lib}/wasm`);
    return FaceDetector.createFromOptions(files, {
      baseOptions: { modelAssetPath: c.look_model || MODEL, delegate: "CPU" },
      runningMode: "VIDEO",
      minDetectionConfidence: 0.4,
    });
  })().catch((e) => {
    detectorPromise = null; // réseau coupé : on pourra réessayer
    throw e;
  });
  return detectorPromise;
}

class Regard {
  constructor(card) {
    this.card = card;
    card._regard = this; // utilisé par orb-faces
    this.paused = false;
    this.zoom = 0; // cran d'agrandissement en cours
    this.timer = new LookTimer(3);
    this.retryAt = 0;
  }

  // Appelé régulièrement : allume ou éteint la caméra selon l'état de la page.
  async sync() {
    const c = this.card._config || {};
    const s = Number(c.look_to_wake);
    const devs = c.look_devices;
    const want =
      s > 0 &&
      this.card.isConnected &&
      !document.hidden &&
      (!window.orbJarvisEditing || this.card._state === "settings") && // page de réglages ouverte
      (!devs?.length || devs.some((d) => navigator.userAgent.includes(d)));
    if (!want) return this.stop();
    this.timer.need = s * 1000;
    if (this.stream || this.starting || Date.now() < this.retryAt) return;
    this.starting = true;
    let step = "chargement";
    try {
      this.note(tx("👁 Caméra : chargement…", "👁 Camera: loading…"));
      this.log("démarrage");
      if (!navigator.mediaDevices?.getUserMedia) throw new Error(tx("caméra non accessible sur cette page", "camera not available on this page"));
      this.detector = await loadDetector(c);
      step = "autorisation";
      this.note(tx("👁 Caméra : autorisation…", "👁 Camera: permission…"));
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 8 } },
      });
      if (!this.card.isConnected || document.hidden) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      stream.getVideoTracks()[0].addEventListener("ended", () => this.stop());
      this.video = document.createElement("video");
      this.video.muted = true;
      this.video.playsInline = true;
      this.video.srcObject = stream;
      await this.video.play();
      this.stats = { images: 0, visages: 0, face: 0, loin: 0, ms: 0 };
      this.loop = setInterval(() => this.look(), PERIOD);
      this.note(tx("👁 Caméra prête : regardez-moi", "👁 Camera ready: look at me"));
      this.log(`caméra prête ${this.video.videoWidth}x${this.video.videoHeight}`);
      clearTimeout(this.report);
      this.report = setTimeout(() => {
        const t = this.stats;
        const c2 = this.card;
        this.log(
          `bilan 30 s : ${t.images} images, ${t.visages} avec visage, ${t.face} de face, ${t.loin} de loin, ${Math.round(t.ms / (t.images || 1))} ms/image, ` +
            `état ${c2._state}, veille ${!!c2._wakeArmed}`
        );
      }, 30000);
    } catch (e) {
      this.stop();
      this.retryAt = Date.now() + (e.name === "NotAllowedError" ? 120000 : 60000);
      this.log(`échec (${step}) ${e.name} : ${e.message}`);
      this.note(e.name === "NotAllowedError" ? tx("👁 Accès à la caméra refusé", "👁 Camera access denied") : `👁 ${tx("Regard indisponible :", "Look-to-wake unavailable:")} ${e.message || e.name}`);
    } finally {
      this.starting = false;
    }
  }

  // Diagnostic dans le journal de Home Assistant : des chiffres, jamais d'image.
  log(text) {
    console.info("JARVIS regard :", text);
    const message = `JARVIS regard ${REGARD_VERSION} : ${text} [${navigator.userAgent.slice(-60)}]`;
    if (text === this.lastLog) return;
    this.lastLog = text;
    Promise.resolve(this.card._hass?.callService("system_log", "write", { message, level: "warning", logger: "jarvis.regard" })).catch(() => {});
  }

  stop() {
    clearInterval(this.loop);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = this.video = this.loop = null;
    this.timer.reset();
    this.bar(0);
  }

  look() {
    const v = this.video;
    const card = this.card;
    if (!v || v.readyState < 2 || !v.videoWidth) return;
    let looking = false;
    try {
      const t0 = performance.now();
      const W = v.videoWidth;
      const H = v.videoHeight;
      const zoom = ZOOMS[this.zoom];
      let found = this.detector.detectForVideo(zoom ? this.crop(v, zoom, W, H) : v, t0).detections;
      if (zoom) found = found.map((d) => unzoom(d, zoom, W, H));
      const faces = found.filter((d) => facing(d, W, H, zoom ? 0.04 : 0.07));
      looking = faces.length > 0;
      // Le visage le plus proche, pour orb-faces.
      faces.sort((a, b) => b.boundingBox.width - a.boundingBox.width);
      card.dispatchEvent(new CustomEvent("regard", { detail: { video: v, face: faces[0] || null, count: found.length } }));
      this.stats.images++;
      this.stats.ms += performance.now() - t0;
      if (found.length) this.stats.visages++;
      if (looking) this.stats.face++;
      if (looking && zoom) this.stats.loin++;
      else if (!looking) this.zoom = (this.zoom + 1) % ZOOMS.length; // rien vu : l'image suivante est analysée autrement
    } catch (e) {
      this.log(`échec (analyse) ${e.name} : ${e.message}`);
      this.retryAt = Date.now() + 60000;
      return this.stop();
    }
    // JARVIS doit être au repos (rien en cours, ou seulement l'attente de « Hey Jarvis »).
    const free = !this.paused && card._state === "idle" && card._wakeArmed && card._starting == null && (!card._run || card._waitingWake());
    if (!free) {
      // Pendant un échange, continuer à regarder ne doit pas relancer une écoute à la fin.
      if (looking) this.timer.locked = true;
      // Il a vraiment parlé avec JARVIS : le prochain regard doit marcher vite.
      if (card._state === "speaking") this.timer.wakes = 0;
      this.timer.freeSince = null;
      this.timer.reset();
      this.timer.update(looking, Date.now());
      return this.bar(0);
    }
    this.timer.rest(Date.now());
    const p = this.timer.update(looking, Date.now());
    this.bar(p);
    if (p >= 1) this.wake();
  }

  crop(v, zoom, W, H) {
    const c = (this.canvas ||= document.createElement("canvas"));
    c.width = Math.round(W * zoom.size);
    c.height = Math.round(H * zoom.size);
    c.getContext("2d").drawImage(v, W * zoom.x, H * zoom.y, c.width, c.height, 0, 0, c.width, c.height);
    return c;
  }

  async wake() {
    const card = this.card;
    const floor = card._run?.floor;
    this.bar(0);
    card._chime();
    // no_vad : la carte décide de la fin de la phrase, comme après le mot d'activation.
    const start = card._startRun;
    card._startRun = function (o) {
      return start.call(this, { ...o, input: { ...o.input, no_vad: true } });
    };
    try {
      await card._listen();
    } finally {
      delete card._startRun;
    }
    this.log(`réveil par le regard (${this.timer.wakes} de suite)`);
    // Même fin de phrase qu'après « Hey Jarvis » : retour en veille si personne ne parle.
    const run = card._run;
    if (run && card._state === "listening") {
      run.floor = floor;
      run.wake = run.woke = true;
    }
  }

  el(cls, css) {
    let e = this.card.shadowRoot.querySelector(`.${cls}`);
    if (!e) {
      e = document.createElement("div");
      e.className = cls;
      // Petite carte : dans la carte ; plein écran : par rapport à l'écran.
      const full = this.card.hasAttribute("fullscreen");
      if (!full && getComputedStyle(this.card).position === "static") this.card.style.position = "relative";
      e.style.cssText = css + (full ? ";position:fixed" : ";position:absolute");
      this.card.shadowRoot.appendChild(e);
    }
    return e;
  }

  // Petite barre en bas de l'écran pendant que JARVIS se sent regardé.
  bar(p) {
    if (!p && !this.card.shadowRoot?.querySelector(".regard-bar")) return;
    const e = this.el(
      "regard-bar",
      "left:50%;bottom:10px;width:160px;height:4px;margin-left:-80px;border-radius:2px;z-index:9;" +
        "pointer-events:none;background:#4fd8ff;box-shadow:0 0 10px #4fd8ff;transform-origin:center;transition:transform .3s linear,opacity .3s"
    );
    e.style.opacity = p > 0.1 ? "1" : "0";
    e.style.transform = `scaleX(${p > 0.1 ? p : 0})`;
  }

  note(text) {
    const e = this.el(
      "regard-note",
      "left:0;right:0;top:14px;text-align:center;font-size:14px;color:#ffc46b;z-index:9;pointer-events:none"
    );
    e.textContent = text;
    clearTimeout(this.noteTimer);
    this.noteTimer = setTimeout(() => (e.textContent = ""), 15000);
  }
}

window.OrbJarvisLook = Regard; // utilisé par orb-editor

customElements.whenDefined("orb-jarvis-card").then((Card) => {
  Card = Card || customElements.get("orb-jarvis-card");
  const all = new Map();
  window.orbJarvisLooks = all;
  const add = (card) => {
    if (!all.has(card)) all.set(card, new Regard(card));
    all.get(card).sync();
  };
  const setConfig = Card.prototype.setConfig;
  Card.prototype.setConfig = function (c) {
    setConfig.call(this, c);
    if (c.look_to_wake || all.has(this)) add(this);
  };
  // Une carte créée juste avant ce fichier n'est repérée ni par setConfig ni par scan :
  // Home Assistant lui envoie « hass » à chaque changement d'état, on la rattrape là.
  const hass = Object.getOwnPropertyDescriptor(Card.prototype, "hass");
  Object.defineProperty(Card.prototype, "hass", {
    ...hass,
    set(h) {
      hass.set.call(this, h);
      if (this._config?.look_to_wake && this.isConnected && !all.has(this)) add(this);
    },
  });
  // Cartes déjà créées avant le chargement de ce fichier.
  const scan = (root) =>
    root.querySelectorAll("*").forEach((e) => {
      if (e instanceof Card && e._config?.look_to_wake) add(e);
      if (e.shadowRoot) scan(e.shadowRoot);
    });
  scan(document);
  setInterval(() => {
    all.forEach((r, card) => {
      r.sync();
      if (!card.isConnected) all.delete(card);
    });
  }, 1000);
  document.addEventListener("visibilitychange", () => all.forEach((r) => r.sync()));
  console.info(`orb-look ${REGARD_VERSION}`);
});
