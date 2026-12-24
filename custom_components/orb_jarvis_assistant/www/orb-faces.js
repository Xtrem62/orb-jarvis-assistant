// Complément de orb-look : reconnaît la personne qui regarde la tablette.
// Bouton 👤 en haut à droite : apprendre un visage (caméra ou photo), voir la liste, effacer.
// Tout est calculé dans l'appareil. Seule une empreinte (une suite de nombres) est gardée,
// dans Home Assistant : ni photo, ni envoi sur Internet. Elle est commune à tous les appareils
// si le compte est administrateur, sinon propre au compte.
// Le prénom reconnu est écrit dans l'entité PERSON pendant l'échange, puis effacé.
// À ne pas utiliser pour la sécurité : une photo peut tromper la caméra.
const VISAGES_VERSION = "1.1.1";
const FACE_LIB = "https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15";
const STORE = "jarvis_visages";
const PERSON = "text.orb_jarvis_assistant_person"; // option person_entity
const MAX_DIST = 0.5; // au-delà : inconnu
const MARGIN = 0.07; // écart minimal avec la deuxième personne la plus proche (frères et sœurs)
const SAMPLES = 9;

// Textes : français si Home Assistant est en français, anglais sinon.
const tx = (fr, en) =>
  String(window.orbJarvisLang || document.documentElement.lang || navigator.language || "en").startsWith("fr") ? fr : en;

let libPromise = null;
function loadLib(c) {
  libPromise ||= (async () => {
    const base = c.face_lib || FACE_LIB;
    const f = await import(`${base}/dist/face-api.esm.js`);
    await f.tf.ready();
    await Promise.all(
      [f.nets.tinyFaceDetector, f.nets.faceLandmark68TinyNet, f.nets.faceRecognitionNet].map((n) => n.loadFromUri(`${base}/model`))
    );
    return f;
  })().catch((e) => {
    libPromise = null;
    throw e;
  });
  return libPromise;
}

// Personne la plus proche, ou null si le doute est trop grand.
function match(desc, people) {
  const rank = Object.entries(people)
    .map(([name, list]) => {
      const d = list.map((x) => Math.hypot(...x.map((v, i) => v - desc[i]))).sort((a, b) => a - b);
      const n = Math.min(3, d.length);
      return { name, d: d.slice(0, n).reduce((a, b) => a + b, 0) / n };
    })
    .sort((a, b) => a.d - b.d);
  if (!rank.length || rank[0].d > MAX_DIST) return null;
  if (rank[1] && rank[1].d - rank[0].d < MARGIN) return null;
  return rank[0].name;
}

