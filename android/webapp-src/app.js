(() => {
  "use strict";
  const CFG = {
    stun: [{ urls: "stun:stun.cloudflare.com:3478" }],
    directGrace: 5e3,
    maxDirect: 80 * 1024 * 1024,
    maxRelay: 4 * 1024 * 1024,
    dcChunk: 32 * 1024,
    relayData: 32747,
    ttls: [0, 30, 300, 3600, 86400],
    defTtl: 86400
  };
  const CONF = (() => {
    try {
      return JSON.parse(document.getElementById("nesh-config").textContent) || {};
    } catch {
      return {};
    }
  })();
  const IS_PHP = CONF.transport === "php";
  const PROXY = /^https:\/\/[A-Za-z0-9.\-]+(:\d+)?$/.test(String(CONF.proxy || "").replace(/\/+$/, "")) ? String(CONF.proxy).replace(/\/+$/, "") : "";
  if (PROXY) CFG.stun = [];
  else if (Array.isArray(CONF.ice) && CONF.ice.length) CFG.stun = CONF.ice;
  let iceAt = 0, icePromise = null;
  function loadIce(force) {
    if (!PROXY) return Promise.resolve();
    if (!force && icePromise && Date.now() - iceAt < 6 * 36e5) return icePromise;
    iceAt = Date.now();
    icePromise = fetch(PROXY + "/ice", { credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store" }).then((r) => r.ok ? r.json() : null).then((j) => {
      const list = (j && j.iceServers || []).map((s) => ({ urls: [].concat(s.urls || []).filter((u) => /^turns?:/i.test(u) && !/:53(\?|$)/.test(u)), username: s.username, credential: s.credential })).filter((s) => s.urls.length && s.username && s.credential);
      if (list.length) CFG.stun = list;
      else iceAt = 0;
    }).catch(() => {
      iceAt = 0;
    });
    return icePromise;
  }
  const iceWait = () => Promise.race([loadIce(), new Promise((r) => setTimeout(r, 3e3))]);
  const isLocalAddr = (a) => {
    a = String(a || "").toLowerCase();
    if (a.endsWith(".local")) return true;
    const m = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(a);
    if (m) {
      const x = +m[1], y = +m[2];
      return x === 10 || x === 172 && y >= 16 && y <= 31 || x === 192 && y === 168 || x === 169 && y === 254 || x === 100 && y >= 64 && y <= 127;
    }
    return /^(fe[89ab][0-9a-f]:|f[cd][0-9a-f]{2}:)/.test(a);
  };
  function candOk(s) {
    if (!PROXY || !s) return true;
    const p = String(s).replace(/^a=/, "").split(" "), t = p.indexOf("typ");
    if (t < 0) return false;
    return p[t + 1] === "relay" || p[t + 1] === "host" && isLocalAddr(p[4]);
  }
  const hideRaddr = (c) => PROXY && c && typeof c.candidate === "string" ? { ...c, candidate: c.candidate.replace(/ raddr \S+ rport \d+/, " raddr 0.0.0.0 rport 0") } : c;
  const cleanDesc = (d) => !PROXY ? d : { type: d.type, sdp: String(d.sdp).split(/\r?\n/).filter((l) => !/^a=(candidate|end-of-candidates)/.test(l)).map((l) => l.replace(/^c=IN IP[46] \S+/, "c=IN IP4 0.0.0.0").replace(/^(a=rtcp:\d+ IN IP)[46] \S+/, (_, a) => a + "4 0.0.0.0")).join("\r\n") };
  loadIce();
  CFG.maxRelay = 0;
  const BL = Array.isArray(CONF.blossom) ? CONF.blossom : [];
  if (PROXY) NeshBlossom.setRoute((s) => {
    try {
      return PROXY + "/b/" + new URL(s).host;
    } catch {
      return PROXY + "/b/invalid";
    }
  });
  CFG.maxBlossom = CONF.blossomMax || 50 * 1048576;
  const EMOJI = ["🐶", "🐱", "🦊", "🐻", "🐼", "🐨", "🐯", "🦁", "🐸", "🐵", "🐔", "🐧", "🦉", "🦋", "🐢", "🐙", "🐬", "🐳", "🦈", "🐝", "🌵", "🌲", "🌴", "🍀", "🌸", "🌻", "🍄", "🌙", "⭐", "🔥", "⚡", "🌈", "🍎", "🍋", "🍇", "🍓", "🍉", "🍒", "🥑", "🌽", "🍕", "🍩", "🍪", "🎈", "🎁", "🎲", "🎸", "🎺", "🚀", "🚲", "⛵", "🏠", "⚓", "🔑", "🔔", "💎", "🧲", "🎯", "🧩", "🪁", "🛸", "🪐", "🥁", "🧭"];
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const enc = new TextEncoder(), dec = new TextDecoder();
  const NS = "http://www.w3.org/2000/svg";
  const ALNUM = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));
  const secOk = (u) => !!u && (u.length === 32 || u.length === 16);
  const rid = (n) => [...rnd(n)].map((b) => ALNUM[b % ALNUM.length]).join("");
  const fmtSize = (b) => b < 1024 ? b + " B" : b < 1048576 ? (b / 1024).toFixed(1) + " KB" : (b / 1048576).toFixed(1) + " MB";
  const clock = (t = Date.now()) => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const hue = (id) => {
    let h2 = 0;
    for (const c of String(id)) h2 = (h2 * 31 + c.charCodeAt(0)) % 360;
    return h2;
  };
  const initial = (n) => (String(n || "").trim()[0] || "·").toUpperCase();
  const cleanName = (n) => String(n || "").replace(/[^\p{L}\p{N} _.\-]/gu, "").trim().slice(0, 20);
  const coarse = matchMedia("(pointer: coarse)").matches;
  const haptic = (p = 8) => {
    try {
      navigator.vibrate?.(p);
    } catch {
    }
  };
  const ttlLabel = (s) => s === 0 ? "off" : s < 60 ? s + " seconds" : s < 3600 ? s / 60 + " minutes" : s < 86400 ? s / 3600 + " hour" : "1 day";
  const ttlShort = (s) => s === 0 ? "" : s < 60 ? s + "s" : s < 3600 ? s / 60 + "m" : s < 86400 ? s / 3600 + "h" : "1d";
  const toB64 = (u8) => {
    let s = "";
    for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768));
    return btoa(s);
  };
  const fromB64 = (s) => {
    const b = atob(s), u = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return u;
  };
  const toB64u = (u8) => toB64(u8).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const fromB64u = (s) => fromB64(String(s).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(s).length + 3) % 4));
  const concat = (...a) => {
    const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0));
    let p = 0;
    for (const x of a) {
      o.set(x, p);
      p += x.length;
    }
    return o;
  };
  const h = (tag, a = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(a || {})) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    el.append(...kids.flat().filter((x) => x != null && x !== false));
    return el;
  };
  const icon = (id) => {
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("class", "ic");
    const u = document.createElementNS(NS, "use");
    u.setAttribute("href", "#i-" + id);
    s.append(u);
    return s;
  };
  const avatar = (id, name, cls = "") => {
    const a = h("div", { class: "av " + cls, text: initial(name) });
    a.style.setProperty("--h", hue(id));
    return a;
  };
  const ADJ = ["Swift", "Calm", "Bright", "Lucky", "Brave", "Cosmic", "Mellow", "Zesty", "Jolly", "Sunny"];
  const ANI = ["Otter", "Panda", "Falcon", "Koala", "Tiger", "Lotus", "Comet", "Mango", "Fox", "Dolphin"];
  const randomName = () => ADJ[rnd(1)[0] % ADJ.length] + " " + ANI[rnd(1)[0] % ANI.length];
  const KEEP_MS = 5 * 864e5;
  const store = {
    get(k, d = null) {
      try {
        return localStorage.getItem(k) ?? d;
      } catch {
        return d;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(k, v);
      } catch {
      }
    },
    sget(k) {
      try {
        const raw = localStorage.getItem(k);
        if (raw != null) {
          const o = JSON.parse(raw);
          if (o && typeof o === "object" && typeof o.t === "number" && "v" in o) {
            if (Date.now() - o.t > KEEP_MS) {
              localStorage.removeItem(k);
              return null;
            }
            if (Date.now() - o.t > 36e5) localStorage.setItem(k, JSON.stringify({ t: Date.now(), v: o.v }));
            return o.v;
          }
        }
      } catch {
      }
      try {
        return JSON.parse(sessionStorage.getItem(k));
      } catch {
        return null;
      }
    },
    del(k) {
      try {
        localStorage.removeItem(k);
      } catch {
      }
    },
    sset(k, v) {
      try {
        sessionStorage.removeItem(k);
      } catch {
      }
      try {
        v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify({ t: Date.now(), v }));
      } catch {
        try {
          v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, JSON.stringify(v));
        } catch {
        }
      }
    },
    prune() {
      try {
        for (const k of Object.keys(localStorage)) {
          if (!/^nesh\.(id|rs|mk|mkp)\./.test(k)) continue;
          let o = null;
          try {
            o = JSON.parse(localStorage.getItem(k));
          } catch {
          }
          if (!o || typeof o.t !== "number" || Date.now() - o.t > KEEP_MS) localStorage.removeItem(k);
        }
      } catch {
      }
    }
  };
  store.prune();
  let toastT;
  function toast(msg, ms = 2600) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(() => el.classList.remove("show"), ms);
  }
  let ac;
  function beep() {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(740, t);
      o.frequency.exponentialRampToValueAtTime(1100, t + 0.08);
      g.gain.setValueAtTime(1e-4, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
      g.gain.exponentialRampToValueAtTime(1e-4, t + 0.24);
      o.connect(g).connect(ac.destination);
      o.start(t);
      o.stop(t + 0.25);
    } catch {
    }
  }
  const bucket = (n) => {
    for (const b of [256, 512, 1024, 2048, 4096, 8192, 16384, 32768]) if (n <= b) return b;
    return Math.ceil(n / 32768) * 32768;
  };
  const emo = (u8) => [0, 1, 2, 3, 4, 5].map((i) => EMOJI[u8[i] & 63]);
  async function derive(room, secret) {
    const base = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveKey", "deriveBits"]);
    const p = (info) => ({ name: "HKDF", hash: "SHA-256", salt: enc.encode(room), info: enc.encode(info) });
    return {
      key: await crypto.subtle.deriveKey(p("nesh/v2/msg"), base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]),
      wire: await crypto.subtle.deriveKey(p("nesh/v3/wire"), base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]),
      fp: emo(new Uint8Array(await crypto.subtle.deriveBits(p("nesh/v2/fp"), base, 48))),
      topic: [...new Uint8Array(await crypto.subtle.deriveBits(p("nesh/v2/topic"), base, 128))].map((b) => b.toString(16).padStart(2, "0")).join("")
    };
  }
  const Cr = {
    key: null,
    wire: null,
    room: "",
    fp: [],
    topic: "",
    seen: /* @__PURE__ */ new Set(),
    reset() {
      this.key = null;
      this.wire = null;
      this.room = "";
      this.fp = [];
      this.seen.clear();
    },
    async setup(room, secret, keepSeen) {
      const d = await derive(room, secret);
      this.room = room;
      if (!keepSeen) this.seen.clear();
      this.key = d.key;
      this.wire = d.wire;
      this.fp = d.fp;
      this.topic = d.topic;
    },
    async seal(kind, body, pad, e) {
      const n = 5 + body.length, pt = new Uint8Array(pad ? bucket(n) : n);
      pt[0] = kind;
      new DataView(pt.buffer).setUint32(1, body.length);
      pt.set(body, 5);
      const iv = rnd(12), me = S.ctx.id, key = e ? e.pk : this.key;
      if (!key) throw new Error("no key");
      const aad = e ? `1|${this.room}|${me}>${e.id}` : `0|${this.room}|${me}`;
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(aad) }, key, pt));
      return concat(Uint8Array.of(e ? 1 : 0), iv, ct);
    },
    async open(buf, from, e) {
      if (buf.length < 1 + 12 + 16 + 5) return null;
      const mode2 = buf[0], key = mode2 === 1 ? e && e.pk : mode2 === 0 ? this.key : null;
      if (!key || !S.ctx) return null;
      const iv = buf.subarray(1, 13), id = mode2 + String.fromCharCode.apply(null, iv);
      if (this.seen.has(id)) return { dup: true };
      const aad = mode2 === 1 ? `1|${this.room}|${from}>${S.ctx.id}` : `0|${this.room}|${from}`;
      try {
        const pt = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: enc.encode(aad) }, key, buf.subarray(13)));
        const len = new DataView(pt.buffer).getUint32(1);
        if (5 + len > pt.length) return null;
        this.seen.add(id);
        if (this.seen.size > 6e3) this.seen.delete(this.seen.values().next().value);
        return { mode: mode2, kind: pt[0], body: pt.subarray(5, 5 + len) };
      } catch {
        return null;
      }
    }
  };
  const ECDH = { name: "ECDH", namedCurve: "P-256" };
  async function genKP() {
    const kp = await crypto.subtle.generateKey(ECDH, false, ["deriveBits"]);
    return { priv: kp.privateKey, pub: new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey)) };
  }
  async function pairKey(priv, pubRaw) {
    const pk = await crypto.subtle.importKey("raw", pubRaw, ECDH, false, []);
    const bits = await crypto.subtle.deriveBits({ name: "ECDH", public: pk }, priv, 256);
    const hk = await crypto.subtle.importKey("raw", bits, "HKDF", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: enc.encode("nesh/v2"), info: enc.encode("grant") }, hk, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  async function pairSecret(ephPriv, theirEph, room, a, b) {
    const pk = await crypto.subtle.importKey("raw", theirEph, ECDH, false, []);
    const bits = await crypto.subtle.deriveBits({ name: "ECDH", public: pk }, ephPriv, 256);
    const hk = await crypto.subtle.importKey("raw", bits, "HKDF", false, ["deriveKey"]);
    const [x, y] = a < b ? [a, b] : [b, a];
    return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: enc.encode("nesh/v3/pair|" + room), info: enc.encode(x + "|" + y) }, hk, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  const keyMsg = (room, from, to, j, eph) => concat(enc.encode(`nesh/key|${room}|${from}|${to}|${j}|`), eph);
  const sasOf = async (guestPub, memberPub) => emo(new Uint8Array(await crypto.subtle.digest("SHA-256", concat(guestPub, memberPub))));
  const S = {
    ctx: null,
    room: null,
    secret: null,
    me: { id: null, name: "", joined: 0 },
    peers: /* @__PURE__ */ new Map(),
    disc: true,
    guest: null,
    knocks: /* @__PURE__ */ new Map(),
    votes: /* @__PURE__ */ new Map(),
    quorum: /* @__PURE__ */ new Map(),
    cfg: null,
    net: true,
    outQ: Promise.resolve(),
    rx: Promise.resolve(),
    incoming: /* @__PURE__ */ new Map(),
    blobs: /* @__PURE__ */ new Map(),
    early: [],
    urls: /* @__PURE__ */ new Set(),
    hist: false,
    msgCount: 0,
    last: null,
    unreadJump: 0,
    unreadTab: 0,
    block: null,
    sound: store.get("nesh.sound", "1") === "1",
    direct: store.get("nesh.direct", "1") === "1",
    wan: store.get("nesh.wan", IS_PHP ? "0" : "1") === "1",
    ttl: 0,
    lastAct: 0,
    firstSync: true,
    good: 0,
    bad: 0,
    lobbyMode: "off",
    typingT: /* @__PURE__ */ new Map(),
    typingSent: 0,
    rec: null,
    duo: false,
    sealed: false,
    pair: null,
    banned: /* @__PURE__ */ new Set(),
    ident: null,
    eph: null,
    epoch: 0,
    rkFrom: "",
    rkAt: 0,
    mk: null,
    mkp: /* @__PURE__ */ new Map(),
    pend: /* @__PURE__ */ new Map(),
    keyEarly: /* @__PURE__ */ new Map(),
    strict: store.get("nesh.strict", "1") === "1",
    forgot: /* @__PURE__ */ new Set(),
    clock: 0,
    seq: 0,
    old: [],
    owed: /* @__PURE__ */ new Set(),
    known: /* @__PURE__ */ new Set(),
    gone: /* @__PURE__ */ new Set(),
    rsAt: /* @__PURE__ */ new Map(),
    tt: [],
    closedLog: [],
    msgs: /* @__PURE__ */ new Map(),
    pendRx: /* @__PURE__ */ new Map(),
    tomb: /* @__PURE__ */ new Map(),
    replyTo: null,
    lpAt: 0,
    mmAt: 0,
    tapDown: null,
    keep: true
  };
  const T = (IS_PHP ? NeshNet.php : NeshNet.nostr)({
    peers: (list, disc) => {
      if (IS_PHP && typeof disc === "boolean") {
        S.disc = disc;
        $("#tg-discover").checked = disc;
      }
      (S.guest ? guestPeers : syncPeers)(list);
    },
    env: (m) => {
      S.rx = S.rx.then(() => onEnvelope(m)).catch((e) => console.warn("envelope", e));
    },
    net: (ok) => setNet(ok),
    gone: () => roomGone(),
    bye: (id) => {
      S.forgot.add(id);
      S.gone.add(id);
      saveRs();
    },
    rescue: (id, pub, eph, reply) => offerRescue(id, pub, eph, reply).catch(() => {
    }),
    pace: (mail) => pollDelay(mail),
    prekey: (id, pub, day) => {
      onPrekey(id, pub, day);
    },
    mail: (from, o) => {
      S.rx = S.rx.then(() => onMail(from, o)).catch((e) => console.warn("mail", e));
    }
  }, CONF);
  function post(ids, type, payload) {
    if (!S.ctx) return Promise.reject(new Error("not in a room"));
    const go = () => T.send(ids, type, payload);
    const p = S.outQ.then(go, go);
    S.outQ = p.catch(() => {
    });
    return p;
  }
  async function relaySend(ids, obj) {
    const body = enc.encode(JSON.stringify(obj));
    for (const id of ids) {
      const e = S.peers.get(id);
      if (e && e.ready) await post([id], "relay", toB64(await Cr.seal(0, body, true, e)));
    }
  }
  const isDark = () => document.documentElement.dataset.theme ? document.documentElement.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  function setTheme(t) {
    document.documentElement.dataset.theme = t;
    store.set("nesh.theme", t);
    $('meta[name="theme-color"]').content = t === "dark" ? "#0c0f1f" : "#e6e6ee";
  }
  $$('[data-act="theme"]').forEach((b) => b.onclick = () => setTheme(isDark() ? "light" : "dark"));
  setTheme(isDark() ? "dark" : "light");
  function showView(v) {
    $("#home").classList.toggle("active", v === "home");
    $("#room").classList.toggle("active", v === "room");
    document.body.dataset.view = v;
    if (v === "home") renderMyRooms();
    v === "home" ? startNearby() : stopNearby();
  }
  function modal({ title, body, actions = [] }) {
    const card = $("#modal-card");
    card.replaceChildren(h("h3", { text: title }), ...[].concat(body), h(
      "div",
      { class: "modal-actions" },
      actions.map((a) => h("button", { class: "btn " + (a.kind || ""), type: "button", onclick: () => {
        if (!a.keep) closeModal();
        a.fn && a.fn();
      } }, a.label))
    ));
    $("#modal").hidden = false;
    const first = $(".btn.primary, .btn.danger", card) || $(".btn", card);
    first && first.focus({ preventScroll: true });
  }
  const closeModal = () => {
    $("#modal").hidden = true;
  };
  const sealRow = (list) => h("div", { class: "seal", role: "img", "aria-label": "Verification emoji: " + list.join(" ") }, list.map((e, i) => {
    const s = h("span", { text: e });
    s.style.setProperty("--i", i);
    return s;
  }));
  const NV = window.NeshNative && window.NeshNative.vaultBegin ? window.NeshNative : null;
  const VCH = 524288;
  const tick = () => new Promise((r) => setTimeout(r));
  const vEnc = (u8) => {
    let t = "";
    for (let i = 0; i < u8.length; i += 8192) t += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
    return btoa(t);
  };
  const vDec = (b) => {
    const t = atob(b), u = new Uint8Array(t.length);
    for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i);
    return u;
  };
  async function vaultPut(room, rec, blob) {
    if (!NV || !room || !blob || !rec.tid) return false;
    let h2 = -1;
    try {
      const exp = rec.ttl ? String(Math.max(Math.floor(rec.ts) + rec.ttl * 1e3, Date.now() + 6e4)) : "0";
      h2 = NV.vaultBegin(room, rec.tid, exp);
      if (h2 < 0) return false;
      for (let o = 0, n = 0; o < blob.size; o += VCH, n++) {
        const u8 = new Uint8Array(await blob.slice(o, o + VCH).arrayBuffer());
        if (!NV.vaultChunk(h2, vEnc(u8))) throw new Error("chunk");
        if (n % 4 === 3) await tick();
      }
      return !!NV.vaultEnd(h2);
    } catch (e) {
      try {
        if (h2 >= 0) NV.vaultAbort(h2);
      } catch (x) {
      }
      return false;
    }
  }
  async function vaultGet(room, id, mime) {
    if (!NV) return null;
    let h2 = -1;
    try {
      h2 = NV.vaultOpen(room, id);
      if (h2 < 0) return null;
      const parts = [];
      for (let n = 1; ; n++) {
        const b = NV.vaultNext(h2);
        if (b === null) throw new Error("read");
        if (b === "") break;
        parts.push(vDec(b));
        if (n % 4 === 0) await tick();
      }
      NV.vaultClose(h2);
      h2 = -1;
      return new Blob(parts, { type: mime });
    } catch (e) {
      try {
        if (h2 >= 0) NV.vaultClose(h2);
      } catch (x) {
      }
      return null;
    }
  }
  const Rooms = {
    all() {
      try {
        const a = JSON.parse(store.get("nesh.rooms", "[]"));
        return Array.isArray(a) ? a.filter((r) => r && /^[A-Z0-9]{6}$/.test(r.room) && typeof r.k === "string") : [];
      } catch {
        return [];
      }
    },
    save(room, k, d) {
      const a = this.all().filter((r) => r.room !== room);
      a.unshift({ room, k, t: Date.now(), ...d ? { d } : {} });
      store.set("nesh.rooms", JSON.stringify(a.slice(0, 20)));
    },
    drop(room) {
      if (NV) NV.vaultDelRoom(room);
      store.del("nesh.hist." + room);
      store.del("nesh.keep." + room);
      store.del("nesh.pp." + room);
      store.sset("nesh.id." + room, null);
      store.sset("nesh.rs." + room, null);
      store.sset("nesh.mk." + room, null);
      store.sset("nesh.mkp." + room, null);
      store.del("nesh.cfg." + room);
      store.del("nesh.dl." + room);
      Bond.drop(room);
      store.set("nesh.rooms", JSON.stringify(this.all().filter((r) => r.room !== room)));
      if (store.get("nesh.last") === room) store.set("nesh.last", "");
    }
  };
  const Bond = {
    c: /* @__PURE__ */ new Map(),
    k: (r) => "nesh.bond." + r,
    day: () => Math.floor((Date.now() - (/* @__PURE__ */ new Date()).getTimezoneOffset() * 6e4) / 864e5),
    load(r) {
      let o = this.c.get(r);
      if (o) return o;
      try {
        o = JSON.parse(store.get(this.k(r)) || "null");
      } catch {
        o = null;
      }
      if (!o || typeof o.d !== "object" || !o.d) o = { d: {}, m: 0 };
      this.c.set(r, o);
      return o;
    },
    touch(r, mine) {
      if (!r) return;
      const o = this.load(r), t = this.day(), bit = mine ? 1 : 2, was = o.d[t] || 0;
      if ((was & bit) === bit) return;
      o.d[t] = was | bit;
      const ks = Object.keys(o.d).map(Number).sort((a, b) => a - b);
      while (ks.length > 120) delete o.d[ks.shift()];
      store.set(this.k(r), JSON.stringify(o));
      const st = this.get(r);
      if (o.d[t] === 3 && was !== 3 && [3, 7, 14, 30, 50, 100, 200, 365].includes(st.n) && st.n > (o.m || 0)) {
        o.m = st.n;
        store.set(this.k(r), JSON.stringify(o));
        toast(`${st.n}-day streak in this room`, 3600);
        haptic([18, 60, 18, 60, 40]);
      }
      this.paint();
    },
    get(r) {
      const o = this.load(r), t = this.day();
      const full = (d2) => o.d[d2] === 3;
      let n = 0, d = full(t) ? t : t - 1;
      while (full(d)) {
        n++;
        d--;
      }
      return { n, done: full(t), half: !!o.d[t] && !full(t) };
    },
    drop(r) {
      this.c.delete(r);
      store.del(this.k(r));
    },
    paint() {
      const el = $("#bond-chip");
      if (!el) return;
      const st = S.room ? this.get(S.room) : { n: 0 };
      el.hidden = st.n < 1;
      if (st.n < 1) return;
      el.classList.toggle("off", !st.done);
      el.lastElementChild.textContent = String(st.n);
      el.title = st.done ? st.n + "-day streak. You both showed up today" : st.n + "-day streak. Chat with each other today to keep it";
    }
  };
  const Hist = {
    k: (room) => "nesh.hist." + room,
    t: 0,
    dirty: false,
    read(room) {
      try {
        const o = JSON.parse(store.get(this.k(room)) || "null");
        return o && Array.isArray(o.v) ? o.v : [];
      } catch {
        return [];
      }
    },
    touch() {
      this.dirty = true;
      if (!this.t) this.t = setTimeout(() => {
        this.t = 0;
        this.flush();
      }, 500);
    },
    flush() {
      clearTimeout(this.t);
      this.t = 0;
      if (!this.dirty) return;
      this.dirty = false;
      const room = S.room;
      if (!room || !S.ctx || !S.keep) return;
      if (!Rooms.all().some((r) => r.room === room)) {
        store.del(this.k(room));
        return;
      }
      const now = Date.now(), v = [];
      for (const o of S.msgs.values()) {
        if (o.ttl && o.ts + o.ttl * 1e3 <= now) continue;
        const e = { i: o.mid, k: o.kind, m: o.me ? 1 : 0, f: o.whoId, n: o.who, ts: o.ts };
        if (o.ttl) e.tl = o.ttl;
        if (o.kind === "c") {
          e.x = o.text;
          if (o.rp) e.rp = o.rp;
        } else {
          e.x = o.name;
          e.fk = o.fk;
          const r = o.rec;
          if (r) {
            e.mt = r.mime;
            e.sz = r.size;
            if (r.w) {
              e.w = r.w;
              e.h = r.h;
            }
            if (r.dur) e.d = r.dur;
            if (r.wf) e.wf = r.wf;
            if (r.thumb) e.th = r.thumb;
            if (r.voice) e.vo = 1;
            if (r.kept) e.kp = 1;
            if (r.bl) e.bl = { h: r.bl.hash, k: toB64(r.bl.key), s: r.bl.servers };
          }
        }
        const rx = [...o.rx].map(([u, r]) => [u, r.e, r.t]).slice(-40);
        if (rx.length) e.rx = rx;
        v.push(e);
      }
      v.sort((a, b) => a.ts - b.ts);
      const put = (list) => {
        try {
          localStorage.setItem(this.k(room), JSON.stringify({ t: now, v: list }));
          return true;
        } catch {
          return false;
        }
      };
      if (!put(v.slice(-400)) && !put(v.slice(-120))) put(v.slice(-30));
    }
  };
  const ago = (t) => {
    const m = Math.round((Date.now() - t) / 6e4);
    return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " d ago";
  };
  function bondTag(room) {
    const st = Bond.get(room);
    if (st.n < 1) return null;
    const el = h("span", { class: "bond" + (st.done ? "" : " off") }, icon("flame"), h("span", { text: st.n + (st.done ? "" : " · keep it going today") }));
    return el;
  }
  function renderMyRooms() {
    const list = Rooms.all(), box = $("#my-rooms");
    box.hidden = !list.length;
    $("#my-rooms-n").textContent = list.length;
    $("#my-rooms-list").replaceChildren(...list.map((r) => h(
      "div",
      { class: "near-item" },
      avatar(r.room, r.room, "sm"),
      h("div", { class: "meta" }, h("b", { text: (r.d ? "Pair " : "Room ") + r.room }), h("small", { text: (r.d ? "Two-person · " : "") + "Opened " + ago(r.t) }), bondTag(r.room)),
      h("button", { class: "btn primary sm", type: "button", text: "Open", onclick: () => {
        try {
          joinRoom(r.room, fromB64u(r.k), true, r.d || 0);
        } catch {
          toast("This saved room is damaged");
        }
      } }),
      h("button", { class: "btn icon sm quiet", type: "button", "aria-label": "Delete room " + r.room, onclick: () => forgetPrompt(r.room) }, icon("x"))
    )));
  }
  function forgetPrompt(code, then) {
    modal({
      title: `Delete room ${code}?`,
      body: h("p", { text: "It disappears from this device and you can’t come back without a new invite link. Other people keep their copy." }),
      actions: [{ label: "Keep it" }, { label: "Delete", kind: "danger", fn: () => {
        Rooms.drop(code);
        renderMyRooms();
        then && then();
      } }]
    });
  }
  const nameInput = $("#name-input"), codeInput = $("#code-input");
  nameInput.value = store.get("nesh.name") || randomName();
  nameInput.oninput = () => {
    const n = cleanName(nameInput.value);
    if (n) store.set("nesh.name", n);
  };
  nameInput.onchange = () => {
    nameInput.value = cleanName(nameInput.value) || randomName();
    store.set("nesh.name", nameInput.value);
  };
  const myName = () => {
    const n = cleanName(nameInput.value) || randomName();
    nameInput.value = n;
    store.set("nesh.name", n);
    return n;
  };
  codeInput.oninput = () => {
    let v = codeInput.value;
    const m = v.match(/room=([A-Za-z0-9]{6})/);
    if (m) v = m[1];
    v = v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    codeInput.value = v;
    $("#btn-join").disabled = v.length !== 6;
  };
  codeInput.onkeydown = (e) => {
    if (e.key === "Enter" && codeInput.value.length === 6) $("#btn-join").click();
  };
  $("#btn-join").onclick = () => knock(codeInput.value);
  $("#btn-create-duo").onclick = async function() {
    this.disabled = true;
    try {
      await joinRoom(await T.create(false), rnd(32), false, 1);
    } catch (e) {
      toast(e.message || "Could not create the room", 4500);
    } finally {
      this.disabled = false;
    }
  };
  $("#btn-create").onclick = async function() {
    this.disabled = true;
    try {
      await joinRoom(await T.create(true), rnd(32));
    } catch (e) {
      toast(e.message || "Server unreachable", 4500);
    } finally {
      this.disabled = false;
    }
  };
  let nearT = null, stopWatch = null, scope = "world";
  const nearTick = async () => {
    clearTimeout(nearT);
    if (document.body.dataset.view !== "home") return;
    if (!document.hidden) await refreshNearby();
    nearT = setTimeout(nearTick, 7e3);
  };
  function startNearby() {
    stopNearby();
    T.lobby ? startLobby() : nearTick();
  }
  function stopNearby() {
    lobbyGen++;
    clearTimeout(nearT);
    nearT = null;
    if (stopWatch) {
      stopWatch();
      stopWatch = null;
    }
  }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && document.body.dataset.view === "home" && !T.lobby) nearTick();
  });
  $("#btn-rescan").onclick = () => T.lobby ? startNearby() : nearTick();
  function geoCell() {
    if (!navigator.geolocation) {
      toast("Location is not available on this device");
      return Promise.resolve(null);
    }
    return new Promise((res) => navigator.geolocation.getCurrentPosition(
      (p) => res([Math.round(p.coords.latitude * 2), Math.round(p.coords.longitude * 2)]),
      (err) => {
        toast(err && err.code === 1 ? "Allow location for this site to use “Near me”" : err && err.code === 3 ? "Location took too long — try again" : "Your device could not work out its location", 4200);
        res(null);
      },
      { timeout: 15e3, maximumAge: 6e5 }
    ));
  }
  const netId = async (s) => NeshNet.hex(await NeshNet.sha("id|" + s)).slice(0, 4).toUpperCase();
  async function wifiCell() {
    for (let i = 0; i < 2; i++) {
      if (PROXY) {
        try {
          const r = await pxFetch("/whoami");
          if (r.status === 403) return { err: "The proxy refused this site — check ALLOWED_ORIGIN in your worker" };
          if (r.ok) {
            const j = await r.json();
            if (j && /^[0-9a-f]{16,64}$/.test(j.cell)) return { cell: j.cell, id: await netId(j.cell) };
          }
        } catch {
        }
      } else {
        const ip = await new Promise((res) => {
          let pc, done = false;
          const fin = (v) => {
            if (done) return;
            done = true;
            try {
              pc && pc.close();
            } catch {
            }
            res(v);
          };
          try {
            pc = new RTCPeerConnection({ iceServers: CFG.stun });
          } catch {
            return fin(null);
          }
          pc.createDataChannel("w");
          pc.onicecandidate = (e) => {
            if (!e.candidate) return fin(null);
            const m = /(\d+\.\d+\.\d+\.\d+) \d+ typ srflx/.exec(e.candidate.candidate);
            if (m) fin(m[1]);
          };
          pc.createOffer().then((o) => pc.setLocalDescription(o)).catch(() => fin(null));
          setTimeout(() => fin(null), 5e3);
        });
        if (ip) return { cell: ip, id: await netId(ip) };
      }
      await sleep(600);
    }
    if (PROXY && await checkProxy(true) === "blocked") return { err: "The proxy refuses this site — check ALLOWED_ORIGIN in your worker" };
    return { err: PROXY ? "Could not reach the proxy to find your WiFi" : "Could not detect your WiFi network" };
  }
  let lobbyGen = 0;
  const PAGE = 10;
  let roomShown = PAGE, roomCache = [], roomSig = "";
  const note = (t) => {
    const n = $("#scope-note");
    n.textContent = t || "";
    n.hidden = !t;
  };
  async function startLobby() {
    const gen = ++lobbyGen;
    let scopes = ["world"];
    note("");
    if (scope === "wifi") {
      const w = await wifiCell();
      if (gen !== lobbyGen) return;
      if (!w.cell) {
        toast(w.err, 4800);
        scope = "world";
        paintScope();
      } else {
        scopes = ["wifi:" + w.cell];
        note(`Your WiFi ID is ${w.id}. A phone or laptop on the same WiFi should show the same ID.`);
      }
    }
    if (scope === "near") {
      const c = await geoCell();
      if (gen !== lobbyGen) return;
      if (!c) {
        scope = "world";
        paintScope();
      } else {
        scopes = [];
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) scopes.push(`geo:${c[0] + i},${c[1] + j}`);
        note("Using your rough area (about 50 km), not your exact spot.");
      }
    }
    roomShown = PAGE;
    roomSig = "";
    renderRooms(null);
    try {
      const stop = await T.watch(scopes, renderRooms);
      if (gen !== lobbyGen) {
        stop();
        return;
      }
      stopWatch = stop;
    } catch (e) {
      if (gen === lobbyGen) renderRooms([], e.message);
    }
  }
  function paintScope() {
    for (const k of ["world", "near", "wifi"]) $("#scope-" + k).classList.toggle("on", scope === k);
  }
  $("#scope-world").onclick = () => {
    scope = "world";
    roomShown = PAGE;
    roomSig = "";
    paintScope();
    startNearby();
  };
  $("#scope-near").onclick = () => {
    scope = "near";
    roomShown = PAGE;
    roomSig = "";
    paintScope();
    startNearby();
  };
  $("#scope-wifi").onclick = () => {
    scope = "wifi";
    roomShown = PAGE;
    roomSig = "";
    paintScope();
    startNearby();
  };
  function renderRooms(rooms, err) {
    const pill = $("#net-pill");
    if (rooms === null) {
      pill.textContent = "searching";
      pill.className = "pill";
      return;
    }
    pill.textContent = err ? "offline" : "online";
    pill.className = "pill " + (err ? "bad" : "ok");
    roomCache = rooms.slice().sort((x, y) => y.count - x.count || (x.room < y.room ? -1 : 1));
    paintRooms(err);
  }
  function paintRooms(err) {
    const list = $("#nearby-list"), shown = roomCache.slice(0, roomShown), left = roomCache.length - shown.length;
    const sig = shown.map((r) => r.room + ":" + r.count).join(",") + "|" + left + "|" + (err || "") + "|" + scope;
    if (sig === roomSig) return;
    roomSig = sig;
    if (!roomCache.length) {
      list.replaceChildren(h(
        "div",
        { class: "nearby-empty" },
        h("span", { class: "radar" }, h("i"), h("i"), h("i")),
        h("p", { text: err || (T.lobby ? "No public rooms here yet. A room only shows up after its owner opens it and sets “List room publicly” to this scope — rooms are Private by default." : "No open rooms on this network. Create one and it shows up here for people on the same WiFi.") })
      ));
      return;
    }
    const kids = shown.map((r) => h(
      "div",
      { class: "near-item" },
      avatar(r.room, r.room, "sm"),
      h("div", { class: "meta" }, h("b", { text: "Room " + r.room }), h("small", { text: `${r.count} ${r.count === 1 ? "person" : "people"} inside` })),
      h("button", { class: "btn primary sm", type: "button", text: "Ask to join", onclick: () => knock(r.room) })
    ));
    if (left > 0) kids.push(h("button", { class: "btn sm more-rooms", type: "button", text: `Show ${Math.min(PAGE, left)} more · ${left} left`, onclick: () => {
      roomShown += PAGE;
      paintRooms();
    } }));
    else if (roomCache.length > PAGE) kids.push(h("p", { class: "hint rooms-end", text: `All ${roomCache.length} rooms shown` }));
    list.replaceChildren(...kids);
  }
  async function refreshNearby() {
    try {
      renderRooms(await T.browse());
    } catch (e) {
      renderRooms([], e.message || "Server unreachable");
    }
  }
  const roomLink = () => `${location.origin}${location.pathname}?room=${S.room}#k=${toB64u(S.secret)}${S.duo && !S.sealed ? "&d=1" : ""}`;
  async function joinRoom(code, secret, saved = false, duo = 0) {
    code = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (code.length !== 6) return toast("Enter the 6-character code");
    if (!secret || !secOk(secret)) return toast("This link is missing its key. Ask for a fresh one.");
    cleanup();
    S.duo = !!duo;
    S.sealed = duo === 2;
    try {
      const ident = await NeshNet.ident(store.sget("nesh.id." + code));
      store.sset("nesh.id." + code, ident.saved);
      const id = ident.id;
      S.ident = ident;
      S.eph = await genKP();
      S.epoch = 0;
      S.rkFrom = "";
      S.rkAt = 0;
      S.mkp.clear();
      const mk0 = await mbInit(code);
      await Cr.setup(code, secret);
      await iceWait();
      const d = await T.join({ code, id, guest: false, topic: Cr.topic, wire: Cr.wire, ident, eph: S.eph.pub, mk: { pub: mk0.pub, day: mk0.day } });
      S.room = code;
      mbLoadPeers(code);
      S.secret = secret;
      S.ctx = { room: code, id };
      S.keep = store.get("nesh.keep." + code, "1") !== "0";
      loadRs(code, secret);
      S.me = { id, name: myName(), joined: d.joined };
      S.cfg = loadCfg(code);
      S.disc = d.disc;
      S.firstSync = true;
      S.good = S.bad = 0;
      S.ttl = defTtl();
      S.net = true;
      warned = false;
      Rooms.save(code, toB64u(secret), S.duo ? S.sealed ? 2 : 1 : 0);
      store.set("nesh.last", code);
      closeModal();
      enterUI();
      syncPeers(d.peers);
      T.start();
      armRescue();
      refreshTt();
      haptic([10, 30, 10]);
      if (saved) setTimeout(() => {
        if (S.room !== code || S.peers.size || !S.ctx || S.duo) return;
        modal({
          title: "Nobody online here",
          body: h("p", { text: "Others may just be offline. If someone deleted the room and the key changed, tap Ask to join — they only need to tap Allow." }),
          actions: [{ label: "Keep waiting" }, { label: "Ask to join", kind: "primary", fn: () => {
            leave();
            knock(code);
          } }]
        });
      }, 45e3);
    } catch (e) {
      T.stop();
      Cr.reset();
      S.ident = S.eph = null;
      toast(e.message === "Room not found" ? "Room not found — check the code" : e.message || "Could not join", 4500);
    }
  }
  function enterUI() {
    const m = $("#messages");
    m.replaceChildren($("#empty"));
    $("#empty").hidden = false;
    S.msgCount = 0;
    $("#room-code").textContent = S.room;
    $("#chat-title").textContent = `${S.duo ? "Pair" : "Room"} ${S.room}`;
    paintDuo();
    $("#me-name").value = S.me.name;
    paintMe();
    $("#tg-discover").checked = S.disc !== false;
    $("#tg-sound").checked = S.sound;
    $("#tg-direct").checked = S.direct;
    $("#tg-wan").checked = S.wan;
    $("#tg-strict").checked = S.strict;
    $("#sel-lobby").value = "off";
    paintTtl();
    $("#safety").replaceChildren(sealRow(Cr.fp));
    drawQR($("#qr"), roomLink());
    $("#local-warn").hidden = !/^(localhost|127\.|\[::1\])/.test(location.hostname);
    history.replaceState(null, "", location.pathname);
    if (!S.hist) {
      try {
        history.pushState({ nesh: 1 }, "", location.pathname);
        S.hist = true;
      } catch {
      }
    }
    document.title = "Nesh";
    $("#tg-mbox").checked = S.keep;
    restoreHist();
    updateEmpty();
    updateStatus();
    renderKnocks();
    paintCfg();
    showView("room");
    if (!coarse) setTimeout(() => $("#msg-input").focus(), 400);
  }
  function paintDuo() {
    const d = S.duo;
    for (const id of ["#rules-block", "#row-discover", "#row-lobby"]) {
      const el = $(id);
      if (el) el.hidden = d || id === "#row-discover" && !IS_PHP || id === "#row-lobby" && !T.lobby;
    }
    const note2 = $("#duo-note");
    note2.hidden = !d;
    for (const el of $$("#qr, .qr-wrap, #invite-block .share-row, #invite-block .code-row, #invite-block .hint:not(#duo-note)")) el.hidden = d && S.sealed;
    if (d) note2.textContent = S.sealed ? "🔒 Sealed. Only the two of you can chat. The old invite link no longer works." : "This invite is for one person. You’ll check a short emoji code with them before the room seals, so a stranger with the link can’t slip in.";
  }
  function paintMe() {
    const a = $("#me-av");
    a.textContent = initial(S.me.name);
    a.style.setProperty("--h", hue(S.me.id));
  }
  function defTtl() {
    const v = +store.get("nesh.ttl", String(CFG.defTtl));
    return CFG.ttls.includes(v) ? v : CFG.defTtl;
  }
  function paintTtl() {
    const c = $("#ttl-chip");
    c.hidden = !S.ttl;
    $("span", c).textContent = ttlShort(S.ttl);
    $("#sel-ttl").value = String(S.ttl);
  }
  function drawQR(el, text) {
    try {
      const q = qrcode(0, "M");
      q.addData(text);
      q.make();
      const n = q.getModuleCount();
      let d = "";
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 3} ${r + 3}h1v1h-1z`;
      const svg = document.createElementNS(NS, "svg");
      svg.setAttribute("viewBox", `0 0 ${n + 6} ${n + 6}`);
      svg.setAttribute("shape-rendering", "crispEdges");
      svg.setAttribute("role", "img");
      svg.setAttribute("aria-label", "QR code with the secure invite link");
      const bg = document.createElementNS(NS, "rect");
      bg.setAttribute("width", n + 6);
      bg.setAttribute("height", n + 6);
      bg.setAttribute("fill", "#fff");
      const p = document.createElementNS(NS, "path");
      p.setAttribute("d", d);
      p.setAttribute("fill", "#0f201b");
      svg.append(bg, p);
      el.replaceChildren(svg);
      el.parentElement.hidden = false;
    } catch {
      el.parentElement.hidden = true;
    }
  }
  function leave(msg, forever) {
    const c = S.ctx;
    if (c) T.leave(!!forever);
    if (S.hist) {
      S.hist = false;
      try {
        history.back();
      } catch {
      }
    }
    cleanup();
    store.set("nesh.last", "");
    history.replaceState(history.state, "", location.pathname);
    document.title = "Nesh";
    showView("home");
    closeSide();
    closeModal();
    if (msg) toast(msg, 3600);
  }
  function roomGone() {
    if (S.room) Rooms.drop(S.room);
    leave($("#room").classList.contains("active") || S.guest ? "That room has closed." : "");
  }
  function cleanup() {
    Hist.flush();
    if (S.guest) {
      clearTimeout(S.guest.emptyT);
      clearTimeout(S.guest.slowT);
    }
    clearKnocks();
    S.cfg = null;
    stopAdv();
    T.stop();
    S.ctx = null;
    for (const e of S.peers.values()) destroyPeer(e);
    S.peers.clear();
    S.forgot.clear();
    S.incoming.clear();
    S.sent = [];
    S.early = [];
    S.room = null;
    S.secret = null;
    S.guest = null;
    for (const t of S.typingT.values()) clearTimeout(t);
    S.typingT.clear();
    cancelRec(true);
    $("#typing").hidden = true;
    peerEls.clear();
    $("#people-list").replaceChildren();
    headKey = "";
    $("#messages").replaceChildren($("#empty"));
    for (const u of S.urls) URL.revokeObjectURL(u);
    S.urls.clear();
    S.blobs.clear();
    playing && playing.pause();
    playing = null;
    $("#qr").replaceChildren();
    $("#requests").replaceChildren();
    S.old = [];
    S.owed = /* @__PURE__ */ new Set();
    S.known = /* @__PURE__ */ new Set();
    S.gone = /* @__PURE__ */ new Set();
    S.rsAt.clear();
    S.tt = [];
    S.closedLog = [];
    S.clock = 0;
    S.seq = 0;
    S.duo = false;
    S.sealed = false;
    S.pair = null;
    S.banned.clear();
    clearTimeout(rkT);
    S.ident = S.eph = null;
    S.epoch = 0;
    S.rkFrom = "";
    S.rkAt = 0;
    S.mk = null;
    S.mkp.clear();
    S.pend.clear();
    S.keyEarly.clear();
    S.msgs.clear();
    S.pendRx.clear();
    S.tomb.clear();
    clearReply();
    closeMenu();
    Cr.reset();
  }
  S.hist = false;
  $("#btn-back").onclick = () => {
    if (S.hist) history.back();
    else leave();
  };
  addEventListener("popstate", () => {
    if (S.hist) {
      S.hist = false;
      if (S.ctx || S.guest) leave();
    }
  });
  $("#btn-leave").onclick = () => {
    const c = S.room;
    if (c) forgetPrompt(c, () => {
      if (S.hist) {
        S.hist = false;
        try {
          history.back();
        } catch {
        }
      }
      leave("", true);
    });
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) Hist.flush();
  });
  addEventListener("pagehide", (e) => {
    Hist.flush();
    if (!e.persisted && S.ctx) T.beacon();
  });
  function panic() {
    const c = S.ctx;
    try {
      c && T.beacon();
    } catch {
    }
    try {
      for (const e of S.peers.values()) destroyPeer(e);
    } catch {
    }
    for (const u of S.urls) URL.revokeObjectURL(u);
    if (NV) NV.vaultWipe();
    try {
      sessionStorage.clear();
    } catch {
    }
    try {
      Object.keys(localStorage).filter((k) => k.startsWith("nesh.")).forEach((k) => localStorage.removeItem(k));
    } catch {
    }
    document.body.replaceChildren();
    document.title = "";
    if (window.NeshNative && NeshNative.wipe) NeshNative.wipe();
    else location.replace("about:blank");
  }
  $("#btn-panic").onclick = panic;
  let escTimes = [];
  addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const now = Date.now();
    escTimes = escTimes.filter((t) => now - t < 1200);
    escTimes.push(now);
    if (escTimes.length >= 3 && S.ctx) panic();
  });
  function burnPrompt() {
    modal({
      title: "Burn this room?",
      body: h("p", { text: "Everyone’s chat is erased and the room is deleted from the server. This can’t be undone." }),
      actions: [{ label: "Keep room" }, { label: "Burn room", kind: "danger", fn: burn }]
    });
  }
  async function burn() {
    const c = S.ctx, peers = [...S.peers.values()];
    wipeBlobs();
    try {
      await sendTo(peers, { t: "burn" });
    } catch {
    }
    try {
      T.entomb && await T.entomb(S.tt);
    } catch {
    }
    await sleep(1400);
    try {
      await T.burn();
    } catch {
    }
    wipeBlobs();
    Rooms.drop(c.room);
    leave("Room burned. Chat and shared files are erased.");
  }
  $("#btn-burn").onclick = burnPrompt;
  function wipeBlobs() {
    const done = /* @__PURE__ */ new Set();
    for (const rec of [...S.sent || [], ...S.blobs.values()]) {
      const sk = rec.sk || rec.dk;
      if (!sk || !rec.hash || done.has(rec.hash)) continue;
      done.add(rec.hash);
      NeshBlossom.remove([.../* @__PURE__ */ new Set([...rec.servers || [], ...BL])], rec.hash, sk);
    }
    S.sent = [];
    if (S.room) wipeLedger(Ledger.take(S.room), done);
  }
  const LED_MAX_AGE = 30 * 864e5;
  const Ledger = {
    read(room) {
      try {
        const o = JSON.parse(store.get("nesh.led." + room) || "null");
        return o && Array.isArray(o.f) ? { tt: Array.isArray(o.tt) ? o.tt.filter((x) => typeof x === "string") : [], f: o.f.filter((x) => x && /^[0-9a-f]{64}$/.test(x.h) && typeof x.d === "string") } : null;
      } catch {
        return null;
      }
    },
    write(room, o) {
      if (o && o.f.length) store.set("nesh.led." + room, JSON.stringify(o));
      else store.del("nesh.led." + room);
    },
    rooms() {
      try {
        return Object.keys(localStorage).filter((k) => k.startsWith("nesh.led.")).map((k) => k.slice(9)).filter((r) => /^[A-Z0-9]{6}$/.test(r));
      } catch {
        return [];
      }
    },
    add(room, tt, file) {
      if (!room || !file || !file.h || !file.d) return;
      const o = this.read(room) || { tt: [], f: [] };
      o.tt = [.../* @__PURE__ */ new Set([...tt || [], ...o.tt])].slice(0, 6);
      if (!o.f.some((x) => x.h === file.h)) o.f.push({ h: file.h, d: file.d, t: Date.now() });
      o.f = o.f.slice(-300);
      this.write(room, o);
    },
    del(room, hash) {
      const o = this.read(room);
      if (!o) return;
      o.f = o.f.filter((x) => x.h !== hash);
      this.write(room, o);
    },
    touch(room, tt) {
      const o = this.read(room);
      if (!o) return;
      o.tt = [.../* @__PURE__ */ new Set([...tt || [], ...o.tt])].slice(0, 6);
      this.write(room, o);
    },
    take(room) {
      const o = this.read(room);
      store.del("nesh.led." + room);
      return o ? o.f : [];
    }
  };
  function wipeLedger(files, done = /* @__PURE__ */ new Set()) {
    for (const f of files) {
      if (done.has(f.h)) continue;
      done.add(f.h);
      try {
        NeshBlossom.remove(BL, f.h, fromB64(f.d));
      } catch {
      }
    }
  }
  const ttOf = async (topic) => NeshNet.hex(await NeshNet.sha("nesh/v3/burn|" + topic)).slice(0, 32);
  async function refreshTt() {
    const room = S.room;
    if (!room) return;
    try {
      const tops = [Cr.topic];
      for (const o of S.old) tops.push((await derive(room, o)).topic);
      const tt = await Promise.all(tops.map(ttOf));
      if (S.room !== room) return;
      S.tt = tt;
      Ledger.touch(room, tt);
    } catch {
    }
  }
  async function sweepBurned() {
    if (!T.burned) return;
    try {
      const want = /* @__PURE__ */ new Map();
      for (const room of Ledger.rooms()) {
        const o = Ledger.read(room);
        if (!o) {
          store.del("nesh.led." + room);
          continue;
        }
        o.f = o.f.filter((x) => Date.now() - (x.t || 0) < LED_MAX_AGE);
        Ledger.write(room, o);
        if (o.f.length) want.set(room, new Set(o.tt));
      }
      for (const r of Rooms.all()) {
        try {
          const t = await ttOf((await derive(r.room, fromB64u(r.k))).topic);
          (want.get(r.room) || want.set(r.room, /* @__PURE__ */ new Set()).get(r.room)).add(t);
        } catch {
        }
      }
      if (!want.size) return;
      const hit = await T.burned([...want.values()].flatMap((x) => [...x]));
      if (!hit.size) return;
      let files = 0, rooms = 0;
      for (const [room, tts] of want) {
        if (![...tts].some((t) => hit.has(t))) continue;
        const f = Ledger.take(room);
        wipeLedger(f);
        files += f.length;
        if (Rooms.all().some((r) => r.room === room) || S.room === room) {
          Rooms.drop(room);
          rooms++;
          if (S.room === room) {
            leave("This room was burned while you were away.");
          }
        }
      }
      if (files || rooms) toast(files ? `A room you were in was burned while you were away. ${files} shared file${files > 1 ? "s were" : " was"} erased.` : "A room you had saved was burned while you were away.", 5600);
    } catch (e) {
      console.warn("burn sweep", e);
    }
  }
  const openSide = () => {
    $("#side").classList.add("open");
    $("#scrim").classList.add("open");
  };
  const closeSide = () => {
    $("#side").classList.remove("open");
    $("#scrim").classList.remove("open");
  };
  $("#btn-side").onclick = openSide;
  $("#empty-qr").onclick = openSide;
  $("#side-close").onclick = closeSide;
  $("#scrim").onclick = closeSide;
  {
    const p2 = $("#btn-panic2");
    if (p2) p2.onclick = () => {
      closeSide();
      panic();
    };
  }
  async function copy(text, msg) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const t = document.createElement("textarea");
      t.value = text;
      document.body.appendChild(t);
      t.select();
      try {
        document.execCommand("copy");
      } catch {
      }
      t.remove();
    }
    toast(msg);
    haptic(10);
  }
  async function shareInvite() {
    const data = { title: "Join my Nesh room", text: "Join my private Nesh room", url: roomLink() };
    if (navigator.share) {
      try {
        await navigator.share(data);
        return;
      } catch (e) {
        if (e.name === "AbortError") return;
      }
    }
    copy(roomLink(), "Secure invite link copied");
  }
  $("#copy-code").onclick = () => copy(S.room, "Code copied");
  $("#copy-link").onclick = () => copy(roomLink(), "Secure invite link copied");
  $("#share-link").onclick = shareInvite;
  $("#empty-share").onclick = shareInvite;
  $("#me-name").onchange = async function() {
    const n = cleanName(this.value) || S.me.name;
    this.value = n;
    if (n === S.me.name) return;
    S.me.name = n;
    store.set("nesh.name", n);
    nameInput.value = n;
    paintMe();
    sendTo([...S.peers.values()], { t: "hi", name: n, r: 1 }).catch(() => {
    });
  };
  $("#tg-discover").onchange = function() {
    T.setDiscover(this.checked);
    toast(this.checked ? "Nearby devices can ask to join" : "Hidden from Nearby — only the link or QR works");
  };
  let stopAd = null;
  const stopAdv = () => {
    if (stopAd) {
      stopAd();
      stopAd = null;
    }
  };
  async function applyLobby(mode2) {
    stopAdv();
    S.lobbyMode = mode2;
    if (!T.lobby || !S.room || mode2 === "off") return;
    let sc = "world";
    if (mode2 === "wifi") {
      const w = await wifiCell();
      if (!w.cell) {
        toast(w.err, 4800);
        $("#sel-lobby").value = "off";
        S.lobbyMode = "off";
        return;
      }
      sc = "wifi:" + w.cell;
    }
    if (mode2 === "near") {
      const c = await geoCell();
      if (!c) {
        $("#sel-lobby").value = "off";
        S.lobbyMode = "off";
        return;
      }
      sc = `geo:${c[0]},${c[1]}`;
    }
    if (!S.room) return;
    stopAd = await T.advertise(sc, S.room, () => S.peers.size + 1);
    toast(mode2 === "world" ? "Listed worldwide. Newcomers still need your approval." : mode2 === "wifi" ? "Listed for people on your WiFi. Newcomers still need your approval." : "Listed for people near you. Newcomers still need your approval.", 3600);
  }
  $("#sel-lobby").onchange = function() {
    const v = this.value, sel = this;
    if (v === "off") return applyLobby(v);
    sel.value = "off";
    modal({
      title: "List this room publicly?",
      body: h("p", { text: "Anyone watching the lobby can see this room’s code and how many people are in it. Newcomers still need approval, but keep sensitive rooms Private." }),
      actions: [{ label: "Keep private", fn: () => {
        sel.value = "off";
        applyLobby("off");
      } }, { label: "List anyway", kind: "primary", fn: () => {
        sel.value = v;
        applyLobby(v);
      } }]
    });
  };
  $("#tg-mbox").onchange = function() {
    if (!S.room) return;
    S.keep = this.checked;
    store.set("nesh.keep." + S.room, this.checked ? "1" : "0");
    if (this.checked) {
      Hist.touch();
      toast("This room now saves chat on this device and delivers to people who are offline", 4200);
    } else {
      if (NV) NV.vaultDelRoom(S.room);
      store.del(Hist.k(S.room));
      toast("Simple mode: nothing saved on this device, nothing stored for offline people", 4200);
    }
  };
  $("#tg-sound").onchange = function() {
    S.sound = this.checked;
    store.set("nesh.sound", this.checked ? "1" : "0");
    if (S.sound) beep();
  };
  $("#tg-direct").onchange = function() {
    S.direct = this.checked;
    store.set("nesh.direct", this.checked ? "1" : "0");
    toast("Applies to new connections — rejoin to switch existing ones");
  };
  $("#tg-wan").onchange = function() {
    S.wan = this.checked;
    store.set("nesh.wan", this.checked ? "1" : "0");
    toast(this.checked ? PROXY ? "Other networks connect through a private relay — your IP stays hidden" : "A public STUN server will see your IP when you connect" : "Direct links stay on your own network");
  };
  $("#tg-strict").onchange = function() {
    S.strict = this.checked;
    store.set("nesh.strict", this.checked ? "1" : "0");
    toast(this.checked ? "The room key changes only when someone deletes the room for good" : "The room key never changes when people leave", 3600);
  };
  $("#sel-ttl").onchange = function() {
    const v = +this.value;
    if (!CFG.ttls.includes(v)) return;
    S.ttl = v;
    store.set("nesh.ttl", String(v));
    paintTtl();
    sys(v ? `You set messages to vanish after ${ttlLabel(v)}` : "You turned off vanishing messages");
    sendTo([...S.peers.values()], { t: "tmr", ttl: v }).catch(() => {
    });
  };
  $("#ttl-chip").onclick = () => {
    openSide();
    $("#sel-ttl").focus();
  };
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      S.unreadTab = 0;
      if (S.room) document.title = "Nesh";
      if (S.ctx) T.nudge(0);
    }
  });
  function pollDelay(gotMail) {
    let d;
    const ps = [...S.peers.values()];
    if (!S.net) d = 2500;
    else if (S.guest) d = gotMail ? 400 : 1200;
    else if (!ps.length) d = 3e3;
    else if (ps.every((p) => ["direct", "friend"].includes(mode(p)))) d = 5e3;
    else d = gotMail || Date.now() - S.lastAct < 1e4 ? 500 : 1500;
    if (document.hidden) d = Math.max(d, ps.length && ps.every((p) => ["direct", "friend"].includes(mode(p))) ? 2e4 : 4e3);
    return d * (0.92 + Math.random() * 0.16);
  }
  function setNet(ok) {
    if (S.net !== ok) {
      S.net = ok;
      updateStatus();
      toast(ok ? "Back online" : "Connection lost — retrying…");
    }
  }
  setInterval(() => {
    if (S.room && !document.hidden) updateStatus();
  }, 1500);
  const isOpen = (e) => !!(e && e.dc && e.dc.readyState === "open");
  const hopFor = (e) => {
    let far = null;
    for (const x of S.peers.values()) {
      if (x === e || !isOpen(x) || !x.topo) continue;
      if (x.topo.d.has(e.id)) return x;
      if (!far && x.topo.f.has(e.id)) far = x;
    }
    return far;
  };
  const mode = (e) => !S.direct ? "relay" : isOpen(e) ? "direct" : hopFor(e) ? "friend" : e.failed || Date.now() - e.since > CFG.directGrace ? "relay" : "connecting";
  const iAmInitiator = (p) => S.me.id > p.id;
  function broadcastTopo() {
    const open = [...S.peers.values()].filter(isOpen), d = open.map((e) => e.id), f = [];
    for (const p of S.peers.values()) if (!isOpen(p) && open.some((x) => x.topo && x.topo.d.has(p.id))) f.push(p.id);
    sendTo(open, { t: "topo", d, f }, { relay: false }).catch(() => {
    });
  }
  const peerName = (e) => e.name || "New device";
  function syncPeers(list) {
    const seen = /* @__PURE__ */ new Set();
    for (const p of list) {
      if (p.id === S.me.id || p.g) continue;
      seen.add(p.id);
      let e = S.peers.get(p.id);
      if (e && e.joined !== p.joined) {
        destroyPeer(e);
        S.peers.delete(p.id);
        e = null;
      }
      if (!e && S.duo && (S.peers.size >= 1 || S.banned.has(p.id))) continue;
      if (!e) {
        e = { id: p.id, name: "", joined: p.joined, pc: null, dc: null, since: Date.now(), failed: !S.direct, making: false, ignore: false, polite: S.me.id < p.id, pending: [], iceBuf: [], iceT: 0, late: !S.firstSync, greeted: false, gen: 0, tryAt: 0, tries: 0, askT: 0, lastRx: Date.now(), topo: null, pk: null, ready: false, keyAt: 0, outbox: [] };
        S.peers.set(p.id, e);
        S.forgot.delete(p.id);
        sendKey(e);
        const ke = S.keyEarly.get(p.id);
        if (ke) {
          S.keyEarly.delete(p.id);
          S.rx = S.rx.then(() => onKey(p.id, ke)).catch(() => {
          });
        }
        for (const x of S.early.splice(0)) x.from === p.id ? dispatch(x.from, x.f) : S.early.push(x);
      }
    }
    for (const [id, e] of [...S.peers]) {
      if (!seen.has(id)) {
        if (isOpen(e) && Date.now() - e.lastRx < 7e4) continue;
        if (S.pair && S.pair.id === id && !S.sealed) {
          S.pair = null;
          closeModal();
        }
        if (e.name) sys(`${e.name} left`);
        destroyPeer(e);
        S.peers.delete(id);
        hideTyping(id);
        if (e.ready && (IS_PHP || S.forgot.delete(id))) scheduleRekey();
      }
    }
    for (const gid of [...S.knocks.keys()]) if (!list.some((p) => p.id === gid && p.g)) dropKnock(gid);
    S.firstSync = false;
    updateEmpty();
    updateStatus();
  }
  function destroyPeer(e) {
    clearTimeout(e.iceT);
    try {
      e.dc && (e.dc.onclose = e.dc.onmessage = e.dc.onopen = null, e.dc.close());
    } catch {
    }
    try {
      e.pc && e.pc.close();
    } catch {
    }
    e.pc = e.dc = null;
  }
  function ensurePC(e) {
    if (e.pc) return e.pc;
    const pc = new RTCPeerConnection({ iceServers: S.wan ? CFG.stun : [], iceCandidatePoolSize: PROXY ? 0 : 2 });
    e.pc = pc;
    const flush = () => {
      const d = e.iceBuf.splice(0);
      if (d.length) relaySend([e.id], { t: "sig", k: "ice", d, g: e.gen }).catch(() => {
      });
    };
    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        if (!candOk(ev.candidate.candidate)) return;
        e.iceBuf.push(hideRaddr(ev.candidate.toJSON()));
        clearTimeout(e.iceT);
        e.iceT = setTimeout(flush, 40);
      } else {
        clearTimeout(e.iceT);
        flush();
      }
    };
    pc.onnegotiationneeded = async () => {
      try {
        e.making = true;
        const offer = await pc.createOffer();
        if (pc.signalingState !== "stable") return;
        await pc.setLocalDescription(offer);
        await relaySend([e.id], { t: "sig", k: "offer", d: cleanDesc(pc.localDescription.toJSON()), g: e.gen });
      } catch (err) {
        console.warn("offer", err);
      } finally {
        e.making = false;
      }
    };
    pc.ondatachannel = (ev) => bindDC(e, ev.channel);
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed") e.failed = true;
      else if (pc.connectionState === "connected") {
        e.failed = false;
        e.tries = 0;
      }
      updateStatus();
    };
    return pc;
  }
  function startConnect(e) {
    if (S.block && S.block.has(e.id)) return;
    if (!isOpen(e) && [...S.peers.values()].filter((x) => x !== e && (isOpen(x) || x.pc)).length >= 16) return;
    e.gen++;
    e.tries++;
    e.tryAt = Date.now();
    e.pending = [];
    e.iceBuf = [];
    e.making = false;
    e.ignore = false;
    if (e.pc || e.dc) destroyPeer(e);
    try {
      const pc = ensurePC(e);
      bindDC(e, pc.createDataChannel("nesh", { ordered: true }));
    } catch (err) {
      console.warn("webrtc unavailable → relay only", err);
      e.failed = true;
    }
  }
  function bindDC(e, dc) {
    e.dc = dc;
    dc.binaryType = "arraybuffer";
    dc.bufferedAmountLowThreshold = 512 * 1024;
    dc.onopen = () => {
      e.lastRx = Date.now();
      e.failed = false;
      updateStatus();
      T.nudge(800);
      broadcastTopo();
    };
    dc.onclose = () => {
      updateStatus();
      broadcastTopo();
    };
    dc.onmessage = (ev) => {
      if (ev.data instanceof ArrayBuffer) S.rx = S.rx.then(() => receive(e.id, new Uint8Array(ev.data))).catch(() => {
      });
    };
  }
  async function handleSig(e, m) {
    if (!S.direct || S.block && S.block.has(e.id)) return;
    const g = +m.g || 0;
    try {
      if (m.k === "again") {
        if (iAmInitiator(e) && !isOpen(e) && Date.now() - e.tryAt > 3e3) startConnect(e);
        return;
      }
      if (m.k === "offer") {
        if (g < e.gen) return;
        if (g > e.gen) {
          destroyPeer(e);
          e.gen = g;
          e.pending = [];
          e.iceBuf = [];
          e.making = false;
          e.ignore = false;
        }
        e.tryAt = Date.now();
        const pc = ensurePC(e);
        const collision = e.making || pc.signalingState !== "stable";
        e.ignore = !e.polite && collision;
        if (e.ignore) return;
        await pc.setRemoteDescription(m.d);
        await flushIce(e);
        await pc.setLocalDescription(await pc.createAnswer());
        await relaySend([e.id], { t: "sig", k: "answer", d: cleanDesc(pc.localDescription.toJSON()), g: e.gen });
      } else if (m.k === "answer") {
        if (g === e.gen && e.pc && e.pc.signalingState === "have-local-offer") {
          await e.pc.setRemoteDescription(m.d);
          await flushIce(e);
        }
      } else if (m.k === "ice" && Array.isArray(m.d)) {
        if (e.ignore || g !== e.gen) return;
        for (const c of m.d) {
          if (!c || typeof c.candidate !== "string" || !candOk(c.candidate)) continue;
          if (e.pc && e.pc.remoteDescription) {
            try {
              await e.pc.addIceCandidate(c);
            } catch {
            }
          } else e.pending.push(c);
        }
      }
    } catch (err) {
      console.warn("signal fail", m.k, err);
    }
  }
  async function flushIce(e) {
    for (const c of e.pending.splice(0)) {
      try {
        await e.pc.addIceCandidate(c);
      } catch {
      }
    }
  }
  async function sendKey(e, r = 0) {
    if (!S.ctx || !S.ident || !S.eph || e.ready && !r) return;
    e.keyAt = Date.now();
    try {
      const msg = keyMsg(S.room, S.me.id, e.id, S.me.joined, S.eph.pub);
      const o = { t: "key", k: toB64(S.ident.pub), e: toB64(S.eph.pub), j: S.me.joined, s: toB64(await S.ident.sign(msg)), r };
      await post([e.id], "relay", toB64(await Cr.seal(0, enc.encode(JSON.stringify(o)), true, null)));
    } catch {
    }
  }
  async function onKey(from, o) {
    if (!o || typeof o.k !== "string" || typeof o.e !== "string" || typeof o.s !== "string" || !S.eph) return;
    const e = S.peers.get(from);
    if (!e) {
      if (S.keyEarly.size < 24) S.keyEarly.set(from, o);
      return;
    }
    if (e.ready) {
      if (!o.r) sendKey(e, 1);
      return;
    }
    let k, eph, sig;
    try {
      k = fromB64(o.k);
      eph = fromB64(o.e);
      sig = fromB64(o.s);
    } catch {
      return;
    }
    if (k.length !== 65 || eph.length !== 65 || +o.j !== e.joined) return;
    if (await NeshNet.idOf(k) !== from) return;
    if (!await NeshNet.verify(k, sig, keyMsg(S.room, from, S.me.id, e.joined, eph))) return;
    if (e.ready || S.peers.get(from) !== e || !S.eph) return;
    e.pk = await pairSecret(S.eph.priv, eph, S.room, S.me.id, from);
    e.ready = true;
    e.idpub = k;
    if (!S.known.has(from) && S.known.size < 60) {
      S.known.add(from);
      saveRs();
    }
    if (!o.r) sendKey(e, 1);
    await onReady(e);
  }
  async function onReady(e) {
    if (S.direct && iAmInitiator(e)) startConnect(e);
    sendTo([e], { t: "hi", name: S.me.name }).catch(() => {
    });
    for (const q2 of e.outbox.splice(0)) sendTo([e], q2.obj, q2.opts).catch(() => {
    });
    const q = S.pend.get(e.id);
    if (q) {
      S.pend.delete(e.id);
      for (const u of q) await receive(e.id, u);
    }
    updateStatus();
    duoPair(e);
  }
  async function duoPair(e) {
    if (!S.duo || S.sealed || !S.ctx || !e.idpub || S.pair && S.pair.id === e.id) return;
    const [x, y] = S.me.id < e.id ? [S.ident.pub, e.idpub] : [e.idpub, S.ident.pub];
    const sas = await sasOf(x, y);
    if (!S.ctx || S.peers.get(e.id) !== e) return;
    const approver = S.me.joined < e.joined || S.me.joined === e.joined && S.me.id < e.id;
    S.pair = { id: e.id, sas, approver, ok: false };
    pairModal(e);
  }
  function pairModal(e) {
    const p = S.pair;
    if (!p) return;
    if (p.approver) modal({
      title: "Is this your partner?",
      keep: true,
      body: [h("p", { text: `${peerName(e)} opened your invite. Ask them to read out the emoji on their screen. Only tap Yes if they match these.` }), sealRow(p.sas)],
      actions: [{ label: "Not them", kind: "danger", fn: () => pairNo(e) }, { label: "Yes, that’s them", kind: "primary", fn: () => pairYes(e) }]
    });
    else modal({ title: "Confirm it’s you", body: [h("p", { text: "Your partner will compare these emoji with theirs and let you in. Make sure they match what you read out." }), sealRow(p.sas)], actions: [{ label: "Leave", fn: () => leave() }] });
  }
  async function pairYes(e) {
    if (!S.pair || S.pair.id !== e.id) return;
    S.pair.ok = true;
    try {
      await sendTo([e], { t: "pair", ok: 1 });
    } catch {
    }
    await sleep(300);
    if (S.ctx && S.duo && !S.sealed && S.peers.get(e.id) === e) rekeyNow();
  }
  async function pairNo(e) {
    S.pair = null;
    S.banned.add(e.id);
    try {
      await sendTo([e], { t: "pair", ok: 0 });
    } catch {
    }
    await sleep(500);
    destroyPeer(e);
    S.peers.delete(e.id);
    updateStatus();
    updateEmpty();
    await applyRekey(rnd(32), S.epoch + 1, S.me.id, false);
  }
  function onPair(from, e, m) {
    const p = S.pair;
    if (!S.duo || S.sealed || !p || p.id !== from || p.approver) return;
    if (m.ok === 1) {
      p.ok = true;
      closeModal();
      toast("Confirmed. Sealing the room…", 2500);
    } else {
      Rooms.drop(S.room);
      leave("Your partner didn’t recognise this invite.");
    }
  }
  setInterval(() => {
    if (!S.ctx || S.guest) return;
    const now = Date.now();
    for (const e of S.peers.values()) if (!e.ready && now - e.keyAt > 3500) sendKey(e);
  }, 1500);
  let rkT = 0;
  function scheduleRekey(delay = 15e3) {
    if (!S.strict || S.duo || !S.ctx || S.guest) return;
    const ep = S.epoch;
    clearTimeout(rkT);
    rkT = setTimeout(async () => {
      if (!S.strict || !S.ctx || S.guest || S.epoch !== ep) return;
      const ids = [S.me.id, ...[...S.peers.values()].filter((e) => e.ready).map((e) => e.id)].sort();
      if (ids[0] === S.me.id) await rekeyNow();
      else scheduleRekey(2e4);
    }, delay);
  }
  async function dailyRekey() {
    if (!S.strict || S.duo || !S.ctx || S.guest || !S.me || !S.secret || Date.now() - S.me.joined < 12e4 || Date.now() - S.rkAt < 864e5) return;
    const ready = [...S.peers.values()].filter((e) => e.ready);
    if (!ready.length) return;
    if ([S.me.id, ...ready.map((e) => e.id)].sort()[0] === S.me.id) await rekeyNow("🔑 Daily key refresh. Older invite links no longer work — share the new link or QR code.");
  }
  setInterval(() => {
    dailyRekey().catch(() => {
    });
  }, 3e5);
  async function rekeyNow(note2 = "") {
    const secret = rnd(32), ep = S.epoch + 1, wire = { t: "rk", s: toB64(secret), ep };
    await applyRekey(secret, ep, S.me.id, true, note2);
    for (const d of [0, 3e3, 8e3]) setTimeout(() => {
      if (S.ctx && S.epoch === ep) sendTo([...S.peers.values()].filter((e) => e.ready), wire).catch(() => {
      });
    }, d);
  }
  async function applyRekey(secret, ep, from, seal = true, note2 = "") {
    if (!S.room || S.secret && toB64(S.secret) === toB64(secret)) return;
    const prev = S.secret;
    await Cr.setup(S.room, secret, true);
    S.secret = secret;
    S.epoch = ep;
    S.rkFrom = from;
    S.rkAt = Date.now();
    if (prev) {
      S.old.unshift(prev);
      S.old.length = Math.min(S.old.length, 4);
    }
    S.owed = new Set([...S.known].filter((id) => id !== S.me.id && !S.banned.has(id) && !S.gone.has(id)));
    saveRs();
    armRescue();
    refreshTt();
    T.retopic(Cr.topic, Cr.wire);
    if (S.duo && seal) S.sealed = true;
    Rooms.save(S.room, toB64u(secret), S.duo ? S.sealed ? 2 : 1 : 0);
    $("#safety").replaceChildren(sealRow(Cr.fp));
    drawQR($("#qr"), roomLink());
    paintDuo();
    updateEmpty();
    sys(note2 || (S.duo ? S.sealed ? "🔒 Sealed. Only the two of you are in this room now." : "🔑 Invite reset. Share the new link or QR code." : "🔑 The room key changed. Old invite links no longer work — share the new link or QR code."));
  }
  const RS_AGE = 24 * 36e5;
  function saveRs() {
    if (!S.room || !S.secret) return;
    store.sset("nesh.rs." + S.room, { t: Date.now(), ep: S.epoch, at: S.rkAt, cur: toB64(S.secret), old: S.old.map(toB64), owed: [...S.owed].slice(0, 60), known: [...S.known].slice(0, 60), gone: [...S.gone].slice(0, 60) });
  }
  function loadRs(room, secret) {
    const o = store.sget("nesh.rs." + room), ids = (a) => new Set((Array.isArray(a) ? a : []).filter((x) => typeof x === "string" && /^[A-Za-z0-9_-]{6,64}$/.test(x)).slice(0, 60));
    if (!o || o.cur !== toB64(secret) || Date.now() - o.t > RS_AGE) {
      S.old = [];
      S.owed = /* @__PURE__ */ new Set();
      S.known = /* @__PURE__ */ new Set();
      S.gone = /* @__PURE__ */ new Set();
      return;
    }
    S.old = (Array.isArray(o.old) ? o.old : []).slice(0, 4).map((x) => {
      try {
        const u = fromB64(x);
        return secOk(u) ? u : null;
      } catch {
        return null;
      }
    }).filter(Boolean);
    S.owed = ids(o.owed);
    S.known = ids(o.known);
    S.gone = ids(o.gone);
    if (Number.isInteger(o.ep) && o.ep > 0) S.epoch = o.ep;
    S.rkAt = Number.isFinite(+o.at) ? Math.min(+o.at, Date.now()) : 0;
  }
  async function armRescue() {
    if (!T.rescue || !S.room || !S.old.length) return;
    const room = S.room;
    try {
      const list = await Promise.all(S.old.map(async (o) => {
        const d = await derive(room, o);
        return { topic: d.topic, wire: d.wire };
      }));
      if (S.room === room) T.rescue(list);
    } catch {
    }
  }
  const rescueInfo = (room, from, to, ep) => enc.encode(`nesh/rescue|${room}|${from}>${to}|${ep}`);
  async function rescueKey(priv, pubRaw, info) {
    const pk = await crypto.subtle.importKey("raw", pubRaw, ECDH, false, []);
    const bits = await crypto.subtle.deriveBits({ name: "ECDH", public: pk }, priv, 256);
    const hk = await crypto.subtle.importKey("raw", bits, "HKDF", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: enc.encode("nesh/v3/rescue"), info }, hk, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  async function offerRescue(id, pub, eph, reply) {
    if (!S.ctx || S.guest || !S.secret || !S.ident || id === S.me.id) return;
    const now = Date.now(), tag = id + "|" + toB64(eph).slice(0, 16), pe = S.peers.get(id);
    if (pe && pe.ready && now - pe.lastRx < 8e3) return;
    if (now - (S.rsAt.get(tag) || 0) < 4e3) return;
    S.rsAt.set(tag, now);
    if (S.rsAt.size > 100) S.rsAt.delete(S.rsAt.keys().next().value);
    await sleep(40 + Math.random() * 500);
    if (!S.ctx || !S.secret) return;
    if (!S.owed.has(id) || S.banned.has(id) || S.gone.has(id)) {
      S.closedLog = S.closedLog.filter((t) => Date.now() - t < 3e4);
      if (S.closedLog.length >= 6) return;
      S.closedLog.push(Date.now());
      return reply({ ty: "closed" });
    }
    const ep = S.epoch, info = rescueInfo(S.room, S.me.id, id, ep), e2 = await genKP(), iv = rnd(12);
    const key = await rescueKey(e2.priv, eph, info);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: info }, key, S.secret));
    const sig = await S.ident.sign(concat(enc.encode(`nesh/rescue-sig|${S.room}|${S.me.id}|${id}|${ep}|`), e2.pub, iv, ct));
    reply({ ty: "rescue", p: { ep, e: toB64(e2.pub), iv: toB64(iv), ct: toB64(ct), k: toB64(S.ident.pub), s: toB64(sig) } });
  }
  async function onRescue(from, p) {
    if (!S.ctx || S.guest || !S.eph || !S.room || !p || typeof from !== "string" || !S.known.has(from) || S.gone.has(from)) return;
    let k, e, iv, ct, sig;
    const ep = p.ep;
    try {
      k = fromB64(p.k);
      e = fromB64(p.e);
      iv = fromB64(p.iv);
      ct = fromB64(p.ct);
      sig = fromB64(p.s);
    } catch {
      return;
    }
    if (!Number.isInteger(ep) || ep <= S.epoch || k.length !== 65 || e.length !== 65 || iv.length !== 12 || ct.length !== 48 && ct.length !== 32) return;
    if (await NeshNet.idOf(k) !== from) return;
    if (!await NeshNet.verify(k, sig, concat(enc.encode(`nesh/rescue-sig|${S.room}|${from}|${S.me.id}|${ep}|`), e, iv, ct))) return;
    let secret;
    const info = rescueInfo(S.room, from, S.me.id, ep);
    try {
      secret = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: info }, await rescueKey(S.eph.priv, e, info), ct));
    } catch {
      return;
    }
    if (!secOk(secret) || !S.ctx || ep <= S.epoch) return;
    if (S.pair && !S.pair.ok) {
      S.pair.ok = true;
      closeModal();
    }
    await applyRekey(secret, ep, from, true, "🔑 You’re back in. The room key changed while you were away.");
    toast("Back in the room", 2600);
    haptic([10, 30, 10]);
  }
  function onClosed() {
    if (!S.ctx || S.guest || !S.room || S.known.size || [...S.peers.values()].some((e) => e.ready)) return;
    const code = S.room, duo = S.duo;
    if (duo) Rooms.drop(code);
    leave();
    if (duo) modal({ title: "This room is closed", body: h("p", { text: "It was a private room for two people and both places are taken, so this invite link no longer works. If you were meant to join, ask for a fresh invite." }), actions: [{ label: "Back", kind: "primary" }] });
    else modal({ title: "This invite link is out of date", body: h("p", { text: "The room’s key changed after this link was made, so it can’t open the room any more. Ask to join and someone inside only needs to tap Allow." }), actions: [{ label: "Back" }, { label: "Ask to join", kind: "primary", fn: () => knock(code) }] });
  }
  setInterval(() => {
    if (!S.ctx || S.guest || !S.direct) return;
    const now = Date.now();
    for (const e of S.peers.values()) {
      if (!e.ready || isOpen(e) || S.block && S.block.has(e.id)) continue;
      if (iAmInitiator(e)) {
        if (now - e.tryAt > Math.min(6e3 + e.tries * 3500, 28e3)) startConnect(e);
      } else if (now - e.since > 7e3 && now - e.askT > 9e3 && !e.pc) {
        e.askT = now;
        relaySend([e.id], { t: "sig", k: "again", g: e.gen }).catch(() => {
        });
      } else if (e.pc && e.tryAt && now - e.tryAt > 16e3) {
        destroyPeer(e);
        e.askT = now;
        relaySend([e.id], { t: "sig", k: "again", g: e.gen }).catch(() => {
        });
      }
    }
    updateStatus();
  }, 2500);
  setInterval(() => {
    if (!S.ctx || S.guest) return;
    const open = [...S.peers.values()].filter(isOpen);
    if (open.length) sendTo(open, { t: "ping" }, { relay: false }).catch(() => {
    });
  }, 15e3);
  async function sendTo(list, obj, { relay = true } = {}) {
    if (!list.length) return;
    const body = enc.encode(JSON.stringify(obj)), via = [];
    for (const e of list) {
      if (!e.ready) {
        if (e.outbox.length < 30) e.outbox.push({ obj, opts: { relay } });
        continue;
      }
      const frame = await Cr.seal(0, body, true, e);
      if (isOpen(e)) {
        try {
          e.dc.send(frame);
          continue;
        } catch {
        }
      }
      const hop = S.direct && hopFor(e);
      if (hop && hop.ready) {
        try {
          hop.dc.send(await wrapFor(hop, e, frame));
          continue;
        } catch {
        }
      }
      if (relay) via.push([e.id, frame]);
    }
    S.lastAct = Date.now();
    if (via.length) {
      const r = await Promise.allSettled(via.map(([id, fr]) => post([id], "relay", toB64(fr))));
      if (r.every((x) => x.status === "rejected")) throw r[0].reason;
    }
  }
  const wrapFor = (hop, t, frame, ttl = 3, orig = S.ctx.id) => {
    const o = enc.encode(orig), id = enc.encode(t.id);
    return Cr.seal(2, concat(Uint8Array.of(ttl, o.length), o, Uint8Array.of(id.length), id, frame), false, hop);
  };
  async function onFwdOut(from, body) {
    const ttl = body[0], ol = body[1], orig = dec.decode(body.subarray(2, 2 + ol)), n = body[2 + ol], to = dec.decode(body.subarray(3 + ol, 3 + ol + n)), inner = body.slice(3 + ol + n);
    if (inner.length > 6e4) return;
    if (to === S.ctx.id) return receive(orig, inner, true);
    const t = S.peers.get(to);
    if (!t || !t.ready) return;
    if (isOpen(t)) {
      try {
        t.dc.send(await Cr.seal(3, concat(Uint8Array.of(ol), enc.encode(orig), inner), false, t));
      } catch {
      }
      return;
    }
    if (ttl > 0) {
      const hop = hopFor(t);
      if (hop && hop.id !== from && isOpen(hop)) {
        try {
          hop.dc.send(await wrapFor(hop, t, inner, ttl - 1, orig));
        } catch {
        }
      }
    }
  }
  async function onFwdIn(body) {
    const n = body[0], orig = dec.decode(body.subarray(1, 1 + n));
    await receive(orig, body.slice(1 + n), true);
  }
  async function deliver(e, kind, body) {
    let dcx = e.dc, hop = null;
    if (!isOpen(e)) {
      hop = hopFor(e);
      if (!hop) throw new Error("unreachable");
      dcx = hop.dc;
    }
    const inner = await Cr.seal(kind, body, false, e), out = hop ? await wrapFor(hop, e, inner) : inner;
    if (dcx.bufferedAmount > 2097152) {
      const t0 = Date.now();
      while (dcx.bufferedAmount > 1048576) {
        if (dcx.readyState !== "open") throw new Error("closed");
        if (Date.now() - t0 > 3e4) throw new Error("stalled");
        await new Promise((r) => {
          let done = false;
          const fin = () => {
            if (done) return;
            done = true;
            dcx.removeEventListener("bufferedamountlow", fin);
            r();
          };
          dcx.addEventListener("bufferedamountlow", fin);
          setTimeout(fin, 60);
        });
      }
    }
    if (dcx.readyState !== "open") throw new Error("closed");
    dcx.send(out);
  }
  const sendAll = (obj, o) => sendTo([...S.peers.values()], obj, o);
  async function onEnvelope(m) {
    if (!m || typeof m !== "object") return;
    if (m.type === "relay" && typeof m.payload === "string") {
      let u;
      try {
        u = fromB64(m.payload);
      } catch {
        return;
      }
      return receive(m.from, u);
    }
    if (m.type === "knock") return onKnock(m.from, m.payload);
    if (m.type === "kpub") return onKpub(m.from, m.payload);
    if (m.type === "grant") return onGrant(m.from, m.payload);
    if (m.type === "deny") return onDeny(m.from, m.payload);
    if (m.type === "rescue") return onRescue(m.from, m.payload);
    if (m.type === "closed") return onClosed(m.from);
  }
  async function receive(from, u8, nested = false) {
    if (!Cr.key || !S.ctx || !u8.length) return;
    if (nested && u8[0] !== 1) return;
    const e = S.peers.get(from);
    if (u8[0] === 1 && !(e && e.pk)) {
      if (!nested && S.pend.size < 30) {
        let q = S.pend.get(from);
        if (!q) S.pend.set(from, q = []);
        if (q.length < 40) q.push(u8);
      }
      return;
    }
    const f = await Cr.open(u8, from, e);
    if (!f) {
      if (u8[0] === 0) {
        S.bad++;
        if (S.bad >= 3 && !S.good) keyWarn();
      }
      return;
    }
    if (f.dup) return;
    S.good++;
    if (f.mode === 0) {
      if (f.kind !== 0) return;
      let o;
      try {
        o = JSON.parse(dec.decode(f.body));
      } catch {
        return;
      }
      if (o && o.t === "key") await onKey(from, o);
      return;
    }
    if (f.kind === 2) return nested ? void 0 : onFwdOut(from, f.body);
    if (f.kind === 3) return nested ? void 0 : onFwdIn(f.body);
    dispatch(from, f);
  }
  let warned = false;
  function keyWarn() {
    if (warned) return;
    warned = true;
    toast("Can’t read messages — this room’s key doesn’t match. Ask for a fresh invite link.", 6e3);
  }
  function dispatch(from, f) {
    const e = S.peers.get(from);
    if (!e) {
      if (S.early.length < 40) S.early.push({ from, f });
      return;
    }
    S.lastAct = Date.now();
    e.lastRx = Date.now();
    if (f.kind === 1) return onBinary(from, f.body);
    let o;
    try {
      o = JSON.parse(dec.decode(f.body));
    } catch {
      return;
    }
    if (!o || typeof o !== "object") return;
    if (o.t === "sig") return handleSig(e, o);
    onApp(from, e, o);
  }
  function onApp(from, e, m) {
    switch (m.t) {
      case "hi": {
        const n = cleanName(m.name) || "Guest";
        const first = !e.name;
        e.name = n;
        if (!m.r && !e.greeted) {
          e.greeted = true;
          sendTo([e], { t: "hi", name: S.me.name, r: 1 }).catch(() => {
          });
        }
        if (S.cfg && !e.cfgSent) {
          e.cfgSent = true;
          sendTo([e], { t: "cfg", c: S.cfg }).catch(() => {
          });
        }
        {
          const b = window.NeshUI && window.NeshUI.bg();
          if (b && b.id !== "default") sendTo([e], { t: "bg", id: b.id, v: b.v }).catch(() => {
          });
        }
        updateStatus();
        updateEmpty();
        ackResend(from);
        break;
      }
      case "cfg":
        onCfg(from, e, m.c);
        break;
      case "pair":
        onPair(from, e, m);
        break;
      case "kdn": {
        if (typeof m.g !== "string") return;
        for (const k of [...S.votes.keys()]) if (k.endsWith("|" + m.g)) S.votes.delete(k);
        dropKnock(m.g);
        if (m.ok) sys(`${peerName(e)} let a new device in`);
        break;
      }
      case "kreq": {
        const c = CF();
        if (typeof m.g !== "string" || !eligible() || S.votes.size >= 6) return;
        S.votes.set(from + "|" + m.g, { from, g: m.g, n: peerName(e) });
        renderKnocks();
        notify();
        haptic([20, 40, 20]);
        break;
      }
      case "kvote": {
        const q = S.quorum.get(m.g);
        if (!q || !q.ask.has(from)) return;
        if (m.ok) q.done(true);
        else {
          q.rej.add(from);
          if (q.rej.size >= q.ask.size) {
            toast("The second approver said no", 3600);
            q.done(false);
          }
        }
        break;
      }
      case "chat": {
        if (typeof m.text !== "string") return;
        hideTyping(from);
        const mid = typeof m.mid === "string" && MID_RE.test(m.mid) ? m.mid : rid(12);
        if (S.msgs.has(mid) || S.tomb.get(mid) === from) break;
        addChat({ whoId: from, who: peerName(e), text: m.text.slice(0, 4e3), me: false, ts: stamp(m.ts), ttl: CFG.ttls.includes(m.ttl) ? m.ttl : S.ttl, mid, rp: cleanRp(m.rp) });
        notify();
        break;
      }
      case "ack": {
        if (!Array.isArray(m.m) || m.s !== 1 && m.s !== 2) return;
        for (const id of m.m.slice(0, 40)) {
          if (typeof id !== "string" || !MID_RE.test(id)) continue;
          const o = S.msgs.get(id);
          if (o && o.me && o.kind === "c") markRc(o, from, m.s);
        }
        break;
      }
      case "del": {
        if (typeof m.mid !== "string" || !MID_RE.test(m.mid)) return;
        applyDel(m.mid, from);
        break;
      }
      case "rx": {
        if (typeof m.mid !== "string" || !MID_RE.test(m.mid) || !(m.e === "" || RX.includes(m.e))) return;
        applyRx(m.mid, from, m.e, stamp(m.ts));
        break;
      }
      case "typing":
        m.s === 0 ? hideTyping(from) : showTyping(from);
        break;
      case "bf":
        startBlob(from, e, m);
        break;
      case "br":
        readyBlob(from, e, m);
        break;
      case "topo": {
        const set = (a) => new Set((Array.isArray(a) ? a : []).filter((x) => typeof x === "string").slice(0, 60)), before = e.topo ? [...e.topo.d].join() : "";
        e.topo = { d: set(m.d), f: set(m.f) };
        if ([...e.topo.d].join() !== before) broadcastTopo();
        updateStatus();
        break;
      }
      case "ping":
        break;
      case "bg":
        onBg(e, m);
        break;
      case "tmr":
        if (CFG.ttls.includes(m.ttl)) {
          S.ttl = m.ttl;
          paintTtl();
          sys(m.ttl ? `${peerName(e)} set messages to vanish after ${ttlLabel(m.ttl)}` : `${peerName(e)} turned off vanishing messages`);
        }
        break;
      case "rk": {
        if (typeof m.s !== "string" || !Number.isInteger(m.ep)) return;
        if (!(m.ep > S.epoch || m.ep === S.epoch && S.rkFrom && from < S.rkFrom)) return;
        let sec;
        try {
          sec = fromB64(m.s);
        } catch {
          return;
        }
        if (!secOk(sec)) return;
        applyRekey(sec, m.ep, from);
        break;
      }
      case "burn":
        wipeBlobs();
        if (S.room) Rooms.drop(S.room);
        leave(`${peerName(e)} burned the room.`);
        break;
      case "fmeta":
        startIncoming(from, e, m);
        break;
      case "fend":
        finishIncoming(m.tid);
        break;
      case "bx":
        dropBlob(from, m.tid);
        break;
    }
  }
  function onBinary(from, body) {
    if (body.length < 16) return;
    let tid = "";
    for (let i = 0; i < 12; i++) tid += String.fromCharCode(body[i]);
    const t = S.incoming.get(tid);
    if (!t || t.from !== from) return;
    addPart(t, new DataView(body.buffer, body.byteOffset).getUint32(12), body.slice(16));
  }
  async function knock(code) {
    code = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (code.length !== 6) return toast("Enter the 6-character code");
    cleanup();
    try {
      if (!await T.exists(code)) return toast("Room not found — check the code", 3500);
      const id = "p" + rid(15), kp = await genKP();
      await iceWait();
      const d = await T.join({ code, id, guest: true });
      S.ctx = { room: code, id };
      S.net = true;
      S.guest = { room: code, id, kp, knocked: /* @__PURE__ */ new Set(), answers: /* @__PURE__ */ new Map(), name: myName() };
      S.guest.emptyT = setTimeout(() => {
        const g = S.guest;
        if (g && !g.knocked.size) guestModal("empty");
      }, IS_PHP ? 1800 : 25e3);
      guestModal();
      S.guest.slowT = setTimeout(() => {
        const g = S.guest;
        if (g && !g.answers.size && g.knocked.size) guestModal("slow");
      }, 22e3);
      guestPeers(d.peers);
      T.start();
    } catch (e) {
      S.ctx = null;
      S.guest = null;
      toast(e.message || "Server unreachable", 4500);
    }
  }
  function guestPeers(list) {
    const g = S.guest;
    if (!g) return;
    const ids = list.filter((p) => !p.g && p.id !== g.id).map((p) => p.id).filter((id) => !g.knocked.has(id));
    if (!ids.length) return;
    clearTimeout(g.emptyT);
    ids.forEach((id) => g.knocked.add(id));
    post(ids, "knock", { pub: toB64(g.kp.pub) }).catch(() => {
    });
    guestModal();
  }
  function guestModal(state) {
    const g = S.guest;
    if (!g) return;
    const cancel = { label: "Cancel", fn: () => leave() };
    if (state === "empty") return modal({ title: `Room ${g.room} is empty`, body: h("p", { text: "Nobody is inside right now, so there’s no one to let you in. Ask them to open the room, or use their invite link." }), actions: [{ label: "Back", kind: "primary", fn: () => leave() }] });
    if (state === "slow") return modal({ title: `Asking to join ${g.room}`, body: [h("div", { class: "wait" }, h("span", { class: "radar" }, h("i"), h("i"), h("i")), h("p", { text: "Still waiting. This room lets people in one at a time, so someone may be away. Keep this open; it continues as soon as somebody answers." }))], actions: [{ ...cancel, keep: false }] });
    if (state === "closed") return modal({ title: "Private two-person room", body: h("p", { text: "This room is only for two people and can’t take anyone else." }), actions: [{ label: "Back", kind: "primary", fn: () => leave() }] });
    if (state === "denied") return modal({ title: "Request declined", body: h("p", { text: "Someone in the room chose not to let this device in." }), actions: [{ label: "Back", kind: "primary", fn: () => leave() }] });
    if (!g.answers.size) return modal({ title: `Asking to join ${g.room}`, body: [h("div", { class: "wait" }, h("span", { class: "radar" }, h("i"), h("i"), h("i")), h("p", { text: "Waiting for someone inside to respond…" }))], actions: [{ ...cancel, keep: false }] });
    const many = g.answers.size > 1;
    modal({
      title: "Check these emoji together",
      body: [...[...g.answers.values()].map((a) => sealRow(a.sas)), h("p", { text: (many ? "Each row belongs to a different person inside. " : "") + "Show this screen to someone in the room. They only let you in if the emoji on their screen match yours exactly. That proves nobody in the middle — not a relay, not a server — is listening." })],
      actions: [cancel]
    });
  }
  async function onKpub(from, p) {
    const g = S.guest;
    if (!g || !p || typeof p.pub !== "string" || g.answers.has(from) || g.answers.size >= 4) return;
    let pub;
    try {
      pub = fromB64(p.pub);
    } catch {
      return;
    }
    if (pub.length !== 65) return;
    g.answers.set(from, { pub, sas: await sasOf(g.kp.pub, pub) });
    guestModal();
  }
  async function onGrant(from, p) {
    const g = S.guest, a = g && g.answers.get(from);
    if (!a || !p) return;
    try {
      const key = await pairKey(g.kp.priv, a.pub);
      const secret = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(p.iv), additionalData: enc.encode(`${g.room}|${g.id}|${from}`) }, key, fromB64(p.ct)));
      if (!secOk(secret)) throw new Error("bad key");
      const { room, id } = g;
      S.guest = null;
      await joinRoom(room, secret);
    } catch {
      toast("The invitation could not be verified. Try again.", 4e3);
      leave();
    }
  }
  function onDeny(from, p) {
    const g = S.guest;
    if (g && p && p.d) {
      clearTimeout(g.emptyT);
      clearTimeout(g.slowT);
      return guestModal("closed");
    }
    if (g && g.answers.delete(from)) {
      if (g.answers.size) guestModal();
      else guestModal("denied");
    }
  }
  const DEF_CFG = { v: 0, ap: "auto", q: 0, by: "" };
  const AP_LABEL = { auto: "one person at a time", all: "everyone", lock: "nobody (locked)" };
  const CF = () => S.cfg || DEF_CFG;
  const eligible = () => !S.duo && CF().ap !== "lock";
  const approverPeers = () => eligible() ? [...S.peers.values()].filter((e) => e.ready) : [];
  function cleanCfg(c) {
    if (!c || typeof c !== "object") return null;
    const v = +c.v;
    if (!Number.isInteger(v) || v < 1 || v > 1e9) return null;
    return { v, ap: ["auto", "all", "lock"].includes(c.ap) ? c.ap : "auto", q: c.q ? 1 : 0, by: "" };
  }
  function loadCfg(code) {
    try {
      return cleanCfg(JSON.parse(store.get("nesh.cfg." + code) || "null"));
    } catch {
      return null;
    }
  }
  const saveCfg = () => {
    if (S.room && S.cfg) store.set("nesh.cfg." + S.room, JSON.stringify({ v: S.cfg.v, ap: S.cfg.ap, q: S.cfg.q }));
  };
  function cfgNote(prev, nw) {
    const out = [], was = prev || DEF_CFG;
    if (was.ap !== nw.ap) out.push(`new people are let in by ${AP_LABEL[nw.ap]}`);
    if (was.q !== nw.q) out.push(nw.q ? "a second person must agree" : "a second agreement is no longer needed");
    return out.join("; ");
  }
  function applyCfg(nw, who) {
    const prev = S.cfg;
    S.cfg = nw;
    saveCfg();
    const note2 = who ? cfgNote(prev, nw) : "";
    if (note2) sys(`${who} changed the room rules — ${note2}`);
    if (!eligible()) for (const k of [...S.knocks.values()]) dropKnock(k.id);
    paintCfg();
    renderKnocks();
  }
  function onCfg(from, e, raw) {
    const nw = cleanCfg(raw);
    if (!nw) return;
    nw.by = from;
    const cur = S.cfg;
    if (cur && !(nw.v > cur.v || nw.v === cur.v && nw.by < cur.by && (nw.ap !== cur.ap || nw.q !== cur.q))) return;
    applyCfg(nw, cur ? peerName(e) : "");
  }
  function onBg(e, m) {
    const U = window.NeshUI;
    if (!U || typeof m.id !== "string" || !Number.isFinite(m.v)) return;
    if (U.remote(m.id, m.v)) sys(`${peerName(e)} changed the chat background to ${U.name(m.id)}`);
  }
  window.NeshApp = { sendBg: (id, v) => sendAll({ t: "bg", id, v }).catch(() => {
  }) };
  function setCfg(patch) {
    const cur = CF(), nw = { ...cur, ...patch, v: (cur.v || 0) + 1, by: S.me.id };
    applyCfg(nw, "You");
    sendAll({ t: "cfg", c: nw }).catch(() => {
    });
  }
  function paintCfg() {
    if (!S.room) return;
    const c = CF();
    $$('input[name="ap"]').forEach((r) => {
      r.checked = r.value === c.ap;
    });
    $("#tg-q").checked = !!c.q;
    $("#tg-q").disabled = c.ap === "lock";
    if (c.ap === "lock" && S.lobbyMode !== "off") {
      $("#sel-lobby").value = "off";
      applyLobby("off");
    }
  }
  $$('input[name="ap"]').forEach((r) => {
    r.onchange = () => {
      if (r.checked) setCfg({ ap: r.value });
    };
  });
  $("#tg-q").onchange = function() {
    setCfg({ q: this.checked ? 1 : 0 });
  };
  function myRank() {
    if (CF().ap !== "auto") return 0;
    const list = [{ id: S.me.id, j: S.me.joined }, ...[...S.peers.values()].filter((e) => e.ready).map((e) => ({ id: e.id, j: e.joined }))];
    list.sort((x, y) => x.j - y.j || (x.id < y.id ? -1 : 1));
    return Math.max(0, list.findIndex((x) => x.id === S.me.id));
  }
  function dropKnock(id) {
    const k = S.knocks.get(id);
    if (k) {
      clearTimeout(k.timer);
      S.knocks.delete(id);
    }
    renderKnocks();
  }
  function clearKnocks() {
    for (const k of S.knocks.values()) clearTimeout(k.timer);
    S.knocks.clear();
    S.votes.clear();
    for (const q of S.quorum.values()) clearTimeout(q.t);
    S.quorum.clear();
  }
  let knockLog = [], knockWarn = 0;
  async function onKnock(from, p) {
    if (!S.room || !p || typeof p.pub !== "string" || S.knocks.has(from) || S.knocks.size >= 16) return;
    if (S.duo) {
      post([from], "deny", { d: 1 }).catch(() => {
      });
      return;
    }
    const now = Date.now();
    knockLog = knockLog.filter((t) => now - t < 6e4);
    if (knockLog.length >= 20) {
      if (now - knockWarn > 6e4) {
        knockWarn = now;
        toast("Many join requests at once — ignoring extras for a minute", 4e3);
      }
      return;
    }
    knockLog.push(now);
    let pub;
    try {
      pub = fromB64(p.pub);
    } catch {
      return;
    }
    if (pub.length !== 65) return;
    if (!eligible()) return;
    const rec = { id: from, pub, kp: null, sas: null, shown: false, timer: 0 };
    S.knocks.set(from, rec);
    rec.timer = setTimeout(() => showKnock(rec), Math.min(myRank(), 6) * 2e4);
  }
  async function showKnock(rec) {
    if (S.knocks.get(rec.id) !== rec || rec.shown) return;
    rec.kp = await genKP();
    rec.sas = await sasOf(rec.pub, rec.kp.pub);
    if (S.knocks.get(rec.id) !== rec) return;
    rec.shown = true;
    post([rec.id], "kpub", { pub: toB64(rec.kp.pub) }).catch(() => {
    });
    renderKnocks();
    notify();
    haptic([20, 40, 20]);
    if (document.hidden) toast("Someone is asking to join", 3e3);
  }
  function vote(v, ok) {
    S.votes.delete(v.from + "|" + v.g);
    renderKnocks();
    const e = S.peers.get(v.from);
    if (e) sendTo([e], { t: "kvote", g: v.g, ok }).catch(() => {
    });
  }
  function renderKnocks() {
    const box = $("#requests"), ks = [...S.knocks.values()].filter((k) => k.shown), vs = [...S.votes.values()], els = [];
    for (const k of ks.slice(0, 2)) els.push(h(
      "div",
      { class: "req", role: "alertdialog", "aria-label": "Join request" },
      h("div", { class: "req-top" }, icon("radio"), h("div", {}, h("b", { text: "A new device wants in" }), h("small", { text: "Only let it in if its screen shows these exact emoji." + (CF().q ? " Another member will be asked to agree too." : "") }))),
      sealRow(k.sas),
      h(
        "div",
        { class: "req-actions" },
        h("button", { class: "btn sm", type: "button", text: "Decline", onclick: () => {
          post([k.id], "deny", {}).catch(() => {
          });
          dropKnock(k.id);
          if (CF().ap === "auto") sendAll({ t: "kdn", g: k.id, ok: 0 }).catch(() => {
          });
        } }),
        h("button", { class: "btn primary sm", type: "button", text: "They match — let in", onclick: () => admit(k) })
      )
    ));
    for (const v of vs.slice(0, 2)) els.push(h(
      "div",
      { class: "req", role: "alertdialog", "aria-label": "Second approval" },
      h("div", { class: "req-top" }, icon("shield"), h("div", {}, h("b", { text: `${v.n} wants to let a new device in` }), h("small", { text: "This room asks a second member to agree. Say yes only if you expect someone new." }))),
      h(
        "div",
        { class: "req-actions" },
        h("button", { class: "btn sm", type: "button", text: "Reject", onclick: () => vote(v, false) }),
        h("button", { class: "btn primary sm", type: "button", text: "Allow", onclick: () => vote(v, true) })
      )
    ));
    const more = Math.max(0, ks.length - 2) + Math.max(0, vs.length - 2);
    if (more) els.push(h("div", { class: "req-more", text: `+${more} more waiting` }));
    box.replaceChildren(...els);
  }
  function askSecond(k, others) {
    return new Promise((res) => {
      toast("Asking a second person to agree…", 3200);
      const done = (ok) => {
        const q = S.quorum.get(k.id);
        if (!q) return;
        clearTimeout(q.t);
        S.quorum.delete(k.id);
        res(ok);
      };
      S.quorum.set(k.id, { done, ask: new Set(others.map((e) => e.id)), rej: /* @__PURE__ */ new Set(), t: setTimeout(() => {
        toast("No second approval yet — try again", 4e3);
        done(false);
      }, 6e4) });
      sendTo(others, { t: "kreq", g: k.id }).catch(() => {
      });
    });
  }
  async function admit(k) {
    if (!k.shown || k.busy) return;
    k.busy = true;
    try {
      if (CF().q) {
        const others = approverPeers();
        if (!others.length) {
          toast("A second member must be online to agree", 4200);
          return;
        }
        if (!await askSecond(k, others)) return;
      }
      if (S.knocks.get(k.id) !== k) return;
      let grantSecret = S.secret;
      if (!S.duo && S.keep) {
        const ns = rnd(32), ep = S.epoch + 1, wire = { t: "rk", s: toB64(ns), ep }, ready = [...S.peers.values()].filter((e) => e.ready);
        await applyRekey(ns, ep, S.me.id, true, "🔑 A new member joined. The room key changed, so they cannot read earlier messages.");
        for (const d of [0, 3e3, 8e3]) setTimeout(() => {
          if (S.ctx && S.epoch === ep) sendTo(ready, wire).catch(() => {
          });
        }, d);
        grantSecret = ns;
      }
      const key = await pairKey(k.kp.priv, k.pub), iv = rnd(12);
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(`${S.room}|${k.id}|${S.me.id}`) }, key, grantSecret));
      await post([k.id], "grant", { iv: toB64(iv), ct: toB64(ct) });
      dropKnock(k.id);
      sys("You let a new device in");
      toast("Device let in");
      sendAll({ t: "kdn", g: k.id, ok: 1 }).catch(() => {
      });
    } catch {
      toast("Could not let that device in", 3500);
    } finally {
      k.busy = false;
    }
  }
  const msgsEl = $("#messages"), emptyEl = $("#empty");
  const nearBottom = () => msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight < 160;
  const toBottom = (smooth = true) => requestAnimationFrame(() => msgsEl.scrollTo({ top: msgsEl.scrollHeight, behavior: smooth ? "smooth" : "auto" }));
  msgsEl.addEventListener("scroll", () => {
    if (nearBottom()) {
      S.unreadJump = 0;
      $("#jump").hidden = true;
    }
  });
  $("#jump").onclick = () => {
    toBottom();
    S.unreadJump = 0;
    $("#jump").hidden = true;
  };
  const nextTs = () => S.clock = Math.max(Date.now(), S.clock + 1);
  const stamp = (ts) => {
    ts = Math.floor(+ts);
    if (Number.isFinite(ts) && ts > 1e12 && ts < Date.now() + 12e4) {
      S.clock = Math.max(S.clock, ts);
      return ts;
    }
    return nextTs();
  };
  const keyCmp = (a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0) || a[2] - b[2];
  function groupRow(row) {
    const k = row._k, o = row._o, prev = row.previousElementSibling;
    const grouped = !!(prev && prev._k && prev._k[1] === k[1] && k[0] - prev._k[0] < 12e4);
    row.classList.toggle("first", !grouped);
    if (o.me) return;
    const who = $(".who", row), slot = $(".av-slot", row);
    if (who) who.hidden = grouped;
    slot.replaceChildren(...grouped ? [] : [avatar(o.whoId, o.who, "sm")]);
  }
  function place(el, me) {
    const stick = me || nearBottom(), k = el._k;
    let ref = null, n = msgsEl.lastElementChild;
    for (let i = 0; k && n && i < 60; i++, n = n.previousElementSibling) {
      if (!n._k) continue;
      if (keyCmp(n._k, k) <= 0) break;
      ref = n;
    }
    msgsEl.insertBefore(el, ref);
    if (k) {
      groupRow(el);
      const nx = el.nextElementSibling;
      if (nx && nx._k) groupRow(nx);
    }
    if (stick) toBottom();
    else {
      S.unreadJump++;
      $("#jump").hidden = false;
      $("#jump-n").textContent = S.unreadJump;
    }
  }
  function sys() {
  }
  function updateEmpty() {
    if (!S.room) return;
    emptyEl.hidden = S.msgCount > 0 || !!msgsEl.querySelector(".sys");
    if (S.msgCount) return;
    const any = S.peers.size > 0;
    $("#empty-h").textContent = any ? S.duo ? "You’re both here. Say hi." : "Everyone’s here. Say hi." : S.duo ? "Waiting for your partner" : "Waiting for someone to join";
    $("#empty-share").parentElement.hidden = !!S.sealed;
    $("#empty-p").replaceChildren(...any ? ["Type below, or drop a file to send it straight to their device."] : S.duo ? ["Send the invite link or QR. It works for one person only."] : ["Send the invite link, or let people on your WiFi find ", h("b", { text: "Room " + S.room }), " under Nearby."]);
  }
  const MID_RE = /^[A-Za-z0-9]{8,16}$/, UID_RE = /^[A-Za-z0-9_-]{6,64}$/, TH_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{20,3000}$/;
  const RX = ["❤️", "😍", "😡", "😂", "👍"];
  const ttlFmt = (s) => {
    s = Math.max(1, Math.ceil(s));
    return s < 60 ? s + "s" : s < 3600 ? Math.ceil(s / 60) + "m" : s < 82800 ? Math.ceil(s / 3600) + "h" : "1d";
  };
  function cleanRp(r) {
    if (!r || typeof r !== "object" || typeof r.mid !== "string" || !MID_RE.test(r.mid)) return null;
    const o = { mid: r.mid, f: typeof r.f === "string" && UID_RE.test(r.f) ? r.f : "", who: cleanName(r.who) || "Guest", tx: String(r.tx || "").replace(/\s+/g, " ").trim().slice(0, 120) };
    if (typeof r.th === "string" && TH_RE.test(r.th)) o.th = r.th;
    return o;
  }
  const snipOf = (o) => o.kind === "c" ? o.text.replace(/\s+/g, " ").trim().slice(0, 120) : o.fk === "image" ? "📷 Photo" : o.fk === "video" ? "🎬 Video" : o.fk === "voice" ? "🎤 Voice message" : o.fk === "audio" ? "🎵 Audio" : "📎 " + o.name;
  function reg(o) {
    o.rx = o.rx || /* @__PURE__ */ new Map();
    S.msgs.set(o.mid, o);
    o.row._mid = o.mid;
    const q = S.pendRx.get(o.mid);
    if (q) {
      S.pendRx.delete(o.mid);
      for (const [u, e, t] of q) applyRx(o.mid, u, e, t, false);
    }
    if (!o.hist) {
      Hist.touch();
      if (S.room && (o.kind === "c" || o.kind === "f")) Bond.touch(S.room, !!o.me);
    }
  }
  const metaTx = (meta, f) => {
    const n = meta.firstChild;
    if (n && n.nodeType === 3) n.nodeValue = f(n.nodeValue);
    else meta.prepend(document.createTextNode(f("")));
  };
  const WAIT_TX = " · Sent · will be received when they’re online", SENT_TX = " · Sent";
  function paintRc(o) {
    if (!o || !o.me || o.kind !== "c" || !o.meta) return;
    const dl = o.dl ? o.dl.size : 0, sn = o.sn ? o.sn.size : 0;
    if (!dl) return;
    const total = Math.max(1, S.peers.size), grp = total > 1;
    let sp = o.meta.querySelector(".rc");
    if (!sp) {
      sp = document.createElement("span");
      sp.className = "rc";
      o.meta.append(sp);
    }
    metaTx(o.meta, (t) => t.replace(WAIT_TX, "").replace(SENT_TX, ""));
    if (o.row.classList.contains("failed")) {
      o.row.classList.remove("failed");
      metaTx(o.meta, (t) => t.replace(NDL, ""));
      o.row.onclick = null;
    }
    const seen = sn > 0;
    sp.dataset.s = seen ? "2" : "1";
    sp.textContent = seen ? grp ? sn >= total ? " · Seen by all" : ` · Seen by ${sn}` : " · Seen" : grp ? dl >= total ? " · Received by all" : ` · Received by ${dl}` : " · Received by them";
  }
  function markRc(o, from, st) {
    (o.dl = o.dl || /* @__PURE__ */ new Set()).add(from);
    if (st === 2) (o.sn = o.sn || /* @__PURE__ */ new Set()).add(from);
    paintRc(o);
  }
  const ackPend = /* @__PURE__ */ new Map(), unseen = /* @__PURE__ */ new Set();
  let ackT = 0, seenRaf = 0;
  function ackNote(o, st) {
    if (!o || o.me || o.hist || o.kind !== "c" || !o.whoId || (o.ack | 0) >= st) return;
    if (st === 2 && store.get("nesh.rcpt", "1") === "0") return;
    o.ack = st;
    let mp = ackPend.get(o.whoId);
    if (!mp) {
      if (ackPend.size >= 40) return;
      ackPend.set(o.whoId, mp = /* @__PURE__ */ new Map());
    }
    if (mp.size < 200) mp.set(o.mid, st);
    clearTimeout(ackT);
    ackT = setTimeout(ackFlush, st === 2 ? 120 : 20);
  }
  function ackFlush() {
    for (const [uid, mp] of ackPend) {
      const e = S.peers.get(uid);
      if (!e || !mp.size) continue;
      for (const st of [1, 2]) {
        const ids = [...mp].filter(([, v]) => v === st).map(([k]) => k);
        for (let i = 0; i < ids.length; i += 40) sendTo([e], { t: "ack", m: ids.slice(i, i + 40), s: st }).catch(() => {
        });
      }
      mp.clear();
    }
  }
  function ackResend(from) {
    let n = 0, mp = ackPend.get(from) || (ackPend.size < 40 ? ackPend.set(from, /* @__PURE__ */ new Map()).get(from) : null);
    if (!mp) return;
    for (const o of S.msgs.values()) {
      if (o.me || o.whoId !== from || o.kind !== "c" || !o.ack || mp.has(o.mid)) continue;
      mp.set(o.mid, o.ack);
      if (++n >= 120) break;
    }
    if (mp.size) ackFlush();
  }
  function checkSeen() {
    seenRaf = 0;
    if (!S.room || document.hidden || !unseen.size) return;
    const r = msgsEl.getBoundingClientRect();
    if (r.height < 40) return;
    for (const o of unseen) {
      if (!o.row.isConnected) {
        unseen.delete(o);
        continue;
      }
      const b = o.row.getBoundingClientRect();
      if (b.height && b.bottom > r.top + 6 && b.top < r.bottom - 6) {
        unseen.delete(o);
        ackNote(o, 2);
      }
    }
  }
  const askSeen = () => {
    if (!seenRaf) seenRaf = requestAnimationFrame(checkSeen);
  };
  msgsEl.addEventListener("scroll", askSeen, { passive: true });
  addEventListener("focus", askSeen);
  document.addEventListener("visibilitychange", askSeen);
  setInterval(() => {
    if (unseen.size) askSeen();
  }, 1200);
  function eraseMsg(mid) {
    const o = S.msgs.get(mid);
    if (!o) return false;
    const row = o.row, rec = o.rec, room = S.room;
    if (S.pin && S.pin.mid === mid) unpin();
    unreg(row);
    row.classList.add("vanish");
    setTimeout(() => {
      row.remove();
      S.msgCount = Math.max(0, S.msgCount - 1);
      if (NV && rec && rec.tid) NV.vaultDel(room, rec.tid);
      if (rec && rec.url) {
        URL.revokeObjectURL(rec.url);
        S.urls.delete(rec.url);
      }
      if (rec && rec.sk && rec.hash) {
        NeshBlossom.remove(rec.servers || BL, rec.hash, rec.sk);
        Ledger.del(room, rec.hash);
      }
      updateEmpty();
    }, 420);
    return true;
  }
  function applyDel(mid, from) {
    const o = S.msgs.get(mid);
    if (o) {
      if (!o.me && o.whoId === from) eraseMsg(mid);
      return;
    }
    if (S.tomb.size >= 300) S.tomb.delete(S.tomb.keys().next().value);
    S.tomb.set(mid, from);
  }
  function unsend(o) {
    const wire = { t: "del", mid: o.mid, e: "", ts: nextTs() };
    sendAll(wire).catch(() => {
    });
    stashMsg(wire).catch(() => {
    });
    eraseMsg(o.mid);
  }
  const pinBar = h(
    "div",
    { id: "pin-bar", class: "pin-bar", hidden: true },
    h("span", { class: "pin-ic", "aria-hidden": "true", text: "📌" }),
    h("button", { type: "button", class: "pin-tx", onclick: () => {
      if (S.pin) jumpTo(S.pin.mid);
    } }),
    h("button", { type: "button", class: "pin-x", "aria-label": "Unpin", text: "✕", onclick: () => unpin() })
  );
  (document.querySelector(".msgs-wrap") || document.body).append(pinBar);
  function unpin() {
    S.pin = null;
    pinBar.hidden = true;
  }
  function pinMsg(o) {
    S.pin = { mid: o.mid };
    const b = $(".pin-tx", pinBar);
    b.textContent = (o.me ? "You: " : (o.who || "Someone") + ": ") + snipOf(o).slice(0, 80);
    pinBar.hidden = false;
  }
  function unreg(row) {
    const id = row && row._mid;
    if (id && S.msgs.delete(id)) Hist.touch();
  }
  function quoteEl(rp) {
    const nm = rp.f && rp.f === S.me.id ? "You" : rp.who;
    const q = h("div", { class: "quote", role: "button", tabindex: "0", onclick: (e) => {
      e.stopPropagation();
      jumpTo(rp.mid);
    } }, h("div", { class: "qt" }, h("b", { text: nm }), h("span", { text: rp.tx || "…" })));
    if (rp.th) q.append(h("img", { src: rp.th, alt: "" }));
    return q;
  }
  function jumpTo(mid) {
    const o = S.msgs.get(mid);
    if (!o || !o.row.isConnected) return toast("That message is no longer here");
    o.row.scrollIntoView({ block: "center", behavior: "smooth" });
    o.row.classList.remove("flash");
    void o.row.offsetWidth;
    o.row.classList.add("flash");
    setTimeout(() => o.row.classList.remove("flash"), 1600);
  }
  (() => {
    const box = $("#find"), q = $("#find-q"), res = $("#find-r");
    if (!box || !q || !res) return;
    const close = () => {
      box.hidden = true;
      q.value = "";
      res.textContent = "";
      q.blur();
    };
    const run = () => {
      const t = q.value.trim().toLowerCase();
      res.textContent = "";
      if (t.length < 2) return;
      const hits = [...S.msgs.values()].filter((o) => o.kind === "c" && typeof o.text === "string" && o.row.isConnected && o.text.toLowerCase().includes(t)).sort((a, b) => b.ts - a.ts).slice(0, 40);
      for (const o of hits) {
        const i = o.text.toLowerCase().indexOf(t), st = Math.max(0, i - 24);
        const b = h("button", { type: "button", class: "find-i" }, h("b", { text: o.me ? "You" : o.who || "Someone" }), h("span", { text: (st ? "…" : "") + o.text.slice(st, st + 90) }));
        b.onclick = () => {
          close();
          jumpTo(o.mid);
        };
        res.append(b);
      }
      if (!hits.length) res.append(h("div", { class: "find-e", text: "No messages found" }));
    };
    $("#btn-find").onclick = () => {
      if (!box.hidden) return close();
      box.hidden = false;
      q.focus();
    };
    $("#find-x").onclick = close;
    q.addEventListener("input", run);
    q.addEventListener("keydown", (e) => {
      if (e.key === "Escape") close();
    });
    window.__neshBackFind = () => {
      if (box.hidden) return false;
      close();
      return true;
    };
  })();
  function paintReply() {
    const b = $("#reply-bar");
    if (!b) return;
    const r = S.replyTo;
    b.hidden = !r;
    if (!r) return;
    $("#rb-who").textContent = r.f && r.f === S.me.id ? "You" : r.who;
    $("#rb-tx").textContent = r.tx;
    const im = $("#rb-th");
    im.hidden = !r.th;
    if (r.th) im.src = r.th;
    else im.removeAttribute("src");
  }
  function setReply(o) {
    if (!o) return;
    const th = o.thumb && TH_RE.test(o.thumb) && (o.fk === "image" || o.fk === "video") ? o.thumb : "";
    S.replyTo = { mid: o.mid, f: o.whoId, who: o.me ? S.me.name : o.who, tx: snipOf(o), ...th ? { th } : {} };
    paintReply();
    try {
      $("#msg-input").focus();
    } catch {
    }
  }
  function clearReply() {
    S.replyTo = null;
    paintReply();
  }
  function renderRx(o) {
    const col = $(".col", o.row);
    if (!col) return;
    const old = $(".rxs", col), list = [...o.rx].filter(([, r]) => r.e);
    if (!list.length) {
      old && old.remove();
      o.row.classList.remove("has-rx");
      return;
    }
    const cnt = /* @__PURE__ */ new Map();
    for (const [, r] of list) cnt.set(r.e, (cnt.get(r.e) || 0) + 1);
    const mine = o.rx.get(S.me.id), top = [...cnt].sort((a, b) => b[1] - a[1]).slice(0, 3);
    const btn = h(
      "button",
      { type: "button", class: "rxs" + (mine && mine.e ? " mine" : ""), "aria-label": "Reactions", onclick: (e) => {
        e.stopPropagation();
        openMenu(o.row);
      } },
      ...top.map(([e]) => h("span", { text: e })),
      list.length > 1 ? h("em", { text: String(list.length) }) : null
    );
    if (old) old.replaceWith(btn);
    else $(".bubble", col).after(btn);
    o.row.classList.add("has-rx");
  }
  function applyRx(mid, uid, e, t, persist = true) {
    const o = S.msgs.get(mid);
    if (!o) {
      let q = S.pendRx.get(mid);
      if (!q) {
        if (S.pendRx.size >= 200) return;
        S.pendRx.set(mid, q = []);
      }
      if (q.length < 50) q.push([uid, e, t]);
      return;
    }
    const cur = o.rx.get(uid);
    if (cur && cur.t >= t) return;
    if (!cur && o.rx.size >= 60) return;
    o.rx.set(uid, { e, t });
    renderRx(o);
    if (persist) Hist.touch();
  }
  function react(o, e) {
    const mine = o.rx.get(S.me.id), ne = mine && mine.e === e ? "" : e, t = nextTs();
    applyRx(o.mid, S.me.id, ne, t);
    haptic(10);
    const wire = { t: "rx", mid: o.mid, e: ne, ts: t };
    sendAll(wire).catch(() => {
    });
    stashMsg(wire).catch(() => {
    });
  }
  const mm = h("div", { id: "msg-menu", class: "msg-menu", hidden: true, role: "menu" }), mmBack = h("div", { id: "mm-back", class: "mm-back", hidden: true });
  document.body.append(mmBack, mm);
  let mmRow = null;
  function closeMenu() {
    if (mmRow) mmRow.classList.remove("sel");
    mmRow = null;
    mm.hidden = true;
    mmBack.hidden = true;
  }
  mmBack.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (Date.now() - (S.mmAt || 0) < 450) return;
    closeMenu();
  });
  mmBack.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    closeMenu();
  });
  function openMenu(row) {
    const o = row && S.msgs.get(row._mid);
    if (!o || !S.ctx) return;
    closeMenu();
    mmRow = row;
    S.mmAt = Date.now();
    try {
      const sel = getSelection();
      if (sel && !sel.isCollapsed) sel.removeAllRanges();
    } catch {
    }
    const mine = o.rx.get(S.me.id);
    const bar = h("div", { class: "rx-bar" }, RX.map((e) => h("button", { type: "button", class: "rx-b" + (mine && mine.e === e ? " on" : ""), "aria-label": "React " + e, text: e, onclick: () => {
      closeMenu();
      react(o, e);
    } })));
    const acts = h(
      "div",
      { class: "mm-acts" },
      h("button", { type: "button", class: "mm-a", onclick: () => {
        closeMenu();
        setReply(o);
      } }, h("span", { text: "↩" }), "Reply"),
      o.kind === "c" ? h("button", { type: "button", class: "mm-a", onclick: () => {
        closeMenu();
        copy(o.text, "Message copied");
      } }, h("span", { text: "⧉" }), "Copy") : null,
      o.kind === "c" ? h("button", { type: "button", class: "mm-a", onclick: () => {
        closeMenu();
        S.pin && S.pin.mid === o.mid ? unpin() : pinMsg(o);
      } }, h("span", { text: "📌" }), S.pin && S.pin.mid === o.mid ? "Unpin" : "Pin") : null,
      o.me ? h("button", { type: "button", class: "mm-a dng", onclick: () => {
        closeMenu();
        haptic(12);
        unsend(o);
        toast("Message unsent for everyone");
      } }, h("span", { text: "⤳" }), "Unsend") : h("button", { type: "button", class: "mm-a dng", onclick: () => {
        closeMenu();
        eraseMsg(o.mid);
        toast("Deleted on this device");
      } }, h("span", { text: "✕" }), "Delete"),
      o.rec && o.rec.url && window.NeshSave && NeshSave.open && kindOf(o.rec.mime) === "file" ? h("button", { type: "button", class: "mm-a", onclick: () => {
        closeMenu();
        NeshSave.open(o.rec.url, o.rec.name, o.rec.mime);
      } }, h("span", { text: "↗" }), "Open") : null,
      o.rec && o.rec.url && window.NeshSave ? h("button", { type: "button", class: "mm-a", onclick: () => {
        closeMenu();
        NeshSave.share(o.rec.url, o.rec.name, o.rec.mime);
      } }, h("span", { text: "⇪" }), "Share") : null,
      o.rec && o.rec.url && window.NeshSave ? h("button", { type: "button", class: "mm-a", onclick: () => {
        closeMenu();
        NeshSave.save(o.rec.url, o.rec.name, o.rec.mime);
      } }, h("span", { text: "⤓" }), ["image", "video", "audio"].includes(kindOf(o.rec.mime)) ? "Save to gallery" : "Save") : null
    );
    mm.replaceChildren(bar, acts);
    mm.hidden = false;
    mmBack.hidden = false;
    row.classList.add("sel");
    const r = row.getBoundingClientRect(), w = mm.offsetWidth, hh = mm.offsetHeight, vw = innerWidth, vh = innerHeight;
    let top = r.top - hh - 8;
    if (top < 8) top = Math.min(r.bottom + 8, vh - hh - 8);
    let left = o.me ? r.right - w : r.left;
    left = Math.max(8, Math.min(left, vw - w - 8));
    mm.style.top = Math.max(8, top) + "px";
    mm.style.left = left + "px";
  }
  msgsEl.addEventListener("scroll", () => {
    if (!mm.hidden && Date.now() - (S.mmAt || 0) > 600) closeMenu();
  }, { passive: true });
  let rzW = innerWidth;
  addEventListener("resize", () => {
    if (Math.abs(innerWidth - rzW) > 40) {
      rzW = innerWidth;
      closeMenu();
    }
  });
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!mm.hidden) closeMenu();
      else if (S.replyTo && document.activeElement === $("#msg-input")) clearReply();
    }
  });
  $("#rb-x").onclick = () => {
    clearReply();
    $("#msg-input").focus();
  };
  const G_SKIP = ".rxs, .mact, .quote, a, button, input, textarea, .ap-bars, .ap-speed, .ap-btn";
  const MEDIA_SEL = ".media.ready, .media.pending";
  msgsEl.addEventListener("mousedown", (e) => {
    if (!e.target.closest("input, textarea")) e.preventDefault();
  });
  let gs = null, lastTap = null, dbl = 0, pendOpen = 0, replay = false;
  const rowOf = (t) => {
    const r = t && t.closest && t.closest(".msg");
    return r && r._mid ? r : null;
  };
  const SW_MAX = 92, SW_GO = 62;
  function swIcon(col) {
    let ic = col._swi;
    if (!ic) {
      ic = col._swi = h("span", { class: "swi", "aria-hidden": "true", text: "↩" });
      col.append(ic);
    }
    return ic;
  }
  const resetSwipe = (g, instant) => {
    if (!g || !g.col) return;
    g.col.style.transition = instant ? "none" : "";
    g.col.style.transform = "";
    if (g.col._swi) {
      g.col._swi.style.opacity = "0";
      g.col._swi.style.transform = "";
    }
  };
  msgsEl.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") return;
    const row = rowOf(e.target);
    if (!row || e.target.closest(".rxs, .mact, .quote")) {
      gs = null;
      return;
    }
    if (gs) {
      clearTimeout(gs.t);
      resetSwipe(gs, true);
    }
    const g = gs = { row, col: $(".col", row), x: e.clientX, y: e.clientY, t: 0, id: e.pointerId, at: Date.now(), fired: false, swipe: false, dx: 0, moved: false, armed: false, raf: 0, ctl: !!e.target.closest("a, button, input, textarea, .ap-bars, .ap-speed, .ap-btn") };
    if (!g.ctl) g.t = setTimeout(() => {
      if (gs !== g || g.moved || g.swipe) return;
      g.fired = true;
      S.lpAt = Date.now();
      haptic(14);
      openMenu(row);
    }, 380);
  });
  msgsEl.addEventListener("pointermove", (e) => {
    const g = gs;
    if (!g || e.pointerId !== g.id || g.fired) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.moved && Math.hypot(dx, dy) > 9) {
      g.moved = true;
      clearTimeout(g.t);
    }
    if (!g.moved) return;
    if (!g.swipe) {
      if (g.ctl) return;
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx) * 0.8) {
        gs = null;
        return;
      }
      if (dx > 12 && dx > Math.abs(dy) * 1.2) {
        g.swipe = true;
        try {
          msgsEl.setPointerCapture(e.pointerId);
        } catch (x) {
        }
      } else return;
    }
    const raw = Math.max(0, dx);
    g.dx = raw <= SW_GO ? raw : Math.min(SW_MAX, SW_GO + (raw - SW_GO) * 0.35);
    if (!g.raf) g.raf = requestAnimationFrame(() => {
      g.raf = 0;
      if (!g.col) return;
      g.col.style.transition = "none";
      g.col.style.transform = `translateX(${g.dx}px)`;
      const ic = swIcon(g.col), p = Math.min(1, g.dx / SW_GO);
      ic.style.opacity = String(p);
      ic.style.transform = `translateY(-50%) scale(${(0.5 + 0.5 * p).toFixed(2)})`;
      ic.classList.toggle("on", g.dx >= SW_GO);
    });
    if (g.dx >= SW_GO && !g.armed) {
      g.armed = true;
      haptic(10);
    } else if (g.dx < SW_GO) g.armed = false;
  });
  const gEnd = (e, cancel) => {
    const g = gs;
    if (!g || e.pointerId !== g.id) return;
    gs = null;
    clearTimeout(g.t);
    if (g.raf) cancelAnimationFrame(g.raf);
    if (g.swipe) {
      const go = !cancel && g.dx >= SW_GO;
      resetSwipe(g, false);
      if (go) {
        const o = S.msgs.get(g.row._mid);
        if (o) setReply(o);
      }
      return;
    }
    if (cancel || g.fired || g.moved || g.ctl) {
      lastTap = null;
      return;
    }
    const now = Date.now();
    if (now - g.at > 330) {
      lastTap = null;
      return;
    }
    if (lastTap && lastTap.row === g.row && now - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 48) {
      lastTap = null;
      dbl = now;
      clearTimeout(pendOpen);
      pendOpen = 0;
      S.lpAt = now;
      haptic(12);
      openMenu(g.row);
      return;
    }
    lastTap = { row: g.row, x: e.clientX, y: e.clientY, t: now };
  };
  msgsEl.addEventListener("pointerup", (e) => {
    if (e.pointerType !== "mouse") gEnd(e, false);
  });
  msgsEl.addEventListener("pointercancel", (e) => {
    if (e.pointerType !== "mouse") gEnd(e, true);
  });
  msgsEl.addEventListener("lostpointercapture", (e) => {
    if (gs && gs.swipe && e.pointerId === gs.id) gEnd(e, false);
  });
  msgsEl.addEventListener("dblclick", (e) => {
    if (e.button !== 0) return;
    const row = rowOf(e.target);
    if (!row || e.target.closest("a, button, input, textarea, .ap, .quote, .rxs, .mact")) return;
    e.preventDefault();
    if (Date.now() - (S.mmAt || 0) < 800) return;
    openMenu(row);
  });
  msgsEl.addEventListener("click", (e) => {
    const now = Date.now();
    if (now - S.lpAt < 700 || now - (S.mmAt || 0) < 500 || now - dbl < 420) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (replay) return;
    const m = e.target.closest && e.target.closest(MEDIA_SEL);
    if (m && e.pointerType !== "mouse" && e.pointerType !== "") {
      e.preventDefault();
      e.stopPropagation();
      clearTimeout(pendOpen);
      pendOpen = setTimeout(() => {
        pendOpen = 0;
        replay = true;
        try {
          m.click();
        } finally {
          replay = false;
        }
      }, 330);
    }
  }, true);
  msgsEl.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    const row = rowOf(e.target);
    if (!row || Date.now() - S.lpAt < 1200) return;
    openMenu(row);
  });
  function addFilePh(b) {
    const { row, bubble, meta } = makeRow({ whoId: b.whoId, who: b.who, me: b.me, ts: b.ts });
    bubble.classList.add("ph-file");
    bubble.append(h("div", { class: "phf", text: snipOf({ kind: "f", fk: b.fk, name: b.name }) }), h("small", { text: "No longer on this device" }));
    place(row, false);
    const o = { mid: b.mid, kind: "f", fk: b.fk, name: b.name, whoId: b.whoId, who: b.who, me: b.me, ts: row._k[0], ttl: b.ttl, row, meta, hist: true };
    reg(o);
    arm(row, meta, b.left);
    return o;
  }
  const lazyIO = "IntersectionObserver" in window ? new IntersectionObserver((es) => es.forEach((en) => {
    if (!en.isIntersecting) return;
    lazyIO.unobserve(en.target);
    const rec = en.target._rec;
    if (rec) autoLoad(rec);
  }), { root: $("#messages"), rootMargin: "400px 0px" }) : null;
  function restoreFile(b, e) {
    const mime = fixMime(e.mt, b.name, !!e.vo);
    const rec = {
      tid: b.mid,
      ts: b.ts,
      name: b.name,
      size: numIn(e.sz, 200 * 1048576) || 1,
      mime,
      voice: !!e.vo,
      w: numIn(e.w, 2e4),
      h: numIn(e.h, 2e4),
      dur: numIn(e.d, 36e3),
      ttl: b.ttl,
      thumb: typeof e.th === "string" && TH_RE.test(e.th) ? e.th : "",
      whoId: b.whoId,
      who: b.who,
      me: b.me,
      state: "idle",
      progress: 0,
      done: true,
      kept: !!e.kp,
      lazy: !!e.kp
    };
    if (Array.isArray(e.wf) && e.wf.length <= 48) rec.wf = e.wf.map((x) => Math.max(1, Math.min(31, x | 0)));
    if (e.bl && typeof e.bl.h === "string" && /^[0-9a-f]{64}$/.test(e.bl.h) && typeof e.bl.k === "string") {
      try {
        const key = fromB64(e.bl.k);
        if (key.length === 32) {
          rec.bl = { hash: e.bl.h, key, servers: (Array.isArray(e.bl.s) ? e.bl.s : []).filter((x) => BL.includes(x)) };
          rec.hash = e.bl.h;
          rec.servers = rec.bl.servers;
        }
      } catch {
      }
    }
    if (!rec.lazy && !rec.bl) return null;
    fileRow(rec);
    if (!b.me) S.blobs.set(rec.tid, rec);
    if (b.ttl) arm(rec.row, rec.meta, b.left, rec);
    const k = kindOf(rec.mime);
    if (lazyIO && (k === "image" || k === "audio") && rec.size <= autoMax()) {
      rec.row._rec = rec;
      lazyIO.observe(rec.row);
    }
    return rec;
  }
  function autoLoad(rec) {
    if (rec.url) return;
    if (rec.lazy) ensureUrl(rec);
    else if (rec.bl && rec.state === "idle") fetchBlob(rec);
  }
  function ensureUrl(rec) {
    if (rec.url) return Promise.resolve(true);
    if (rec.loading) return rec.loading;
    const room = S.room;
    rec.loading = (async () => {
      const blob = rec.lazy ? await vaultGet(room, rec.tid, rec.mime) : null;
      if (S.room !== room) return false;
      if (blob) {
        rec.url = blobUrl(blob);
        rec.state = "ready";
        rec.lazy = false;
        rec.progress = 1;
        renderFile(rec);
        return true;
      }
      rec.lazy = false;
      rec.kept = false;
      if (rec.bl) {
        rec.state = "idle";
        renderFile(rec);
        return false;
      }
      rec.state = "gone";
      renderFile(rec);
      return false;
    })().finally(() => {
      rec.loading = null;
    });
    return rec.loading;
  }
  function keepFile(rec, blob) {
    if (!NV || !S.keep || !S.room) return;
    const room = S.room;
    vaultPut(room, rec, blob).then((ok) => {
      if (ok && S.room === room) {
        rec.kept = true;
        Hist.touch();
      }
    });
  }
  function restoreHist() {
    unpin();
    if (drafts.has(S.room)) {
      input.value = drafts.get(S.room);
      syncComposer();
    }
    S.msgs.clear();
    ackPend.clear();
    unseen.clear();
    if (!S.keep) return;
    const list = Hist.read(S.room), now = Date.now();
    let n = 0;
    for (const e of list) {
      if (!e || typeof e.i !== "string" || !MID_RE.test(e.i) || S.msgs.has(e.i)) continue;
      const ttl = CFG.ttls.includes(e.tl) ? e.tl : 0, ts = Math.floor(+e.ts);
      if (!(ts > 1e12) || ts > now + 12e4 || ttl && ts + ttl * 1e3 <= now) continue;
      const left = ttl ? Math.ceil((ts + ttl * 1e3 - now) / 1e3) : 0;
      const base = { mid: e.i, whoId: String(e.f || "").slice(0, 64), who: cleanName(e.n) || "Guest", me: !!e.m, ts, ttl, left, hist: true };
      if (e.k === "f") {
        const nm = String(e.x || "file").slice(0, 120), fk = ["image", "video", "voice", "audio", "file"].includes(e.fk) ? e.fk : "file";
        if (!restoreFile({ ...base, name: nm }, e)) addFilePh({ ...base, name: nm, fk });
      } else addChat({ ...base, text: String(e.x || "").slice(0, 4e3), rp: cleanRp(e.rp) });
      if (Array.isArray(e.rx)) {
        for (const r of e.rx.slice(0, 40)) if (Array.isArray(r) && typeof r[0] === "string" && UID_RE.test(r[0]) && (r[1] === "" || RX.includes(r[1])) && Number.isFinite(+r[2])) applyRx(e.i, r[0], r[1], +r[2], false);
      }
      n++;
    }
    S.clock = Math.max(S.clock, ...[...S.msgs.values()].map((o) => o.ts), 0);
    if (n) {
      S.unreadJump = 0;
      $("#jump").hidden = true;
      toBottom(false);
    }
  }
  const hasOthers = () => {
    for (const o of S.msgs.values()) if (!o.me) return true;
    return false;
  };
  const canStash = () => !!(S.keep && S.ctx && !S.guest && S.ident && T.stash && (S.sealed || !S.duo));
  const sigStr = (room, f, o, n) => `nesh/mb|${room}|${f}|${o.t}|${o.mid}|${Math.floor(+o.ts)}|${o.t === "chat" ? o.text : o.e}|${n}|${o.rp ? o.rp.mid : ""}|${o.ttl | 0}`;
  const MB_AGE = 7, MB_MAX = 40;
  const mbDay = () => Math.floor(Date.now() / 864e5);
  const mbTag = async (pub) => toB64u(new Uint8Array(await crypto.subtle.digest("SHA-256", pub)).subarray(0, 6));
  async function mbMake(day) {
    const kp = await crypto.subtle.generateKey(ECDH, true, ["deriveBits"]);
    const jwk = await crypto.subtle.exportKey("jwk", kp.privateKey), pub = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
    return { day, pub, jwk, priv: await crypto.subtle.importKey("jwk", jwk, ECDH, false, ["deriveBits"]), tag: await mbTag(pub) };
  }
  function mbSave(room) {
    store.sset("nesh.mk." + room, S.mk.list.map((k) => ({ d: k.day, p: toB64(k.pub), j: k.jwk })));
  }
  async function mbInit(room) {
    const today = mbDay(), saved = store.sget("nesh.mk." + room), list = [];
    for (const s of Array.isArray(saved) ? saved : []) {
      try {
        if (!s || !Number.isInteger(s.d) || today - s.d > MB_AGE + 1 || s.d > today + 1) continue;
        const pub = fromB64(s.p);
        if (pub.length !== 65) continue;
        list.push({ day: s.d, pub, jwk: s.j, priv: await crypto.subtle.importKey("jwk", s.j, ECDH, false, ["deriveBits"]), tag: await mbTag(pub) });
      } catch {
      }
    }
    list.sort((a, b) => b.day - a.day);
    if (!list.length || list[0].day < today) list.unshift(await mbMake(today));
    S.mk = { list };
    mbSave(room);
    return list[0];
  }
  async function mbRotate() {
    if (!S.mk || !S.room || S.guest || !S.ctx) return;
    const today = mbDay();
    if (S.mk.list[0] && S.mk.list[0].day >= today) return;
    const k = await mbMake(today);
    if (!S.mk) return;
    S.mk.list.unshift(k);
    S.mk.list = S.mk.list.filter((x) => today - x.day <= MB_AGE + 1);
    mbSave(S.room);
    if (T.prekey) T.prekey({ pub: k.pub, day: k.day });
  }
  setInterval(() => {
    mbRotate().catch(() => {
    });
  }, 6e5);
  function mbLoadPeers(room) {
    const o = store.sget("nesh.mkp." + room), today = mbDay();
    if (!o || typeof o !== "object") return;
    for (const [id, r] of Object.entries(o).slice(0, 120)) {
      try {
        if (!UID_RE.test(id) || !r || !Number.isInteger(r.d) || today - r.d > MB_AGE || r.d > today + 1) continue;
        const pub = fromB64(r.p);
        if (pub.length === 65) S.mkp.set(id, { pub, d: r.d });
      } catch {
      }
    }
  }
  function onPrekey(id, pub, day) {
    const today = mbDay();
    if (!S.ctx || S.guest || !UID_RE.test(id) || id === S.ctx.id || !(pub instanceof Uint8Array) || pub.length !== 65 || !Number.isInteger(day) || Math.abs(day - today) > 1) return;
    const old = S.mkp.get(id);
    if (old && old.d > day) return;
    S.mkp.set(id, { pub, d: day });
    while (S.mkp.size > 120) S.mkp.delete(S.mkp.keys().next().value);
    const o = {};
    for (const [k, v] of S.mkp) o[k] = { p: toB64(v.pub), d: v.d };
    store.sset("nesh.mkp." + S.room, o);
  }
  async function mbWrapKey(priv, pubRaw, room, from, to, e) {
    const pk = await crypto.subtle.importKey("raw", pubRaw, ECDH, false, []);
    const hk = await crypto.subtle.importKey("raw", await crypto.subtle.deriveBits({ name: "ECDH", public: pk }, priv, 256), "HKDF", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: enc.encode(room), info: concat(enc.encode(`nesh/mbw|${from}>${to}|`), e) }, hk, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  async function mbSeal(p) {
    const today = mbDay(), f = S.ctx.id, rcp = [];
    for (const [id, r] of S.mkp) if (id !== f && !S.banned.has(id) && !S.gone.has(id) && !S.forgot.has(id) && today - r.d <= MB_AGE) rcp.push([id, r]);
    if (!rcp.length) return null;
    rcp.sort((a, b) => b[1].d - a[1].d);
    rcp.length = Math.min(rcp.length, MB_MAX);
    const K = rnd(32), kiv = rnd(12), e = await genKP();
    const ck = await crypto.subtle.importKey("raw", K, "AES-GCM", false, ["encrypt"]);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: kiv, additionalData: enc.encode(`nesh/mbm|${S.room}|${f}`) }, ck, enc.encode(JSON.stringify(p))));
    const w = [];
    for (const [id, r] of rcp) {
      const iv = rnd(12), wk = await mbWrapKey(e.priv, r.pub, S.room, f, id, e.pub);
      w.push([await mbTag(r.pub), toB64(concat(iv, new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(`nesh/mbw|${S.room}|${f}>${id}`) }, wk, K))))]);
    }
    for (let i = w.length - 1; i > 0; i--) {
      const j = rnd(1)[0] % (i + 1);
      [w[i], w[j]] = [w[j], w[i]];
    }
    return { mv: 2, e: toB64(e.pub), c: toB64(concat(kiv, ct)), w };
  }
  async function mbOpen(from, o) {
    if (!S.mk || !S.me || typeof o.e !== "string" || typeof o.c !== "string" || !Array.isArray(o.w) || o.w.length > 64) return null;
    let e, c;
    try {
      e = fromB64(o.e);
      c = fromB64(o.c);
    } catch {
      return null;
    }
    if (e.length !== 65 || c.length < 28) return null;
    for (const k of S.mk.list) {
      const hit = o.w.find((x) => Array.isArray(x) && x[0] === k.tag && typeof x[1] === "string");
      if (!hit) continue;
      try {
        const wb = fromB64(hit[1]), wk = await mbWrapKey(k.priv, e, S.room, from, S.me.id, e);
        const K = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: wb.subarray(0, 12), additionalData: enc.encode(`nesh/mbw|${S.room}|${from}>${S.me.id}`) }, wk, wb.subarray(12)));
        if (K.length !== 32) continue;
        const ck = await crypto.subtle.importKey("raw", K, "AES-GCM", false, ["decrypt"]);
        return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: c.subarray(0, 12), additionalData: enc.encode(`nesh/mbm|${S.room}|${from}`) }, ck, c.subarray(12))));
      } catch {
      }
    }
    return null;
  }
  async function stashMsg(o) {
    if (!canStash()) return false;
    const f = S.ctx.id, n = S.me.name;
    const p = { ...o, n, k: toB64(S.ident.pub), sg: toB64(await S.ident.sign(enc.encode(sigStr(S.room, f, o, n)))) };
    const life = o.t === "chat" && o.ttl ? o.ttl : 0;
    const sealed = await mbSeal(p);
    return await T.stash(sealed || p, S.duo ? Math.min(life || 86400, 86400) : life) !== false;
  }
  async function onMail(from, o) {
    if (o && typeof o === "object" && o.mv === 2) {
      if (!S.ctx || !UID_RE.test(from)) return;
      o = await mbOpen(from, o);
      if (!o) return;
    }
    if (!S.ctx || !S.keep || S.guest || !S.me.id || !o || typeof o !== "object" || !UID_RE.test(from) || from === S.ctx.id) return;
    if (S.banned.has(from) || S.forgot.has(from)) return;
    if (S.duo) {
      const pk = "nesh.pp." + S.room, pin = store.get(pk);
      if (pin && pin !== from) return;
    }
    if (o.t !== "chat" && o.t !== "rx" && o.t !== "del" || typeof o.mid !== "string" || !MID_RE.test(o.mid) || typeof o.k !== "string" || typeof o.sg !== "string") return;
    const ts = Math.floor(+o.ts), now = Date.now();
    if (!(ts > 1e12) || now - ts > (S.duo ? 9e7 : 8 * 864e5)) return;
    const shown = ts > now + 12e4 ? nextTs() : ts;
    const ttl = CFG.ttls.includes(o.ttl) ? o.ttl : 0, n = cleanName(o.n) || "Guest";
    if (o.t === "chat") {
      if (typeof o.text !== "string" || !o.text || o.text.length > 4e3 || S.msgs.has(o.mid) || S.tomb.get(o.mid) === from || ttl && ts + ttl * 1e3 <= now) return;
    } else if (!(o.e === "" || RX.includes(o.e))) return;
    let pub, sig;
    try {
      pub = fromB64(o.k);
      sig = fromB64(o.sg);
    } catch {
      return;
    }
    if (pub.length !== 65 || await NeshNet.idOf(pub) !== from) return;
    const rp = o.t === "chat" ? cleanRp(o.rp) : null;
    if (!await NeshNet.verify(pub, sig, enc.encode(sigStr(S.room, from, { ...o, ts, ttl, rp: rp || (o.rp && o.rp.mid ? { mid: String(o.rp.mid) } : null) }, String(o.n ?? ""))))) return;
    if (!S.ctx || S.msgs.has(o.mid) && o.t === "chat") return;
    if (S.duo && !store.get("nesh.pp." + S.room)) store.set("nesh.pp." + S.room, from);
    if (o.t === "del") {
      applyDel(o.mid, from);
      return;
    }
    if (o.t === "rx") {
      applyRx(o.mid, from, o.e, shown);
      return;
    }
    const fresh = shown > S.me.joined - 5e3;
    addChat({ whoId: from, who: n, text: o.text, me: false, ts: shown, ttl, left: ttl ? Math.max(1, Math.ceil((ts + ttl * 1e3 - now) / 1e3)) : 0, mid: o.mid, rp });
    if (fresh) notify();
  }
  function makeRow(o) {
    const t = o.ts || nextTs();
    const bubble = h("div", { class: "bubble" }), meta = h("div", { class: "meta", text: clock(t) });
    const col = h("div", { class: "col" }, o.me ? null : h("div", { class: "who", text: o.who }), bubble, meta);
    const row = h(
      "div",
      { class: `msg ${o.me ? "me" : "them"} first` },
      o.me ? null : h("div", { class: "av-slot" }),
      col,
      h("button", { class: "mact", type: "button", tabindex: "-1", "aria-label": "React or reply", text: "⌄", onclick: (ev) => {
        ev.stopPropagation();
        openMenu(row);
      } })
    );
    row._k = [t, String(o.whoId), ++S.seq];
    row._o = { me: !!o.me, whoId: o.whoId, who: o.who };
    S.msgCount++;
    updateEmpty();
    return { row, bubble, meta };
  }
  function arm(row, meta, ttl, rec) {
    if (rec && rec.sk) (S.sent = S.sent || []).push(rec);
    if (!ttl) return;
    const room = S.room;
    metaTx(meta, (t) => t + ` · vanishes in ${ttlFmt(ttl)}`);
    setTimeout(() => {
      row.classList.add("vanish");
      setTimeout(() => {
        row.remove();
        unreg(row);
        S.msgCount = Math.max(0, S.msgCount - 1);
        if (NV && rec && rec.tid) NV.vaultDel(room, rec.tid);
        if (rec && rec.url) {
          URL.revokeObjectURL(rec.url);
          S.urls.delete(rec.url);
        }
        if (rec && rec.sk && rec.hash) {
          NeshBlossom.remove(rec.servers || BL, rec.hash, rec.sk);
          Ledger.del(room, rec.hash);
        }
        updateEmpty();
      }, 420);
    }, ttl * 1e3);
  }
  const URL_RE = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g;
  function fillText(el, text) {
    const parts = text.split(URL_RE);
    parts.forEach((p, i) => {
      if (i % 2) el.append(h("a", { href: p, target: "_blank", rel: "noopener noreferrer nofollow", text: p }));
      else if (p) el.append(document.createTextNode(p));
    });
  }
  const EMO_RE = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}\uFE0F?|\p{Emoji_Modifier})*|\p{Regional_Indicator}{2}/gu;
  const emojiList = (t) => {
    if (typeof t !== "string" || t.length > 40) return null;
    const rest = t.replace(EMO_RE, "").replace(/[\s\uFE0F\u200D]/g, "");
    if (rest) return null;
    const m = t.match(EMO_RE);
    return m && m.length <= 6 ? m : null;
  };
  const emoKind = (e) => /[\u2764\u{1F9E1}\u{1F49B}\u{1F49A}\u{1F499}\u{1F49C}\u{1F90D}\u{1F5A4}\u{1F90E}\u{1F495}\u{1F496}\u{1F497}\u{1F493}\u{1F49E}\u{1F498}\u{1F60D}\u{1F970}\u{1F618}]/u.test(e) ? "beat" : /\u{1F525}/u.test(e) ? "fire" : /[\u{1F602}\u{1F923}\u{1F606}\u{1F639}\u{1F604}\u{1F601}]/u.test(e) ? "laugh" : /[\u{1F44D}\u{1F44F}\u{1F64C}\u{1F44B}\u{1F91D}\u{1F64F}\u{1F4AA}\u270C\u{1F44C}]/u.test(e) ? "wave" : /[\u{1F389}\u{1F973}\u{1F38A}\u2728\u{1F388}\u{1F382}]/u.test(e) ? "party" : "bob";
  const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EMO_HAP = { beat: [20, 70, 28], fire: [12, 30, 12, 30, 12], laugh: [10, 40, 10, 40, 10, 40, 10], wave: [15, 80, 15], party: [10, 30, 40], bob: 12 };
  function bigEmoji(bubble, tx, list, fresh, mine) {
    tx.textContent = "";
    bubble.classList.add("big");
    bubble.dataset.n = String(list.length);
    if (!fresh) bubble.classList.add("still");
    list.forEach((e, i) => {
      const s = h("span", { class: "em k-" + emoKind(e), text: e.length === 1 ? e + "️" : e });
      s.style.setProperty("--i", String(i));
      tx.append(s);
    });
    bubble.addEventListener("click", () => {
      bubble.classList.remove("still");
      const els = bubble.querySelectorAll(".em");
      els.forEach((x) => {
        x.style.animation = "none";
      });
      void bubble.offsetWidth;
      els.forEach((x) => {
        x.style.animation = "";
      });
    });
    if (fresh && !mine && !document.hidden) haptic(EMO_HAP[emoKind(list[0])]);
    if (fresh && !reduceMotion() && !document.hidden) {
      const b = h("span", { class: "ebst" });
      const pool = list.slice(0, 3);
      for (let i = 0; i < 7; i++) {
        const el = h("i", { text: pool[i % pool.length] });
        const a = (-90 + (i - 3) * 22) * Math.PI / 180, d = 46 + Math.random() * 44;
        el.style.setProperty("--x", Math.round(Math.cos(a) * d) + "px");
        el.style.setProperty("--y", Math.round(Math.sin(a) * d - 18) + "px");
        el.style.setProperty("--r", Math.round(Math.random() * 60 - 30) + "deg");
        el.style.setProperty("--d", 120 + i * 70 + "ms");
        b.append(el);
      }
      bubble.append(b);
      setTimeout(() => b.remove(), 2e3);
    }
  }
  function addChat({ whoId, who, text, me, ts, ttl, mid, rp, left, hist }) {
    mid = mid && MID_RE.test(mid) ? mid : rid(12);
    const { row, bubble, meta } = makeRow({ whoId, who, me, ts });
    if (rp) bubble.append(quoteEl(rp));
    const tx = h("span", { class: "txt" });
    const em = !rp ? emojiList(text) : null;
    if (em) {
      bigEmoji(bubble, tx, em, !hist, !!me);
      bubble.append(tx);
    } else {
      fillText(tx, text);
      bubble.append(tx);
    }
    place(row, !!me && !hist);
    const o = { mid, kind: "c", text, rp: rp || null, whoId, who, me: !!me, ts: row._k[0], ttl: ttl || 0, row, meta, hist: !!hist };
    reg(o);
    arm(row, meta, left != null ? left : ttl);
    if (!me && !hist) {
      ackNote(o, 1);
      unseen.add(o);
      askSeen();
      qrUpdate();
    }
    return { row, meta, o };
  }
  function showTyping(id) {
    const had = S.typingT.has(id);
    clearTimeout(S.typingT.get(id));
    if (!had && S.typingT.size >= 40) return;
    S.typingT.set(id, setTimeout(() => hideTyping(id), 4800));
    if (!had) renderTyping();
  }
  function hideTyping(id) {
    const had = S.typingT.has(id);
    clearTimeout(S.typingT.get(id));
    S.typingT.delete(id);
    if (had) renderTyping();
  }
  function renderTyping() {
    const names = [...S.typingT.keys()].map((id) => S.peers.get(id)).filter(Boolean).map(peerName);
    const el = $("#typing");
    el.hidden = !names.length;
    if (names.length) {
      $("em", el).textContent = names.length === 1 ? `${names[0]} is typing` : names.length === 2 ? `${names[0]} and ${names[1]} are typing` : `${names.length} people are typing`;
      if (nearBottom()) toBottom(false);
    }
  }
  function notify() {
    if (document.hidden || !document.hasFocus()) {
      S.unreadTab++;
      document.title = `(${S.unreadTab}) Nesh`;
      if (S.sound) beep();
      haptic(15);
      try {
        if (window.Notification && Notification.permission === "granted" && document.hidden) new Notification("Nesh", { body: "New message", tag: "nesh", silent: true });
      } catch {
      }
    }
  }
  const input = $("#msg-input");
  function syncComposer() {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 130) + "px";
    const has = input.value.trim().length > 0;
    $("#btn-send").hidden = !has;
    $("#btn-mic").hidden = has;
  }
  let typIdle = 0;
  const sendTyping = (on) => store.get("nesh.typ", "1") === "0" ? Promise.resolve() : sendAll(on ? { t: "typing" } : { t: "typing", s: 0 }, { relay: S.peers.size <= 4 }).catch(() => {
  });
  const stopTyping = () => {
    clearTimeout(typIdle);
    if (S.typingSent) {
      S.typingSent = 0;
      sendTyping(false);
    }
  };
  input.addEventListener("input", () => {
    syncComposer();
    clearTimeout(typIdle);
    if (input.value.trim()) {
      if (Date.now() - S.typingSent > 2200) {
        S.typingSent = Date.now();
        sendTyping(true);
      }
      typIdle = setTimeout(stopTyping, 3500);
    } else stopTyping();
  });
  input.addEventListener("blur", stopTyping);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !coarse && !e.isComposing) {
      e.preventDefault();
      doSend();
    }
  });
  $("#btn-send").onclick = doSend;
  $("#btn-send").addEventListener("pointerdown", (e) => e.preventDefault());
  const NDL = " · not delivered — tap to retry";
  function pushChat(row, meta, o) {
    const wire = { t: "chat", text: o.text, ttl: o.ttl, ts: o.ts, mid: o.mid, ...o.rp ? { rp: o.rp } : {} };
    const live = S.duo && S.peers.size && [...S.peers.values()].every(isOpen);
    const stashed = live ? Promise.resolve(false) : stashMsg(wire).catch(() => false);
    Promise.allSettled([sendAll(wire), stashed]).then(([a, b]) => {
      if (a.status === "fulfilled" || b.status === "fulfilled" && b.value === true) {
        if (live && S.ctx) stashMsg(wire).catch(() => {
        });
        if (row.classList.contains("failed")) {
          row.classList.remove("failed");
          metaTx(meta, (t) => t.replace(NDL, ""));
          row.onclick = null;
        }
      } else {
        if (!row.classList.contains("failed")) {
          row.classList.add("failed");
          metaTx(meta, (t) => t.replace(WAIT_TX, "").replace(SENT_TX, "") + NDL);
        }
        row.onclick = () => {
          row.onclick = null;
          pushChat(row, meta, o);
        };
        toast("Message not delivered — tap it to retry");
      }
    });
  }
  const qrBar = h("div", { id: "qr-bar", class: "qr-bar", hidden: true });
  {
    const host = input.closest(".comp-main") || input.parentElement;
    host.parentElement.insertBefore(qrBar, host);
  }
  const drafts = /* @__PURE__ */ new Map();
  function qrPick(t) {
    const x = t.toLowerCase();
    if (/\b(thanks|thank you|thx|ty)\b/.test(x)) return ["You’re welcome 🙂", "👍", "Anytime"];
    if (/\b(hi|hey|hello|hii+|good (morning|evening|night))\b/.test(x) && x.length < 40) return ["Hey! 👋", "Hi, how are you?", "Hello"];
    if (/\b(bye|good ?night|see you|ttyl)\b/.test(x)) return ["Bye 👋", "Talk soon", "Good night 🌙"];
    if (/\?\s*$/.test(t) || /^(are|is|do|did|can|will|should|could|have|what|when|where|why|how|who)\b/.test(x)) return ["Yes", "No", "Let me check"];
    return ["👍", "Okay", "Got it"];
  }
  function qrUpdate() {
    let last = null;
    for (const o of S.msgs.values()) if (o.row && o.row.isConnected && (!last || o.ts > last.ts)) last = o;
    const ok = last && !last.me && last.kind === "c" && !last.hist && Date.now() - last.ts < 6e5 && !input.value.trim() && S.ctx;
    qrBar.replaceChildren();
    if (!ok) {
      qrBar.hidden = true;
      return;
    }
    for (const t of qrPick(last.text)) qrBar.append(h("button", { type: "button", class: "qr-c", text: t, onclick: () => {
      input.value = t;
      doSend();
    } }));
    qrBar.hidden = false;
  }
  qrBar.addEventListener("pointerdown", (e) => e.preventDefault());
  input.addEventListener("input", () => {
    if (S.room) drafts.set(S.room, input.value);
    qrUpdate();
  });
  addEventListener("online", () => {
    for (const r of document.querySelectorAll(".msg.failed")) if (r.onclick) r.onclick();
  });
  const privOn = (k) => store.get(k, "1") !== "0";
  {
    const r = $("#tg-rcpt"), t = $("#tg-typ");
    if (r) {
      r.checked = privOn("nesh.rcpt");
      r.onchange = () => {
        store.set("nesh.rcpt", r.checked ? "1" : "0");
        toast(r.checked ? "Read receipts on" : "Read receipts off — people see “Received” but never “Seen”", 3e3);
      };
    }
    if (t) {
      t.checked = privOn("nesh.typ");
      t.onchange = () => {
        store.set("nesh.typ", t.checked ? "1" : "0");
        if (!t.checked) stopTyping();
        toast(t.checked ? "Typing indicator on" : "Typing indicator off", 2600);
      };
    }
  }
  const sendBtn = $("#btn-send"), sendOpt = h("div", { class: "sendopt", hidden: true, role: "menu" }), schedBar = h("div", { id: "sched-bar", class: "sched-bar", hidden: true });
  document.body.append(sendOpt);
  qrBar.after(schedBar);
  const sched = [];
  let schedId = 0, sendOptAt = 0;
  function closeSendOpt() {
    sendOpt.hidden = true;
  }
  function sendWith(ttl) {
    if (!input.value.trim()) return toast("Type a message first");
    const old = S.ttl;
    S.ttl = ttl;
    try {
      doSend();
    } finally {
      S.ttl = old;
    }
  }
  function paintSched() {
    schedBar.replaceChildren();
    for (const e of sched) schedBar.append(h(
      "div",
      { class: "sched-i" },
      h("span", { text: "⏰ " + new Date(e.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + " · " + e.text }),
      h("button", { type: "button", "aria-label": "Cancel scheduled message", text: "✕", onclick: () => {
        clearTimeout(e.t);
        sched.splice(sched.indexOf(e), 1);
        paintSched();
        toast("Scheduled message cancelled");
      } })
    ));
    schedBar.hidden = !sched.length;
  }
  function schedule(mins) {
    const text = input.value.trim();
    if (!text) return toast("Type a message first");
    const e = { id: ++schedId, text, at: Date.now() + mins * 6e4, room: S.room, ttl: S.ttl, t: 0 };
    e.t = setTimeout(() => {
      const i = sched.indexOf(e);
      if (i < 0) return;
      sched.splice(i, 1);
      paintSched();
      if (S.room !== e.room || !S.ctx) return;
      const cur = input.value, rp = S.replyTo;
      input.value = e.text;
      S.replyTo = null;
      const old = S.ttl;
      S.ttl = e.ttl;
      try {
        doSend();
      } finally {
        S.ttl = old;
      }
      input.value = cur;
      S.replyTo = rp;
      try {
        paintReply();
      } catch {
      }
      syncComposer();
      qrUpdate();
    }, mins * 6e4);
    sched.push(e);
    input.value = "";
    drafts.delete(S.room);
    clearReply();
    syncComposer();
    qrUpdate();
    paintSched();
    toast("Scheduled — sends while Nesh stays open", 3200);
  }
  const openSendOpt = () => {
    sendOpt.replaceChildren(
      h("h4", { text: "Send and vanish" }),
      ...[[30, "30 seconds"], [300, "5 minutes"], [3600, "1 hour"]].map(([t, l]) => h("button", { type: "button", text: "💨 Vanish after " + l, onclick: () => {
        closeSendOpt();
        sendWith(t);
      } })),
      h("h4", { text: "Send later" }),
      ...[[5, "in 5 minutes"], [30, "in 30 minutes"], [60, "in 1 hour"], [480, "in 8 hours"]].map(([m, l]) => h("button", { type: "button", text: "⏰ Send " + l, onclick: () => {
        closeSendOpt();
        schedule(m);
      } }))
    );
    sendOpt.hidden = false;
    sendOptAt = Date.now();
    const r = sendBtn.getBoundingClientRect(), w = sendOpt.offsetWidth, hh = sendOpt.offsetHeight;
    sendOpt.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + "px";
    sendOpt.style.top = Math.max(8, r.top - hh - 10) + "px";
    haptic(14);
  };
  {
    let t = 0, fired = 0;
    sendBtn.addEventListener("pointerdown", () => {
      fired = 0;
      clearTimeout(t);
      t = setTimeout(() => {
        fired = Date.now();
        openSendOpt();
      }, 450);
    });
    for (const ev of ["pointerup", "pointercancel", "pointerleave"]) sendBtn.addEventListener(ev, () => clearTimeout(t));
    sendBtn.addEventListener("click", (e) => {
      if (fired && Date.now() - fired < 900) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    }, true);
    sendBtn.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      if (!fired) openSendOpt();
    });
  }
  document.addEventListener("pointerdown", (e) => {
    if (!sendOpt.hidden && Date.now() - sendOptAt > 300 && !sendOpt.contains(e.target)) closeSendOpt();
  }, true);
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeSendOpt();
  });
  function doSend() {
    const text = input.value.trim();
    if (!text) return;
    if (!S.peers.size && !canStash()) return toast("Nobody else is here yet — send the invite first");
    const ts = nextTs(), mid = rid(12), rp = S.replyTo ? { ...S.replyTo } : null, offline = !S.peers.size;
    const { row, meta } = addChat({ whoId: S.me.id, who: S.me.name, text, me: true, ts, ttl: S.ttl, mid, rp });
    metaTx(meta, (t) => t + (offline ? WAIT_TX : SENT_TX));
    pushChat(row, meta, { text, ttl: S.ttl, ts, mid, rp });
    input.value = "";
    drafts.delete(S.room);
    qrUpdate();
    clearTimeout(typIdle);
    S.typingSent = 0;
    clearReply();
    syncComposer();
    haptic(8);
    if (coarse) input.focus();
  }
  $("#btn-file").onclick = () => $("#file-in").click();
  $("#btn-img").onclick = () => $("#img-in").click();
  $("#file-in").onchange = (e) => {
    [...e.target.files].forEach((f) => sendFile(f));
    e.target.value = "";
  };
  $("#img-in").onchange = (e) => {
    [...e.target.files].forEach((f) => sendFile(f));
    e.target.value = "";
  };
  $("#btn-cam").onclick = () => $("#cam-in").click();
  $("#cam-in").onchange = (e) => {
    [...e.target.files].forEach((f) => sendFile(f));
    e.target.value = "";
  };
  document.addEventListener("paste", (e) => {
    if (!S.room) return;
    const files = [...e.clipboardData?.files || []];
    if (files.length) {
      e.preventDefault();
      files.forEach((f) => sendFile(f.name && f.name !== "image.png" ? f : new File([f], `pasted-${Date.now()}.png`, { type: f.type })));
    }
  });
  let dragN = 0;
  const dropEl = $("#drop");
  const hasFiles = (e) => [...e.dataTransfer?.types || []].includes("Files");
  addEventListener("dragenter", (e) => {
    if (S.room && hasFiles(e)) {
      dragN++;
      dropEl.classList.add("show");
    }
  });
  addEventListener("dragleave", (e) => {
    if (S.room && hasFiles(e) && --dragN <= 0) {
      dragN = 0;
      dropEl.classList.remove("show");
    }
  });
  addEventListener("dragover", (e) => {
    if (S.room && hasFiles(e)) e.preventDefault();
  });
  addEventListener("drop", (e) => {
    if (!S.room) return;
    e.preventDefault();
    dragN = 0;
    dropEl.classList.remove("show");
    [...e.dataTransfer?.files || []].forEach((f) => sendFile(f));
  });
  const EXT_MIME = { webm: "audio/webm", ogg: "audio/ogg", oga: "audio/ogg", opus: "audio/ogg", m4a: "audio/mp4", mp3: "audio/mpeg", wav: "audio/wav", aac: "audio/aac", flac: "audio/flac", amr: "audio/amr", mp4: "video/mp4", mov: "video/quicktime", "3gp": "video/3gpp", m4v: "video/x-m4v", mkv: "video/x-matroska", avi: "video/x-msvideo", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", heic: "image/heic", bmp: "image/bmp", svg: "image/svg+xml", pdf: "application/pdf", zip: "application/zip", rar: "application/vnd.rar", "7z": "application/x-7z-compressed", tar: "application/x-tar", gz: "application/gzip", apk: "application/vnd.android.package-archive", doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", xls: "application/vnd.ms-excel", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ppt: "application/vnd.ms-powerpoint", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", odt: "application/vnd.oasis.opendocument.text", ods: "application/vnd.oasis.opendocument.spreadsheet", odp: "application/vnd.oasis.opendocument.presentation", rtf: "application/rtf", txt: "text/plain", csv: "text/csv", html: "text/html", htm: "text/html", json: "application/json", xml: "application/xml", epub: "application/epub+zip", vcf: "text/x-vcard", ics: "text/calendar" };
  const MIME_RE = /^[\w.+-]+\/[\w.+-]+(;[\w=.\- ,"]*)?$/;
  function fixMime(mime, name, voice) {
    let m = typeof mime === "string" ? mime.slice(0, 100).trim().toLowerCase() : "";
    if (!MIME_RE.test(m) || m === "application/octet-stream") m = "";
    if (voice && m && !m.startsWith("audio/")) m = "audio/" + m.slice(m.indexOf("/") + 1);
    if (voice && m) m = m.split(";")[0];
    if (!m || m === "application/octet-stream") {
      const ext = (String(name || "").match(/\.([A-Za-z0-9]{1,4})$/) || [, ""])[1].toLowerCase();
      m = voice ? "audio/" + (ext === "m4a" ? "mp4" : ext === "mp3" ? "mpeg" : ext || "webm") : EXT_MIME[ext] || "application/octet-stream";
    }
    return m;
  }
  const kindOf = (mime) => mime.startsWith("image/") ? "image" : mime.startsWith("audio/") ? "audio" : mime.startsWith("video/") ? "video" : "file";
  const blobUrl = (blob) => {
    const u = URL.createObjectURL(blob);
    S.urls.add(u);
    return u;
  };
  const AUTO = 20 * 1048576;
  const autoMax = () => {
    try {
      return localStorage.getItem("nesh.lite") === "1" ? 0 : AUTO;
    } catch (e) {
      return AUTO;
    }
  };
  const extLabel = (n) => (String(n).match(/\.([A-Za-z0-9]{1,4})$/) || [, "FILE"])[1].toUpperCase();
  const fmtDur = (s) => {
    s = Math.max(0, Math.round(s || 0));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  };
  const numIn = (v, max) => {
    v = +v;
    return Number.isFinite(v) && v > 0 && v <= max ? v : 0;
  };
  function cleanMeta(m) {
    if (!m || typeof m.tid !== "string" || m.tid.length !== 12) return null;
    const size = numIn(m.size, 200 * 1048576);
    if (!size) return null;
    const mime = fixMime(m.mime, m.name, !!m.voice);
    const o = {
      tid: m.tid,
      ts: stamp(m.ts),
      name: String(m.name || "file").replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 120),
      size,
      mime,
      voice: !!m.voice,
      w: numIn(m.w, 2e4),
      h: numIn(m.h, 2e4),
      dur: numIn(m.dur, 36e3),
      ttl: CFG.ttls.includes(m.ttl) ? m.ttl : 0
    };
    if (typeof m.thumb === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{20,3000}$/.test(m.thumb)) o.thumb = m.thumb;
    if (Array.isArray(m.wf) && m.wf.length <= 48) o.wf = m.wf.map((x) => Math.max(1, Math.min(31, x | 0)));
    return o;
  }
  function fileRow(rec) {
    const { row, bubble, meta } = makeRow({ whoId: rec.whoId, who: rec.who, me: rec.me, ts: rec.ts });
    rec.row = row;
    rec.bubble = bubble;
    rec.meta = meta;
    renderFile(rec);
    place(row, rec.me);
    reg({ mid: rec.tid, kind: "f", fk: rec.voice ? "voice" : kindOf(rec.mime), name: rec.name, thumb: rec.thumb || "", whoId: rec.whoId, who: rec.who, me: !!rec.me, ts: row._k[0], ttl: rec.ttl || 0, row, meta, rec, hist: false });
    return rec;
  }
  function setProgress(rec, r) {
    rec.progress = r;
    if (!rec.bubble) return;
    const pct = Math.min(100, Math.round(r * 100));
    $$(".ring", rec.bubble).forEach((g) => {
      g.style.setProperty("--p", pct);
      const s = $("span", g);
      if (s && rec.state !== "idle") s.textContent = pct < 100 ? pct + "%" : "";
    });
    const i = $(".prog i", rec.bubble);
    if (i) i.style.width = pct + "%";
    if (rec.stEl) rec.stEl.textContent = rec.state === "sending" ? `Sending… ${pct}%` : rec.state === "loading" ? `Downloading… ${pct}%` : rec.stEl.textContent;
  }
  const ring = (rec) => {
    const g = h("div", { class: "ring" + (rec.state === "idle" ? " idle" : "") }, rec.state === "idle" ? icon("download") : h("span", { text: rec.state === "wait" ? "" : Math.round((rec.progress || 0) * 100) + "%" }));
    g.style.setProperty("--p", Math.round((rec.progress || 0) * 100));
    if (rec.state === "wait") g.classList.add("spin");
    return g;
  };
  function saveRec(rec) {
    if (window.NeshSave && NeshSave.open) return NeshSave.open(rec.url, rec.name, rec.mime);
    const a = h("a", { href: rec.url, download: rec.name });
    document.body.append(a);
    a.click();
    a.remove();
  }
  function statusText(rec) {
    if (rec.state === "error") return rec.err || "Failed — tap to retry";
    if (rec.state === "sending") return `Sending… ${Math.round((rec.progress || 0) * 100)}%`;
    if (rec.state === "wait") return `${fmtSize(rec.size)} · waiting for upload…`;
    if (rec.state === "loading") return `Downloading… ${Math.round((rec.progress || 0) * 100)}%`;
    if (rec.state === "idle") return rec.lazy ? `${fmtSize(rec.size)} · tap to open` : `${fmtSize(rec.size)} · ${window.NeshSave && NeshSave.open ? "tap to open" : "tap to download"}${rec.err ? " · " + rec.err : ""}`;
    return `${fmtSize(rec.size)} · tap to open`;
  }
  let playing = null;
  function audioPlayer(rec) {
    const N = 40, ready = !!rec.url, wf = rec.wf && rec.wf.length ? rec.wf : Array.from({ length: N }, (_, i) => 6 + Math.round(10 * Math.abs(Math.sin(i * 1.7 + rec.tid.charCodeAt(i % 12)))));
    const btn = h("button", { class: "ap-btn", type: "button", "aria-label": ready || rec.lazy ? "Play" : "Download voice note" }, ready || rec.lazy ? icon("play") : rec.state === "idle" ? icon("download") : ring(rec));
    const bars = h("div", { class: "ap-bars", role: "slider", "aria-label": "Seek" }, wf.map((v) => {
      const b = h("i");
      b.style.setProperty("--v", v);
      return b;
    }));
    const time = h("span", { class: "ap-time", text: fmtDur(rec.dur) }), speed = h("button", { class: "ap-speed", type: "button", text: "1×" });
    const box = h("div", { class: "ap" + (ready ? " ready" : "") }, btn, h("div", { class: "ap-mid" }, bars, h("div", { class: "ap-row" }, time, rec.voice ? null : h("small", { class: "ap-name", text: rec.name }))), speed);
    if (!ready) {
      if (rec.state === "idle") box.onclick = () => rec.lazy ? ensureUrl(rec).then((ok) => {
        if (ok && rec.audio === void 0) {
          const bt = $(".ap-btn", rec.bubble);
          bt && bt.click();
        }
      }) : fetchBlob(rec);
      if (rec.state === "error" && rec.retry) box.onclick = rec.retry;
      return box;
    }
    let a = null;
    const els = [...bars.children];
    const paint = () => {
      const d = a && isFinite(a.duration) && a.duration || rec.dur || 1, p = a ? a.currentTime / d : 0;
      els.forEach((b, i) => b.classList.toggle("on", i / N < p));
      time.textContent = fmtDur(a && !a.paused ? a.currentTime : rec.dur || (a && isFinite(a.duration) ? a.duration : 0));
    };
    const get = () => {
      if (a) return a;
      a = new Audio(rec.url);
      a.preload = "auto";
      rec.audio = a;
      a.ontimeupdate = paint;
      a.onended = () => {
        btn.replaceChildren(icon("play"));
        a.currentTime = 0;
        paint();
        playing = null;
      };
      a.onloadedmetadata = () => {
        if (!rec.dur && isFinite(a.duration)) {
          rec.dur = a.duration;
          paint();
        }
      };
      return a;
    };
    btn.onclick = async () => {
      const au = get();
      if (au.paused) {
        if (playing && playing !== au) playing.pause();
        playing = au;
        try {
          await au.play();
          btn.replaceChildren(icon("pause"));
        } catch {
          toast("Could not play this audio");
        }
      } else {
        au.pause();
        btn.replaceChildren(icon("play"));
      }
    };
    bars.onclick = (e) => {
      const r = bars.getBoundingClientRect(), au = get(), d = isFinite(au.duration) && au.duration ? au.duration : rec.dur;
      if (d) {
        au.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * d;
        paint();
      }
    };
    speed.onclick = () => {
      const au = get();
      const n = au.playbackRate === 1 ? 1.5 : au.playbackRate === 1.5 ? 2 : 1;
      au.playbackRate = n;
      speed.textContent = n + "×";
    };
    return box;
  }
  function videoFrame(url) {
    return new Promise((res) => {
      const v = document.createElement("video");
      v.muted = true;
      v.playsInline = true;
      v.preload = "auto";
      v.style.cssText = "position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0;pointer-events:none";
      let done = false, seeking = false;
      const timers = [];
      const fin = (out) => {
        if (done) return;
        done = true;
        timers.forEach(clearTimeout);
        v.onloadedmetadata = v.onloadeddata = v.onseeked = v.onerror = null;
        try {
          v.pause();
        } catch (e) {
        }
        v.removeAttribute("src");
        try {
          v.load();
        } catch (e) {
        }
        v.remove();
        res(out);
      };
      const grab = () => {
        try {
          const w = v.videoWidth, hh = v.videoHeight;
          if (!w || !hh) return false;
          const k = Math.min(1, 640 / Math.max(w, hh)), c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(w * k));
          c.height = Math.max(1, Math.round(hh * k));
          c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
          const t = document.createElement("canvas"), q = 24 / Math.max(c.width, c.height);
          t.width = Math.max(1, Math.round(c.width * q));
          t.height = Math.max(1, Math.round(c.height * q));
          t.getContext("2d").drawImage(c, 0, 0, t.width, t.height);
          const tiny = t.toDataURL("image/jpeg", 0.5), dur = isFinite(v.duration) ? v.duration : 0;
          c.toBlob((bl) => fin(bl ? { blob: bl, tiny, w, h: hh, dur } : null), "image/jpeg", 0.76);
          return true;
        } catch (e) {
          return false;
        }
      };
      const seek = () => {
        if (seeking) return;
        seeking = true;
        const d = v.duration;
        try {
          v.currentTime = isFinite(d) && d > 0 ? Math.min(0.8, d / 4) : 0.1;
        } catch (e) {
          if (!grab()) fin(null);
        }
      };
      v.onloadedmetadata = seek;
      v.onloadeddata = () => {
        if (!seeking) seek();
      };
      v.onseeked = () => {
        if (!grab()) fin(null);
      };
      v.onerror = () => fin(null);
      timers.push(setTimeout(() => {
        if (!seeking) {
          try {
            const p = v.play();
            if (p) p.then(() => v.pause()).catch(() => {
            });
          } catch (e) {
          }
        }
      }, 1500));
      timers.push(setTimeout(() => {
        if (!grab()) fin(null);
      }, 8e3));
      document.body.append(v);
      v.src = url;
    });
  }
  function capturePoster(rec) {
    if (rec.poster || rec.posterBusy || !rec.url) return;
    rec.posterBusy = true;
    videoFrame(rec.url).then((f) => {
      rec.posterBusy = false;
      if (!f) {
        rec.posterFail = true;
        return;
      }
      rec.poster = blobUrl(f.blob);
      if (!rec.w) {
        rec.w = f.w;
        rec.h = f.h;
      }
      if (!rec.dur && f.dur) rec.dur = f.dur;
      if (!rec.thumb) rec.thumb = f.tiny;
      if (rec.row && rec.row.isConnected && rec.url) renderFile(rec);
      Hist.touch();
    });
  }
  function renderFile(rec) {
    const k = kindOf(rec.mime), b = rec.bubble;
    b.className = "bubble";
    b.replaceChildren();
    rec.stEl = null;
    if (rec.state === "gone") {
      b.className = "bubble ph-file";
      b.append(h("div", { class: "phf", text: snipOf({ kind: "f", fk: rec.voice ? "voice" : k, name: rec.name }) }), h("small", { text: "No longer on this device" }));
      return;
    }
    const busy = ["sending", "wait", "loading"].includes(rec.state);
    const tapFetch = () => rec.state === "idle" ? rec.lazy ? ensureUrl(rec).then((ok) => {
      if (!ok) return;
      if (k === "video" && window.NeshVideo) NeshVideo.open(rec);
      else if (k === "image") openLightbox(rec);
    }) : fetchBlob(rec) : rec.state === "error" && rec.retry ? rec.retry() : null;
    if ((k === "image" || k === "video") && rec.state !== "error") {
      b.classList.add("has-media");
      const ar = rec.w && rec.h ? Math.min(2, Math.max(0.5, rec.w / rec.h)) : k === "video" ? 1.6 : 1;
      const m = h("div", { class: "media " + k + (rec.url ? " ready" : " pending") });
      m.style.setProperty("--ar", ar);
      const still = k === "video" && rec.poster;
      if (still) m.append(h("img", { class: "full in", src: rec.poster, alt: "", draggable: "false", decoding: "async" }));
      else if (rec.thumb) m.append(h("img", { class: "ph", src: rec.thumb, alt: "", draggable: "false" }));
      if (rec.url && k === "image") {
        m.onclick = () => openLightbox(rec);
        m.append(h("img", { class: "full", src: rec.url, alt: rec.name, decoding: "async", draggable: "false", onload: (ev) => ev.target.classList.add("in") }));
      } else if (rec.url) {
        m.append(h("div", { class: "vplay" }, icon("play")), h("div", { class: "vbadge" }, h("b", { text: fmtDur(rec.dur) })));
        m.onclick = () => window.NeshVideo ? NeshVideo.open(rec) : null;
        if (!rec.poster) capturePoster(rec);
      } else m.onclick = tapFetch;
      if (!rec.url && k === "video") m.append(h("div", { class: "vplay" }, icon("play")), h("div", { class: "vbadge" }, h("b", { text: rec.lazy ? fmtDur(rec.dur) || fmtSize(rec.size) : fmtSize(rec.size) })));
      if (!rec.url && !rec.lazy || busy) m.append(ring(rec));
      b.append(m);
      return;
    }
    if (k === "audio" && rec.state !== "error") {
      b.classList.add("has-audio");
      b.append(audioPlayer(rec));
      return;
    }
    const st = h("small", { text: statusText(rec) });
    rec.stEl = st;
    const act = rec.url && !busy ? h("span", { class: "fact" }, icon("download")) : busy ? ring(rec) : h("span", { class: "fact" }, icon(rec.state === "error" ? "x" : "download"));
    b.append(h(
      "div",
      { class: "file tap" + (rec.state === "error" ? " err" : ""), role: "button", tabindex: "0", onclick: () => {
        if (rec.url && rec.state === "ready") return saveRec(rec);
        Promise.resolve(tapFetch()).then(() => {
          if (rec.url && rec.state === "ready") saveRec(rec);
        });
      } },
      h("div", { class: "fi" }, h("span", { class: "ext", text: extLabel(rec.name) })),
      h("div", { class: "fm" }, h("b", { text: rec.name }), st),
      act
    ));
    if (rec.state === "sending") b.append(h("div", { class: "prog" }, h("i")));
  }
  async function fetchBlob(rec) {
    if (rec.url || rec.state === "loading" || !rec.bl) return;
    const room = S.room;
    rec.state = "loading";
    rec.progress = 0;
    rec.err = "";
    renderFile(rec);
    try {
      const u8 = await NeshBlossom.download(rec.bl.servers, rec.bl.hash, rec.bl.key, room, (p) => setProgress(rec, p));
      if (S.room !== room) return;
      const got = new Blob([u8], { type: rec.mime });
      rec.url = blobUrl(got);
      rec.state = "ready";
      rec.done = true;
      rec.progress = 1;
      renderFile(rec);
      keepFile(rec, got);
      haptic(12);
      if (window.NeshSave) NeshSave.auto(rec);
      if (nearBottom()) toBottom(false);
    } catch (e) {
      console.warn("download", e);
      rec.state = "idle";
      rec.err = "failed, tap to retry";
      renderFile(rec);
    }
  }
  function sendFile(file, opts = {}) {
    return sendFileRaw(file, opts).catch((err) => {
      console.warn("sendFile", err);
      toast("Could not send that file — please try again", 4200);
    });
  }
  async function sendFileRaw(file, opts = {}) {
    const peers = [...S.peers.values()];
    if (!peers.length) return toast("Nobody else is here yet — send the invite first");
    if (file.size > CFG.maxDirect) return toast("Max file size is 80 MB");
    if (!file.size) return toast("That file is empty");
    const prep = await NeshStrip.prepare(file, opts);
    if (prep.warn) toast(prep.warn, 5200);
    if (prep.clean && window.NeshShield) window.NeshShield.bump("f");
    const blob = prep.blob, mime = prep.mime || "application/octet-stream";
    const direct = peers.filter((e) => isOpen(e) || S.direct && hopFor(e));
    const via = peers.filter((e) => !direct.includes(e));
    const canBl = BL.length > 0 && blob.size <= CFG.maxBlossom;
    if (!direct.length && !canBl) return toast(BL.length ? `Files over ${fmtSize(CFG.maxBlossom)} need a direct link. Wait for “direct” in the header.` : "No file server is set up. Add Blossom servers in config.php.", 5200);
    const tid = rid(12), dur = prep.dur || opts.dur || 0;
    const wire = { tid, ts: nextTs(), name: prep.name, size: blob.size, mime, voice: !!opts.voice, ttl: S.ttl };
    if (prep.w) {
      wire.w = prep.w;
      wire.h = prep.h;
    }
    if (dur) wire.dur = +(+dur).toFixed(1);
    if (prep.wf) wire.wf = prep.wf;
    if (prep.thumb) wire.thumb = prep.thumb;
    const url0 = blobUrl(blob);
    let vf = null;
    if (mime.startsWith("video/")) {
      vf = await Promise.race([videoFrame(url0), sleep(2200).then(() => null)]);
      if (vf) {
        if (!wire.w) {
          wire.w = vf.w;
          wire.h = vf.h;
        }
        if (!wire.dur && vf.dur) wire.dur = +vf.dur.toFixed(1);
        wire.thumb = vf.tiny;
      }
    }
    const rec = fileRow({ ...wire, whoId: S.me.id, who: S.me.name, me: true, url: url0, state: "sending", progress: 0, done: false });
    if (vf) rec.poster = blobUrl(vf.blob);
    S.lastAct = Date.now();
    const jobs = [];
    if (direct.length) jobs.push((onP) => streamFile({ list: direct }, blob, wire, onP));
    if (via.length && canBl) jobs.push((onP) => blossomSend(via, blob, wire, rec, onP));
    const skipped = via.length && !canBl ? via : [];
    const prog = jobs.map(() => 0);
    const results = await Promise.all(jobs.map((run, i) => run((r) => {
      prog[i] = r;
      setProgress(rec, prog.reduce((a, c) => a + c, 0) / prog.length);
    }).then(() => true, async (err) => {
      console.warn(err);
      if (i === 0 && direct.length && canBl) {
        try {
          prog[i] = 0;
          await blossomSend(direct, blob, wire, rec, (r) => {
            prog[i] = r;
            setProgress(rec, prog.reduce((a, c) => a + c, 0) / prog.length);
          });
          return true;
        } catch (e2) {
          console.warn("fallback", e2);
        }
      }
      return false;
    })));
    if (results.some(Boolean)) {
      rec.state = "ready";
      rec.done = true;
      rec.progress = 1;
      renderFile(rec);
      arm(rec.row, rec.meta, S.ttl, rec);
      keepFile(rec, blob);
      haptic([10, 20, 10]);
    } else {
      rec.state = "error";
      rec.err = "Could not send — tap to retry";
      rec.retry = () => {
        rec.row.remove();
        unreg(rec.row);
        S.msgCount = Math.max(0, S.msgCount - 1);
        sendFile(file, opts);
      };
      renderFile(rec);
    }
    if (skipped.length && results.some(Boolean)) toast(`${skipped.map(peerName).join(", ")} can’t get files over ${fmtSize(CFG.maxBlossom)} until linked directly`, 5e3);
    toBottom(false);
  }
  async function sendRetry(list, obj, tries = 3) {
    let err;
    for (let i = 0; i < tries; i++) {
      try {
        return await sendTo(list, obj);
      } catch (e) {
        err = e;
        await sleep(600 * (i + 1));
      }
    }
    throw err;
  }
  async function blossomSend(list, blob, wire, rec, onP) {
    await sendRetry(list, { t: "bf", ...wire });
    let up;
    try {
      try {
        up = await NeshBlossom.upload(BL, blob, S.room, { onProgress: onP, parallel: 2 });
      } catch (e1) {
        console.warn("upload retry", e1);
        await sleep(1500);
        up = await NeshBlossom.upload(BL, blob, S.room, { onProgress: onP, parallel: 2 });
      }
    } catch (e2) {
      sendTo(list, { t: "bx", tid: wire.tid }).catch(() => {
      });
      throw e2;
    }
    rec.hash = up.hash;
    rec.servers = up.servers;
    rec.sk = up.sk;
    Ledger.add(S.room, S.tt, { h: up.hash, d: toB64(up.sk) });
    const { thumb, ...rest } = wire;
    await sendRetry(list, { t: "br", ...rest, hs: up.hash, k: toB64(up.key), dk: toB64(up.sk), s: up.servers.slice() }, 4);
    up.all.then(() => {
      rec.servers = up.servers;
    });
  }
  function blobTargets(m) {
    const s = (Array.isArray(m.s) ? m.s : []).filter((x) => BL.includes(x));
    return [...s, ...BL.filter((x) => !s.includes(x))];
  }
  function adoptIncoming(tid, from) {
    const t = S.incoming.get(tid);
    if (!t || t.from !== from || S.blobs.has(tid)) return;
    S.incoming.delete(tid);
    t.rec.from = from;
    t.rec.state = "wait";
    t.rec.err = "";
    S.blobs.set(tid, t.rec);
    renderFile(t.rec);
  }
  function startBlob(from, e, m) {
    const meta = cleanMeta(m);
    if (meta) adoptIncoming(meta.tid, from);
    if (!meta || S.blobs.has(meta.tid)) return;
    S.blobs.set(meta.tid, fileRow({ ...meta, whoId: from, who: peerName(e), me: false, state: "wait", progress: 0, done: false, from }));
    notify();
  }
  function failRec(rec, msg) {
    if (!rec || rec.url || rec.state === "ready") return;
    rec.state = "error";
    rec.err = msg;
    renderFile(rec);
  }
  function dropBlob(from, tid) {
    if (typeof tid !== "string") return;
    const rec = S.blobs.get(tid);
    if (rec && rec.from === from && rec.state === "wait") failRec(rec, "Sender could not upload this file");
  }
  setInterval(() => {
    const now = Date.now();
    for (const rec of S.blobs.values()) {
      if (rec.state === "wait") {
        rec.waitAt = rec.waitAt || now;
        if (now - rec.waitAt > 3 * 60 * 1e3) failRec(rec, "Sender never finished uploading");
      }
    }
    for (const [tid, t] of S.incoming) {
      if (now - (t.last || now) > 30 * 1e3) {
        S.incoming.delete(tid);
        t.rec.from = t.from;
        if (!S.blobs.has(tid)) S.blobs.set(tid, t.rec);
        failRec(t.rec, "Transfer interrupted — waiting for a retry");
      }
    }
  }, 5e3);
  function readyBlob(from, e, m) {
    const meta = cleanMeta(m);
    if (!meta || typeof m.hs !== "string" || !/^[0-9a-f]{64}$/.test(m.hs) || typeof m.k !== "string") return;
    let key;
    try {
      key = fromB64(m.k);
    } catch {
      return;
    }
    if (key.length !== 32) return;
    adoptIncoming(meta.tid, from);
    let rec = S.blobs.get(meta.tid);
    if (rec && rec.from !== from) return;
    if (!rec) {
      rec = fileRow({ ...meta, whoId: from, who: peerName(e), me: false, state: "wait", progress: 0, done: false, from });
      S.blobs.set(meta.tid, rec);
      notify();
    }
    if (typeof m.dk === "string") {
      try {
        const d = fromB64(m.dk);
        if (d.length === 32) {
          rec.dk = d;
          rec.hash = m.hs;
          rec.servers = rec.servers || blobTargets(m);
          Ledger.add(S.room, S.tt, { h: m.hs, d: m.dk });
        }
      } catch {
      }
    }
    if (rec.bl) return;
    rec.bl = { hash: m.hs, key, servers: blobTargets(m) };
    rec.servers = rec.bl.servers;
    rec.hash = m.hs;
    rec.state = "idle";
    if (!rec.armed) {
      rec.armed = true;
      arm(rec.row, rec.meta, meta.ttl, rec);
    }
    const k = kindOf(rec.mime);
    if ((k === "image" || k === "audio") && rec.size <= autoMax()) fetchBlob(rec);
    else renderFile(rec);
  }
  async function streamFile(g, file, wire, onProg) {
    await sendRetry(g.list, { t: "fmeta", ...wire });
    let idx = 0, off = 0;
    const step = CFG.dcChunk, from = S.ctx.id;
    const head = new Uint8Array(16);
    for (let i = 0; i < 12; i++) head[i] = wire.tid.charCodeAt(i);
    while (off < file.size) {
      const end = Math.min(off + step, file.size);
      const data = new Uint8Array(await file.slice(off, end).arrayBuffer());
      const body = new Uint8Array(16 + data.length);
      body.set(head);
      new DataView(body.buffer).setUint32(12, idx++);
      body.set(data, 16);
      for (const e of g.list) await deliver(e, 1, body);
      off = end;
      onProg(off / file.size);
    }
    await sendRetry(g.list, { t: "fend", tid: wire.tid });
  }
  function startIncoming(from, e, m) {
    const meta = cleanMeta(m);
    if (!meta || meta.size > CFG.maxDirect) return;
    const rec = fileRow({ ...meta, whoId: from, who: peerName(e), me: false, state: "loading", progress: 0, done: false });
    S.incoming.set(meta.tid, { from, rec, parts: [], got: 0, size: meta.size, mime: meta.mime, raf: 0, ttl: meta.ttl, last: Date.now() });
    notify();
  }
  function addPart(t, idx, buf) {
    t.last = Date.now();
    if (t.parts[idx]) return;
    t.parts[idx] = buf;
    t.got += buf.byteLength;
    if (t.got > t.size + 65536) {
      t.rec.state = "error";
      t.rec.err = "Transfer failed";
      renderFile(t.rec);
      return;
    }
    if (!t.raf) t.raf = requestAnimationFrame(() => {
      t.raf = 0;
      setProgress(t.rec, t.got / t.size);
    });
  }
  function finishIncoming(tid) {
    const t = S.incoming.get(tid);
    if (!t) return;
    S.incoming.delete(tid);
    const rec = t.rec;
    if (t.got < t.size) {
      rec.state = "error";
      rec.err = "Transfer incomplete";
      renderFile(rec);
      return;
    }
    const whole = new Blob(t.parts.filter(Boolean), { type: t.mime });
    rec.url = blobUrl(whole);
    rec.state = "ready";
    rec.done = true;
    rec.progress = 1;
    renderFile(rec);
    keepFile(rec, whole);
    haptic(12);
    if (window.NeshSave) NeshSave.auto(rec);
    arm(rec.row, rec.meta, t.ttl, rec);
    if (nearBottom()) toBottom(false);
  }
  const lb = $("#lightbox");
  function openLightbox(rec) {
    $("img", lb).src = rec.url;
    const a = $("#lb-dl");
    a.href = rec.url;
    a.download = rec.name;
    lb.hidden = false;
  }
  const closeLB = () => {
    lb.hidden = true;
    $("img", lb).removeAttribute("src");
  };
  $("#lb-close").onclick = closeLB;
  lb.onclick = (e) => {
    if (e.target === lb) closeLB();
  };
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!lb.hidden) closeLB();
      else if (!$("#modal").hidden && !S.guest && !(S.pair && !S.pair.ok)) closeModal();
      else closeSide();
    }
  });
  $("#btn-mic").onclick = startRec;
  $("#rec-cancel").onclick = () => cancelRec(false);
  $("#rec-send").onclick = () => stopRec();
  async function startRec() {
    if (!S.peers.size) return toast("Nobody else is here yet — send the invite first");
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return micHelp(window.isSecureContext === false ? "insecure" : "browser");
    if (window.isSecureContext === false && !/^(localhost|127\.|\[::1\])/.test(location.hostname)) return micHelp("insecure");
    try {
      const ps = navigator.permissions && await navigator.permissions.query({ name: "microphone" });
      if (ps && ps.state === "denied") return micHelp("denied");
    } catch {
    }
    try {
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      } catch (e0) {
        if (e0 && (e0.name === "OverconstrainedError" || e0.name === "TypeError")) stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        else throw e0;
      }
      const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find((m) => MediaRecorder.isTypeSupported(m)) || "";
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : void 0);
      const R = S.rec = { rec, stream, chunks: [], t0: Date.now(), cancelled: false, timer: 0 };
      rec.ondataavailable = (e) => e.data.size && R.chunks.push(e.data);
      rec.onstop = () => {
        clearInterval(R.timer);
        stream.getTracks().forEach((t) => t.stop());
        document.body.classList.remove("recording");
        $("#rec-bar").hidden = true;
        $("#comp-main").classList.remove("away");
        if (!R.cancelled && R.chunks.length && Date.now() - R.t0 > 600) {
          const type = rec.mimeType || "audio/webm";
          const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
          sendFile(new File(R.chunks, `voice-note.${ext}`, { type }), { voice: true, dur: (Date.now() - R.t0) / 1e3 });
        }
        S.rec = null;
      };
      rec.onerror = () => {
        toast("Recording stopped unexpectedly", 3200);
        cancelRec(true);
      };
      rec.start(500);
      document.body.classList.add("recording");
      $("#rec-bar").hidden = false;
      $("#comp-main").classList.add("away");
      const tick2 = () => {
        const s = Math.floor((Date.now() - R.t0) / 1e3);
        $("#rec-time").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
        if (s >= 300) stopRec();
      };
      tick2();
      R.timer = setInterval(tick2, 250);
      haptic(15);
    } catch (e) {
      const n = e && e.name;
      micHelp(n === "NotAllowedError" || n === "SecurityError" ? "denied" : n === "NotFoundError" || n === "DevicesNotFoundError" ? "nodevice" : n === "NotReadableError" || n === "AbortError" ? "busy" : "other");
    }
  }
  function micHelp(kind) {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), android = /Android/.test(navigator.userAgent);
    const T2 = {
      denied: [
        "Microphone is blocked",
        "Nesh can’t hear you because the browser is blocking the microphone for this site. Nothing was recorded.",
        ios ? ["Open Settings › Safari › Microphone and choose Ask or Allow.", "Or tap “aA” in the address bar › Website Settings › Microphone › Allow.", "Come back and tap Try again."] : window.NeshNative ? ["Open Android Settings › Apps › Nesh › Permissions.", "Set Microphone to Allow.", "Come back and tap Try again."] : android ? ["Tap the lock icon in the address bar › Permissions › Microphone › Allow.", "If it still fails: Settings › Apps › your browser › Permissions › Microphone.", "Come back and tap Try again."] : ["Click the lock (or tune) icon left of the address bar.", "Set Microphone to Allow.", "Reload the page, then tap Try again."]
      ],
      nodevice: ["No microphone found", "This device doesn’t seem to have a microphone, or it is unplugged.", ["Plug in or enable a microphone.", "Check the system sound input settings."]],
      busy: ["Microphone is busy", "Another app or tab is using the microphone.", ["Close calls or other apps that use the mic.", "Then tap Try again."]],
      insecure: ["Needs a secure connection", "Browsers only allow the microphone on https:// pages.", ["Open Nesh using its https:// address."]],
      browser: ["Voice notes aren’t supported here", "This browser can’t record audio.", ["Update your browser, or use Chrome, Edge, Firefox or Safari 14.1+."]],
      other: ["Couldn’t start recording", "Something went wrong starting the microphone.", ["Tap Try again.", "If it keeps happening, reload the page."]]
    }[kind] || [];
    const retry = kind === "denied" || kind === "busy" || kind === "other" || kind === "nodevice";
    modal({
      title: T2[0],
      body: [h("p", { text: T2[1] }), h("ol", { class: "steps" }, T2[2].map((t) => h("li", { text: t })))],
      actions: [{ label: "Send an audio file instead", fn: () => $("#file-in").click() }, ...retry ? [{ label: "Try again", kind: "primary", fn: () => {
        paintPerms();
        startRec();
      } }] : [{ label: "OK", kind: "primary" }]]
    });
    paintPerms();
  }
  async function permState(name) {
    try {
      if (name === "notifications") return window.Notification ? Notification.permission === "default" ? "prompt" : Notification.permission : "unsupported";
      if (name === "microphone" && !navigator.mediaDevices?.getUserMedia) return "unsupported";
      if (name === "geolocation" && !navigator.geolocation) return "unsupported";
      const r = navigator.permissions && await navigator.permissions.query({ name });
      return r ? r.state : "prompt";
    } catch {
      return "prompt";
    }
  }
  const PERMS = [["microphone", "Microphone", "Voice notes", "mic"], ["notifications", "Notifications", "Alert when a message arrives", "info"], ["geolocation", "Location", "Only for “Near me” rooms", "radio"]];
  async function enablePerm(name) {
    try {
      if (name === "microphone") {
        const st = await navigator.mediaDevices.getUserMedia({ audio: true });
        st.getTracks().forEach((t) => t.stop());
        toast("Microphone allowed");
      } else if (name === "notifications") {
        const r = await Notification.requestPermission();
        toast(r === "granted" ? "Notifications on" : "Notifications not allowed");
      } else if (name === "geolocation") await new Promise((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, { timeout: 12e3, maximumAge: 6e5 })).then(() => toast("Location allowed"));
    } catch (e) {
      if (name === "microphone") micHelp(e && e.name === "NotFoundError" ? "nodevice" : "denied");
      else toast(name === "geolocation" ? window.NeshNative ? "Location is blocked — allow it in Android Settings › Apps › Nesh" : "Location is blocked — allow it in the address bar" : "Not allowed", 3200);
    }
    paintPerms();
  }
  async function paintPerms() {
    const box = $("#perm-list");
    if (!box) return;
    const rows = [];
    for (const [id, label, sub, ic] of PERMS) {
      const st = await permState(id);
      const txt = { granted: "Allowed", denied: "Blocked", prompt: "Ask", unsupported: "Not available" }[st] || "Ask";
      const btn = st === "granted" || st === "unsupported" ? null : h("button", { class: "btn sm", type: "button", text: st === "denied" ? "How to fix" : "Allow", onclick: () => st === "denied" ? id === "microphone" ? micHelp("denied") : window.NeshNative ? NeshNative.openAppSettings() : toast("Tap the lock icon in the address bar and set " + label + " to Allow", 4200) : enablePerm(id) });
      rows.push(h("div", { class: "perm" }, icon(ic), h("span", { class: "perm-t" }, h("b", { text: label }), h("small", { text: sub })), h("span", { class: "pill " + (st === "granted" ? "ok" : st === "denied" ? "bad" : ""), text: txt }), btn));
    }
    box.replaceChildren(...rows);
  }
  paintPerms();
  addEventListener("focus", paintPerms);
  function stopRec() {
    if (S.rec && S.rec.rec.state !== "inactive") S.rec.rec.stop();
  }
  function cancelRec(silent) {
    if (!S.rec) return;
    S.rec.cancelled = true;
    try {
      S.rec.rec.state !== "inactive" && S.rec.rec.stop();
    } catch {
    }
    if (!silent) haptic(8);
  }
  const peerEls = /* @__PURE__ */ new Map();
  let headKey = "";
  const PXS = { state: PROXY ? "checking" : "none", at: 0, p: null };
  const pxFetch = (path, opt = {}) => fetch(PROXY + path, { credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store", signal: AbortSignal.timeout(6e3), ...opt });
  function checkProxy(force) {
    if (!PROXY) {
      paintPx();
      return Promise.resolve("none");
    }
    if (!force && PXS.p && Date.now() - PXS.at < 6e5) return PXS.p;
    PXS.at = Date.now();
    PXS.state = "checking";
    paintPx();
    PXS.p = (async () => {
      let st = "down";
      try {
        const r = await pxFetch("/whoami");
        st = r.ok ? "ok" : "blocked";
      } catch {
        try {
          await pxFetch("/health", { mode: "no-cors" });
          st = "blocked";
        } catch {
          st = "down";
        }
      }
      PXS.state = st;
      PXS.at = Date.now();
      paintPx();
      return st;
    })();
    return PXS.p;
  }
  function paintPx() {
    const b = $("#px-status");
    if (!b) return;
    const st = PXS.state, t = $(".px-t", b), sm = $(".px-s", b);
    b.dataset.s = st;
    const T_ = {
      checking: ["Checking proxy…", ""],
      ok: ["Proxy active", "Your IP is hidden from servers"],
      none: ["IP is revealed", "Use a VPN to hide it"],
      down: ["Proxy not responding", "Chat is paused · use a VPN meanwhile"],
      blocked: ["Proxy refuses this site", "Check ALLOWED_ORIGIN in the worker"]
    }[st] || ["", ""];
    t.textContent = T_[0];
    sm.textContent = T_[1];
  }
  let myIpAt = 0, myIpP = null;
  function probeMyIp() {
    if (myIpP && Date.now() - myIpAt < 6e4) return myIpP;
    myIpAt = Date.now();
    myIpP = new Promise((res) => {
      let pc, done = false;
      const found = /* @__PURE__ */ new Set();
      const fin = () => {
        if (done) return;
        done = true;
        try {
          pc && pc.close();
        } catch {
        }
        res([...found]);
      };
      try {
        pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.cloudflare.com:3478" }] });
      } catch {
        return fin();
      }
      pc.createDataChannel("i");
      pc.onicecandidate = (e) => {
        if (!e.candidate) return fin();
        const m = /candidate:\S+ \d+ \S+ \d+ (\S+) \d+ typ srflx/.exec(e.candidate.candidate);
        if (m) {
          found.add(m[1]);
          if (found.size >= 2) fin();
        }
      };
      pc.createOffer().then((o) => pc.setLocalDescription(o)).catch(fin);
      setTimeout(fin, 4e3);
    });
    return myIpP;
  }
  async function peerRoute(e) {
    if (!e || !e.pc || !isOpen(e)) return null;
    try {
      const st = await e.pc.getStats(), by = /* @__PURE__ */ new Map();
      let pair = null;
      st.forEach((r) => by.set(r.id, r));
      st.forEach((r) => {
        if (r.type === "transport" && r.selectedCandidatePairId) pair = by.get(r.selectedCandidatePairId) || pair;
      });
      if (!pair) st.forEach((r) => {
        if (!pair && r.type === "candidate-pair" && r.state === "succeeded" && (r.selected || r.nominated)) pair = r;
      });
      if (!pair) return null;
      const rc = by.get(pair.remoteCandidateId), lc = by.get(pair.localCandidateId);
      return { remote: rc ? rc.candidateType : "", local: lc ? lc.candidateType : "", ip: rc ? rc.address || rc.ip || "" : "" };
    } catch {
      return null;
    }
  }
  const netLine = (label, text, cls) => h("div", { class: "netline" }, h("span", { class: "nl-k", text: label }), h("span", { class: "nl-v" + (cls ? " " + cls : ""), text }));
  async function paintMyNet() {
    const box = $("#my-net");
    box.hidden = false;
    box.replaceChildren(netLine("Checking…", "Looking at how you are connected"));
    const st = await checkProxy(true), rows = [];
    if (st === "ok") {
      rows.push(netLine("Servers see", "Using a proxy", "good"));
      rows.push(netLine("Your IP", "Hidden from relays and storage", "good"));
      rows.push(netLine("Other people", S.wan ? "Reach you through a private relay" : "Only devices on your own WiFi can link to you", "good"));
    } else {
      const ips = S.wan || !PROXY ? await probeMyIp() : [];
      rows.push(netLine("Servers", st === "none" ? "No proxy — direct connection" : st === "blocked" ? "Proxy refuses this site" : "Proxy not responding", "warn"));
      rows.push(netLine("Your IP", ips.length ? ips.join(" · ") : "Could not detect", ips.length ? "warn" : ""));
      rows.push(netLine("Seen by", ips.length ? "Relays, STUN servers and people you link to directly" : "—"));
      rows.push(netLine("Tip", "Use a VPN to hide it"));
    }
    box.replaceChildren(...rows);
  }
  $("#px-status").onclick = () => {
    const b = $("#my-net");
    if (!b.hidden && b.dataset.open === "1") {
      b.hidden = true;
      b.dataset.open = "0";
      checkProxy(true);
      return;
    }
    b.dataset.open = "1";
    paintMyNet();
  };
  paintPx();
  checkProxy(true);
  setInterval(() => {
    if (!document.hidden) checkProxy(false);
  }, 6e5);
  addEventListener("online", () => checkProxy(true));
  async function paintPeerNet(e, box) {
    box.hidden = false;
    box.replaceChildren(netLine("Checking…", "Reading the live connection"));
    const [st, r] = await Promise.all([checkProxy(true), peerRoute(e)]), rows = [], m = mode(e);
    if (r && (r.local === "relay" || r.remote === "relay")) {
      rows.push(netLine("Their IP", "Using a proxy", "good"));
      rows.push(netLine("Route", "Through a private relay — neither side sees the other’s IP", "good"));
    } else if (r && r.ip) {
      const local = /\.local$/i.test(r.ip) || isLocalAddr(r.ip);
      rows.push(netLine("Their IP", r.ip, local ? "" : "warn"));
      rows.push(netLine("Route", local ? "Same network — private address only" : "Direct link — their public address is visible to your device", local ? "good" : "warn"));
    } else if (m === "friend") {
      rows.push(netLine("Their IP", "Not visible", "good"));
      rows.push(netLine("Route", "Passed along by another device in the room"));
    } else {
      rows.push(netLine("Their IP", st === "ok" ? "Using a proxy" : "Not visible to you", "good"));
      rows.push(netLine("Route", m === "connecting" ? "Setting up a direct link — messages already work" : "Sealed messages pass through relays"));
    }
    rows.push(netLine("Servers see", st === "ok" ? "Using a proxy — your IP stays hidden" : st === "none" ? "Their IP, unless they use a VPN" : "Proxy problem — see status below", st === "ok" ? "good" : "warn"));
    box.replaceChildren(...rows);
  }
  function updatePeersUI() {
    const list = $("#people-list");
    for (const [id, el] of [...peerEls]) if (!S.peers.has(id)) {
      el.remove();
      peerEls.delete(id);
    }
    for (const e of S.peers.values()) {
      let li = peerEls.get(e.id);
      if (!li) {
        const det = h("div", { class: "netcard", hidden: true });
        const ib = h("button", { class: "btn icon sm ipbtn", type: "button", "aria-label": "Show IP and connection details", title: "What can servers and people see of this person’s IP?" }, icon("info"));
        ib.onclick = () => {
          if (!det.hidden && det.dataset.open === "1") {
            det.hidden = true;
            det.dataset.open = "0";
            return;
          }
          det.dataset.open = "1";
          paintPeerNet(S.peers.get(e.id) || e, det);
        };
        li = h("li", {}, avatar(e.id, "", "sm"), h("div", { class: "nm" }), h("span", { class: "link-badge" }), ib, det);
        list.appendChild(li);
        peerEls.set(e.id, li);
      }
      $(".av", li).textContent = initial(e.name);
      $(".nm", li).textContent = peerName(e);
      const m = mode(e), b = $(".link-badge", li);
      b.className = `link-badge ${m}`;
      b.textContent = m === "direct" ? "Direct" : m === "friend" ? "Via friend" : m === "relay" ? "Relay" : "Linking";
      b.title = m === "direct" ? "Straight to their device. No server in between." : m === "friend" ? "Passed along by a friend’s device. They can’t read it." : m === "relay" ? "Sealed and passed through the server (still end-to-end encrypted)" : "Setting up a direct link — messages already work";
    }
    $("#people-count").textContent = S.peers.size + 1;
    paintCfg();
    const key = [S.me.id, S.me.name, ...[...S.peers.values()].map((p) => p.id + p.name)].join("|");
    if (key !== headKey) {
      headKey = key;
      const hd = $("#head-avatars");
      hd.replaceChildren(...[{ id: S.me.id, name: S.me.name }, ...[...S.peers.values()].map((p) => ({ id: p.id, name: p.name }))].slice(0, 5).map((p) => {
        const a = avatar(p.id, p.name);
        a.title = p.name;
        return a;
      }));
    }
  }
  function updateStatus() {
    if (!S.room) return;
    const list = [...S.peers.values()], modes = list.map(mode), n = list.length + 1;
    {
      const cb = $("#btn-call");
      if (cb) cb.hidden = !S.duo;
    }
    Bond.paint();
    const sub = $("#chat-sub"), em = $("em", sub);
    sub.className = "sub-line";
    const via = IS_PHP ? "via relay" : "via relays";
    if (!S.net) {
      sub.classList.add("off");
      em.textContent = IS_PHP ? "Server unreachable — retrying" : "Relays unreachable — retrying";
    } else if (!list.length) em.textContent = "Sealed · waiting for people";
    else if (modes.every((m) => m === "direct")) {
      sub.classList.add("on");
      em.textContent = `Sealed · ${n} here · direct`;
    } else if (modes.every((m) => m === "direct" || m === "friend")) {
      sub.classList.add("on");
      em.textContent = `Sealed · ${n} here · via friends`;
    } else if (!modes.includes("relay")) {
      sub.classList.add("on");
      em.textContent = `Sealed · ${n} here · linking`;
    } else {
      sub.classList.add("relay");
      em.textContent = `Sealed · ${n} here · ${modes.some((m) => m === "direct" || m === "friend") ? "mixed" : via}`;
    }
    updatePeersUI();
  }
  (async function boot() {
    syncComposer();
    $("#row-discover").hidden = !IS_PHP;
    $("#row-lobby").hidden = !T.lobby;
    $("#scope-bar").hidden = !T.lobby;
    $("#nearby-title").textContent = T.lobby ? "Rooms around the world" : "Nearby on your WiFi";
    $("#hint-wan").hidden = IS_PHP;
    if (PROXY) $("#hint-wan").textContent = "Lets people on other networks connect through a private relay. Nobody — not them, not public servers — sees your IP address. Devices on the same WiFi still link directly. Off keeps links on your WiFi only.";
    paintScope();
    if (store.get("nesh.debug") === "1") window.__nesh = { S, T, hopFor, mode, isOpen };
    if (!window.isSecureContext || !crypto?.subtle) {
      $("#btn-create").disabled = true;
      $("#btn-join").disabled = true;
      modal({ title: "Nesh needs a secure connection", body: h("p", { text: "Encryption only works over HTTPS (or localhost). Open this page with https:// so nothing you type can be read on the way." }), actions: [] });
      return;
    }
    sweepBurned();
    const q = new URLSearchParams(location.search), room = (q.get("room") || "").toUpperCase();
    const hash = new URLSearchParams(location.hash.slice(1)), k = hash.get("k");
    const last = store.get("nesh.last"), saved = Rooms.all().find((r) => r.room === last);
    if (/^[A-Z0-9]{6}$/.test(room)) {
      history.replaceState(null, "", location.pathname);
      showView("home");
      if (k) {
        try {
          const sec = fromB64u(k);
          if (secOk(sec)) return joinRoom(room, sec, false, hash.get("d") === "1" ? 1 : 0);
        } catch {
        }
        toast("That invite link is damaged. Ask for a new one.", 4500);
        return;
      }
      codeInput.value = room;
      $("#btn-join").disabled = false;
      return knock(room);
    }
    if (saved) {
      try {
        const sec = fromB64u(saved.k);
        if (secOk(sec)) {
          showView("home");
          return joinRoom(saved.room, sec, true, saved.d || 0);
        }
      } catch {
      }
      store.set("nesh.last", "");
    }
    showView("home");
  })();
  const KIT_P = "NESHKIT1.", KIT_AAD = new TextEncoder().encode("nesh-kit-1");
  const kitKey = async (pass, salt) => {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(pass).normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 4e5, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  };
  async function kitExport(pass) {
    const rooms = Rooms.all();
    if (!rooms.length) throw new Error("You have no saved rooms yet");
    pass = String(pass).trim();
    if (pass.length < 10) throw new Error("Use a passphrase with at least 10 characters");
    const body = new TextEncoder().encode(JSON.stringify({ v: 1, r: rooms.map((r) => [r.room, r.k, r.d || 0]) }));
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: KIT_AAD }, await kitKey(pass, salt), body));
    const out = new Uint8Array(28 + ct.length);
    out.set(salt, 0);
    out.set(iv, 16);
    out.set(ct, 28);
    return KIT_P + toB64u(out);
  }
  async function kitImport(text, pass) {
    const t = String(text).replace(/[\s\u200b-\u200d\ufeff]+/g, "");
    if (!t.startsWith(KIT_P)) throw new Error("This does not look like a Nesh recovery kit");
    let raw;
    try {
      raw = fromB64u(t.slice(KIT_P.length));
    } catch {
      throw new Error("This kit is damaged");
    }
    if (raw.length < 45 || raw.length > 65536) throw new Error("This kit is damaged");
    let plain;
    const tries = [String(pass)];
    if (String(pass).trim() !== String(pass)) tries.push(String(pass).trim());
    for (const pw of tries) {
      try {
        plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw.slice(16, 28), additionalData: KIT_AAD }, await kitKey(pw, raw.slice(0, 16)), raw.slice(28));
        break;
      } catch {
      }
    }
    if (!plain) throw new Error("Wrong passphrase, or the kit is damaged");
    let o;
    try {
      o = JSON.parse(new TextDecoder().decode(plain));
    } catch {
      throw new Error("This kit is damaged");
    }
    if (!o || o.v !== 1 || !Array.isArray(o.r)) throw new Error("This kit is damaged");
    const have = new Set(Rooms.all().map((r) => r.room));
    let added = 0, skipped = 0;
    for (const e of o.r.slice().reverse()) {
      if (!Array.isArray(e) || !/^[A-Z0-9]{6}$/.test(e[0]) || typeof e[1] !== "string") {
        skipped++;
        continue;
      }
      let ok = false;
      try {
        ok = secOk(fromB64u(e[1]));
      } catch {
      }
      if (!ok || have.has(e[0])) {
        skipped++;
        continue;
      }
      Rooms.save(e[0], e[1], e[2] === 1 || e[2] === 2 ? e[2] : 0);
      have.add(e[0]);
      added++;
    }
    renderMyRooms();
    return { added, skipped };
  }
  window.NeshApp = {
    kitExport,
    kitImport,
    rooms: () => Rooms.all().map((r) => ({ room: r.room, d: r.d || 0 })),
    async open(code) {
      const r = Rooms.all().find((x) => x.room === code);
      if (!r) return false;
      try {
        const sec = fromB64u(r.k);
        if (!secOk(sec)) return false;
        await joinRoom(r.room, sec, true, r.d || 0);
        return S.room === code;
      } catch {
        return false;
      }
    },
    sendFiles(files) {
      for (const f of files) sendFile(f);
    },
    setText(t) {
      const i = $("#msg-input");
      i.value = t;
      i.dispatchEvent(new Event("input", { bubbles: true }));
    }
  };
})();