const cleanName = (s) => s.replace(/[^\p{L}\p{N} '-]/gu, "").trim().slice(0, 30);

class Visages {
  constructor(card) {
    this.card = card;
    this.people = null;
    this.who = null;
    this.votes = [];
    this.sent = "";
    this.next = 0;
    card.addEventListener("regard", (e) => this.onFrame(e.detail));
    this.button();
    this.load().then(() => {
      // Visages appris avant la liste commune : on les partage si le compte le permet.
      if (Object.keys(this.mine || {}).length) this.store(this.people).catch(() => {});
      this.warm();
    });
  }

  ws(msg) {
    return this.card._hass.connection.sendMessagePromise(msg);
  }

  async load() {
    try {
      const [all, mine] = await Promise.all(
        ["system", "user"].map((k) => this.ws({ type: `frontend/get_${k}_data`, key: STORE }).then((r) => r?.value || {}))
      );
      this.shared = all;
      this.mine = mine;
      this.people = { ...all, ...mine };
    } catch (e) {
      this.log(`lecture impossible : ${e.message || e.code}`);
    }
    return this.people;
  }

  // Liste commune à la maison (réservée aux administrateurs), sinon liste du compte.
  async store(people) {
    try {
      await this.ws({ type: "frontend/set_system_data", key: STORE, value: people });
      if (Object.keys(this.mine || {}).length) await this.ws({ type: "frontend/set_user_data", key: STORE, value: {} });
    } catch (e) {
      if (e.code !== "unauthorized") throw e;
      if (Object.keys(this.shared).some((n) => !people[n])) throw new Error(tx("seul un compte administrateur peut effacer cette personne", "only an administrator account can delete this person"));
      const own = Object.fromEntries(Object.entries(people).filter(([n, l]) => l !== this.shared[n]));
      await this.ws({ type: "frontend/set_user_data", key: STORE, value: own });
    }
    await this.load();
  }

  // Le premier calcul est long : on le fait avant que quelqu'un ne se présente.
  async warm() {
    if (!this.people || !Object.keys(this.people).length) return;
    try {
      const f = await loadLib(this.card._config);
      const c = document.createElement("canvas");
      c.width = c.height = 160;
      c.getContext("2d").fillRect(0, 0, 160, 160);
      const t = performance.now();
      await f.detectSingleFace(c, new f.TinyFaceDetectorOptions({ inputSize: 160 }));
      await f.nets.faceLandmark68TinyNet.detectLandmarks(c);
      await f.nets.faceRecognitionNet.computeFaceDescriptor(c);
      this.log(`prêt, ${Object.keys(this.people).length} personne(s), préparation ${Math.round(performance.now() - t)} ms`);
    } catch (e) {
      this.log(`échec du chargement : ${e.message}`);
    }
  }

  log(text) {
    this.card._regard?.log(`visages ${VISAGES_VERSION} : ${text}`);
  }

  async describe(source, box, size = 224) {
    const f = await loadLib(this.card._config);
    const c = document.createElement("canvas");
    const m = Math.max(box.width, box.height);
    const side = m * 2;
    c.width = c.height = size;
    c.getContext("2d").drawImage(
      source,
      box.originX + box.width / 2 - m,
      box.originY + box.height / 2 - m,
      side,
      side,
      0,
      0,
      size,
      size
    );
    const r = await f
      .detectSingleFace(c, new f.TinyFaceDetectorOptions({ inputSize: 160, scoreThreshold: 0.3 }))
      .withFaceLandmarks(true)
      .withFaceDescriptor();
    return r ? Array.from(r.descriptor, (v) => Math.round(v * 1e4) / 1e4) : null;
  }

  async onFrame({ video, face, count }) {
    const now = Date.now();
    if (!face) {
      if (now - (this.seen || 0) > 3000) {
        this.who = null;
        this.votes = [];
        this.next = 0;
      }
      return;
    }
    this.seen = now;
    this.showVideo();
    if (this.busy) return;
    if (this.enroll) {
      if (count === 1) await this.sample(video, face.boundingBox);
      return;
    }
    if (this.panel || !this.people || !Object.keys(this.people).length || now < this.next) return;
    this.busy = true;
    try {
      const t = performance.now();
      const d = await this.describe(video, face.boundingBox);
      if (!d) return;
      this.votes = [...this.votes, match(d, this.people)].slice(-3);
      const last = this.votes[this.votes.length - 1];
      if (last && this.votes.filter((v) => v === last).length >= 2) {
        this.next = Date.now() + 8000; // puis simple vérification de temps en temps
        if (this.who !== last) {
          this.who = last;
          this.log(`personne reconnue en ${Math.round(performance.now() - t)} ms`);
          this.card._more?.seen(last);
          if (this.greeted !== last || now - this.greetedAt > 60000) {
            this.card._regard?.note(`👋 ${tx("Bonjour", "Hello")} ${last}`);
            this.greeted = last;
            this.greetedAt = now;
          }
          if (["listening", "thinking"].includes(this.card._state)) this.tell(last);
        }
      } else if (this.votes.length === 3 && this.votes.every((v) => !v)) {
        this.who = null;
        this.next = Date.now() + 3000;
      }
    } catch (e) {
      this.next = Date.now() + 30000;
      this.log(`échec du calcul : ${e.message}`);
    } finally {
      this.busy = false;
    }
  }

  // Dit à l'assistant qui parle, seulement le temps de l'échange.
  tell(name) {
    const id = this.card._config.person_entity || PERSON;
    if (name === this.sent || !this.card._hass?.states[id]) return;
    this.sent = name;
    Promise.resolve(this.card._hass.callService(id.split(".")[0], "set_value", { value: name }, { entity_id: id })).catch(() => {});
  }

  onState(state) {
    if (state === "listening") this.tell(this.who || "");
    else if (state === "idle" || state === "error") this.tell("");
  }

  // ---------- Page « Apprendre un visage » ----------
  button() {
    const b = document.createElement("button");
    b.textContent = "👤";
    b.className = "visages-btn";
    b.setAttribute("aria-label", tx("Apprendre un visage", "Teach a face"));
    b.style.cssText =
      `position:${this.card.hasAttribute("fullscreen") ? "fixed" : "absolute"};` +
      "top:calc(12px + var(--bar,0px));right:12px;width:44px;height:44px;border-radius:50%;border:0;background:#ffffff14;font-size:20px;opacity:.6;z-index:10;cursor:pointer";
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      this.open();
    });
    this.card.shadowRoot.appendChild(b);
    this.btn = b;
  }

  async open() {
    if (this.panel) return;
    const p = document.createElement("div");
    this.panel = p;
    p.className = "visages";
    p.innerHTML = `<style>
      .visages{position:fixed;inset:0;z-index:20;background:#0b0f18f5;color:#e8eef5;overflow:auto;display:flex;flex-direction:column;align-items:center;gap:14px;padding:20px;box-sizing:border-box;font-size:16px}
      .visages h2{margin:0;font-weight:500}
      .visages video{width:min(320px,70vw);aspect-ratio:4/3;object-fit:cover;border-radius:16px;background:#000;transform:scaleX(-1)}
      .visages .row{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;align-items:center}
      .visages input[type=text]{font-size:16px;padding:12px;border-radius:12px;border:1px solid #4fd8ff66;background:#1b2230;color:inherit;width:180px}
      .visages button,.visages label{font-size:16px;padding:12px 16px;border-radius:12px;border:0;background:#2a3550;color:inherit;cursor:pointer}
      .visages .go{background:#2f7bff}
      .visages .msg{min-height:24px;text-align:center;color:#ffc46b}
      .visages .who{display:flex;gap:12px;align-items:center;background:#1b2230;border-radius:12px;padding:6px 6px 6px 16px}
      .visages small{opacity:.7;max-width:460px;text-align:center}
    </style>
    <h2>${tx("Apprendre un visage", "Teach a face")}</h2>
    <video autoplay muted playsinline></video>
    <div class="msg"></div>
    <div class="row"><input type="text" placeholder="${tx("Prénom", "First name")}" maxlength="30"><button class="go">${tx("Apprendre", "Teach")}</button>
      <label>${tx("Avec une photo", "With a photo")}<input type="file" accept="image/*" hidden></label></div>
    <div class="row list"></div>
    <button class="close">${tx("Fermer", "Close")}</button>
    <small>${tx("Aucune photo n'est gardée : seulement une empreinte en chiffres, dans votre Home Assistant.", "No photo is kept: only a numeric fingerprint, in your Home Assistant.")}</small>`;
    ["click", "pointerdown", "keydown"].forEach((t) => p.addEventListener(t, (e) => e.stopPropagation()));
    this.card.shadowRoot.appendChild(p);
    const $ = (s) => p.querySelector(s);
    const regard = this.card._regard;
    regard.paused = true; // regarder la caméra ici ne doit pas réveiller l'assistant
    if (!this.showVideo()) this.say(tx("La caméra n'est pas prête : la photo reste possible.", "The camera is not ready: you can still use a photo."));
    $(".close").onclick = () => this.close();
    $(".go").onclick = () => this.start(cleanName($("input[type=text]").value));
    $("input[type=file]").onchange = (e) => {
      const file = e.target.files[0];
      e.target.value = "";
      if (file) this.fromPhoto(file, cleanName($("input[type=text]").value));
    };
    this.autoClose = setTimeout(() => this.close(), 300000);
    await this.load();
    this.list();
    loadLib(this.card._config).catch((e) => this.say(`${tx("Chargement impossible :", "Could not load:")} ${e.message}`));
  }

  showVideo() {
    const v = this.panel?.querySelector("video");
    const stream = this.card._regard.stream;
    if (v && stream && v.srcObject !== stream) {
      v.srcObject = stream;
      this.say("");
    }
    return !!stream;
  }

  close() {
    clearTimeout(this.autoClose);
    clearTimeout(this.enroll?.timer);
    this.enroll = null;
    this.panel?.remove();
    this.panel = null;
    this.onClose?.();
    this.card._regard.paused = false;
    this.votes = [];
    this.who = null;
    this.next = 0;
  }

  say(text) {
    const m = this.panel?.querySelector(".msg");
    if (m) m.textContent = text;
  }

  list() {
    const box = this.panel?.querySelector(".list");
    if (!box) return;
    box.textContent = "";
    Object.keys(this.people || {}).forEach((name) => {
      const row = document.createElement("div");
      row.className = "who";
      row.append(name);
      const del = document.createElement("button");
      del.textContent = tx("Effacer", "Delete");
      del.onclick = async () => {
        if (del.dataset.sure !== "1") {
          del.dataset.sure = "1";
          del.textContent = tx("Vraiment ?", "Really?");
          return;
        }
        await this.save((p) => delete p[name], `${name} ${tx("est effacé.", "is deleted.")}`);
      };
      row.append(del);
      box.append(row);
    });
  }

  async save(change, done) {
    // Relire d'abord : un autre appareil du même compte a pu changer la liste.
    this.people = null;
    if (!(await this.load())) return this.say(tx("Home Assistant ne répond pas, réessayez.", "Home Assistant is not answering, try again."));
    const people = { ...this.people };
    change(people);
    try {
      await this.store(people);
      this.say(done);
    } catch (e) {
      this.say(`${tx("Enregistrement impossible :", "Could not save:")} ${e.message || e.code}`);
    }
    this.list();
  }

  start(name) {
    if (!name) return this.say(tx("Écrivez d'abord le prénom.", "Type the first name first."));
    if (!this.card._regard.stream) return this.say(tx("La caméra n'est pas prête.", "The camera is not ready."));
    if (this.enroll) return;
    this.enroll = { name, list: [], timer: setTimeout(() => this.finish(), 45000) };
    this.say(`${name}, ${tx("regardez la caméra, seul(e) devant l'écran…", "look at the camera, alone in front of the screen…")}`);
  }

  async sample(video, box) {
    const en = this.enroll;
    this.busy = true;
    try {
      const d = await this.describe(video, box);
      if (!d || this.enroll !== en) return;
      // Une image trop différente de la première : quelqu'un d'autre est passé devant.
      if (en.list.length && Math.hypot(...d.map((v, i) => v - en.list[0][i])) > 0.55) return;
      en.list.push(d);
      const n = en.list.length;
      const tip = n < 3 ? tx("regardez droit devant", "look straight ahead") : n < 5 ? tx("tournez un peu la tête à gauche", "turn your head slightly left") : n < 7 ? tx("puis un peu à droite", "now slightly right") : tx("et souriez !", "and smile!");
      this.say(`${n}/${SAMPLES} : ${tip}`);
      if (n >= SAMPLES) await this.finish();
    } catch (e) {
      this.say(`${tx("Échec :", "Failed:")} ${e.message}`);
      clearTimeout(en.timer);
      this.enroll = null;
    } finally {
      this.busy = false;
    }
  }

  async finish() {
    const en = this.enroll;
    if (!en) return;
    clearTimeout(en.timer);
    this.enroll = null;
    if (en.list.length < 4) return this.say(tx("Je ne vois pas assez bien le visage. Plus près, avec plus de lumière ?", "I can't see the face well enough. Closer, with more light?"));
    await this.save((p) => (p[en.name] = en.list), tx(`C'est bon, je connais ${en.name} !`, `Done, I know ${en.name}!`));
  }

  async fromPhoto(file, name) {
    if (!name) return this.say(tx("Écrivez d'abord le prénom, puis choisissez la photo.", "Type the first name first, then choose the photo."));
    this.say(tx("J'analyse la photo…", "Analysing the photo…"));
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const f = await loadLib(this.card._config);
      const all = await f.detectAllFaces(img, new f.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.4 }));
      if (all.length !== 1) return this.say(all.length ? tx("Il y a plusieurs visages sur la photo : prenez-en une avec une seule personne.", "There are several faces in this photo: use one with a single person.") : tx("Je ne trouve pas de visage sur cette photo.", "I can't find a face in this photo."));
      const b = all[0].box;
      const d = await this.describe(img, { originX: b.x, originY: b.y, width: b.width, height: b.height });
      if (!d) return this.say(tx("Le visage n'est pas assez net sur cette photo.", "The face is not clear enough in this photo."));
      await this.save((p) => (p[name] = [...(p[name] || []), d].slice(-20)), `${tx("Photo ajoutée pour", "Photo added for")} ${name}.`);
    } catch (e) {
      this.say(`${tx("Photo illisible :", "Unreadable photo:")} ${e.message}`);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

window.OrbJarvisFaces = Visages; // utilisé par orb-editor

customElements.whenDefined("orb-jarvis-card").then((Card) => {
  Card = Card || customElements.get("orb-jarvis-card");
  const setState = Card.prototype._setState;
  Card.prototype._setState = function (state, label) {
    setState.call(this, state, label);
    this._visages?.onState(state);
  };
  // La caméra démarre (orb-look) : la carte est prête à reconnaître.
  setInterval(() => {
    window.orbJarvisLooks?.forEach((r) => {
      const card = r.card;
      if (r.stream && !card._visages && card._config.faces !== false) card._visages = new Visages(card);
    });
  }, 1000);
  console.info(`orb-faces ${VISAGES_VERSION}`);
});
