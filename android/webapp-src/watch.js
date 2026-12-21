(() => {
  "use strict";
  const N = window.NeshWatch;
  if (!N) return;
  const enc = new TextEncoder(), dec = new TextDecoder();
  const KIND_M = 7438, DAY = 864e5, MAX_BACK = 8 * DAY, SKEW_BLUR = 3 * 3600 + 300;
  const MID_RE = /^[A-Za-z0-9]{8,16}$/;
  let CONF = {};
  try {
    CONF = JSON.parse(document.getElementById("nesh-config").textContent) || {};
  } catch (e) {
  }
  const hex = (u) => [...u].map((b) => b.toString(16).padStart(2, "0")).join("");
  const sha = async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", typeof s === "string" ? enc.encode(s) : s));
  const unb64 = (s) => {
    const b = atob(s), u = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return u;
  };
  const unb64u = (s) => unb64(String(s).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(s).length + 3) % 4));
  const b64u = (u) => {
    let s = "";
    for (const x of u) s += String.fromCharCode(x);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  };
  const idOf = async (pub) => "p" + b64u(await sha(pub)).slice(0, 21);
  const ls = (k) => {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  };
  const lsj = (k) => {
    try {
      return JSON.parse(ls(k));
    } catch (e) {
      return null;
    }
  };
  const KEEP_MS = 5 * DAY;
  const wrapped = (k) => {
    const o = lsj(k);
    return o && typeof o === "object" && typeof o.t === "number" && "v" in o && Date.now() - o.t <= KEEP_MS ? o.v : null;
  };
  const ECDH = { name: "ECDH", namedCurve: "P-256" };
  const cat = (...a) => {
    const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0));
    let i = 0;
    for (const x of a) {
      o.set(x, i);
      i += x.length;
    }
    return o;
  };
  const tagOf = async (pub) => b64u((await sha(pub)).subarray(0, 6));
  async function openSealed(ch, from, o) {
    if (!ch.mks.length || typeof o.e !== "string" || typeof o.c !== "string" || !Array.isArray(o.w) || o.w.length > 64 || !ch.me) return null;
    let e, c;
    try {
      e = unb64(o.e);
      c = unb64(o.c);
    } catch (x) {
      return null;
    }
    if (e.length !== 65 || c.length < 28) return null;
    for (const k of ch.mks) {
      const hit = o.w.find((x) => Array.isArray(x) && x[0] === k.tag && typeof x[1] === "string");
      if (!hit) continue;
      try {
        const wb = unb64(hit[1]), pk = await crypto.subtle.importKey("raw", e, ECDH, false, []);
        const hk = await crypto.subtle.importKey("raw", await crypto.subtle.deriveBits({ name: "ECDH", public: pk }, k.priv, 256), "HKDF", false, ["deriveKey"]);
        const wk = await crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: enc.encode(ch.room), info: cat(enc.encode(`nesh/mbw|${from}>${ch.me}|`), e) }, hk, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
        const K = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: wb.subarray(0, 12), additionalData: enc.encode(`nesh/mbw|${ch.room}|${from}>${ch.me}`) }, wk, wb.subarray(12)));
        if (K.length !== 32) continue;
        const ck = await crypto.subtle.importKey("raw", K, "AES-GCM", false, ["decrypt"]);
        return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: c.subarray(0, 12), additionalData: enc.encode(`nesh/mbm|${ch.room}|${from}`) }, ck, c.subarray(12))));
      } catch (x) {
      }
    }
    return null;
  }
  async function derive(room, secret) {
    const base2 = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveKey", "deriveBits"]);
    const p = (info) => ({ name: "HKDF", hash: "SHA-256", salt: enc.encode(room), info: enc.encode(info) });
    return {
      wire: await crypto.subtle.deriveKey(p("nesh/v3/wire"), base2, { name: "AES-GCM", length: 256 }, false, ["decrypt"]),
      topic: hex(new Uint8Array(await crypto.subtle.deriveBits(p("nesh/v2/topic"), base2, 128)))
    };
  }
  async function wopen(key, topic, s) {
    try {
      const u = unb64(s);
      if (u.length < 12 + 16 + 4) return null;
      const pt = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: u.subarray(0, 12), additionalData: enc.encode(topic) }, key, u.subarray(12)));
      const n = new DataView(pt.buffer).getUint32(0);
      if (4 + n > pt.length) return null;
      return JSON.parse(dec.decode(pt.subarray(4, 4 + n)));
    } catch (e) {
      return null;
    }
  }
  let base = 0, count = 0, sig = "";
  const chans = /* @__PURE__ */ new Map();
  const seen = /* @__PURE__ */ new Set();
  const notified = /* @__PURE__ */ new Set();
  const conns = /* @__PURE__ */ new Map();
  const loadNotified = () => {
    const v = wrapped("nesh.wn");
    if (Array.isArray(v)) v.slice(-300).forEach((x) => typeof x === "string" && notified.add(x));
  };
  const saveNotified = () => {
    try {
      localStorage.setItem("nesh.wn", JSON.stringify({ t: Date.now(), v: [...notified].slice(-300) }));
    } catch (e) {
    }
  };
  async function plan() {
    let rooms = lsj("nesh.rooms");
    if (!Array.isArray(rooms)) rooms = [];
    const next = /* @__PURE__ */ new Map(), now = Date.now(), d0 = Math.floor(now / DAY);
    for (const r of rooms.slice(0, 20)) {
      try {
        if (!r || !/^[A-Z0-9]{6}$/.test(r.room) || typeof r.k !== "string") continue;
        if (r.d === 1) continue;
        if (ls("nesh.keep." + r.room) === "0") continue;
        const secrets = /* @__PURE__ */ new Map(), add = (u) => {
          if (u && (u.length === 16 || u.length === 32)) secrets.set(hex(u), u);
        };
        try {
          add(unb64u(r.k));
        } catch (e) {
        }
        const rs = wrapped("nesh.rs." + r.room);
        if (rs && typeof rs === "object") {
          try {
            if (typeof rs.cur === "string") add(unb64(rs.cur));
          } catch (e) {
          }
          if (Array.isArray(rs.old)) for (const o of rs.old.slice(0, 4)) {
            try {
              add(unb64(o));
            } catch (e) {
            }
          }
        }
        if (!secrets.size) continue;
        let me = "";
        const id = wrapped("nesh.id." + r.room);
        if (id && typeof id.pub === "string") {
          try {
            me = await idOf(unb64(id.pub));
          } catch (e) {
          }
        }
        const hv = wrapped("nesh.hist." + r.room) || (lsj("nesh.hist." + r.room) || {}).v;
        const hist = /* @__PURE__ */ new Set();
        if (Array.isArray(hv)) {
          for (const e of hv) if (e && typeof e.i === "string") hist.add(e.i);
        }
        const pin = r.d === 2 ? ls("nesh.pp." + r.room) || "" : "";
        const mks = [];
        const ml = wrapped("nesh.mk." + r.room);
        if (Array.isArray(ml)) for (const k of ml.slice(0, 12)) {
          try {
            const pub = unb64(k.p);
            if (pub.length === 65) mks.push({ tag: await tagOf(pub), priv: await crypto.subtle.importKey("jwk", k.j, ECDH, false, ["deriveBits"]) });
          } catch (e) {
          }
        }
        for (const u of secrets.values()) {
          const d = await derive(r.room, u);
          for (let i = -1; i <= 1; i++) {
            const t = hex(await sha(`nesh/v3/win|${d.topic}|mb|${d0 + i}`)).slice(0, 32);
            next.set(t, { key: d.wire, me, pin, hist, room: r.room, mks });
          }
        }
      } catch (e) {
      }
    }
    chans.clear();
    for (const [k, v] of next) chans.set(k, v);
    return [...chans.keys()].sort();
  }
  async function onEvent(ev) {
    if (!ev || typeof ev.id !== "string" || seen.has(ev.id) || ev.kind !== KIND_M || typeof ev.content !== "string" || ev.content.length > 4e4 || !Array.isArray(ev.tags)) return;
    const t = (ev.tags.find((x) => x && x[0] === "t") || [])[1], ch = chans.get(t);
    if (!ch) return;
    seen.add(ev.id);
    if (seen.size > 3e3) seen.delete(seen.values().next().value);
    const m = await wopen(ch.key, t, ev.content);
    if (!m || m.ty !== "mb" || typeof m.f !== "string" || m.f === ch.me || !m.p || typeof m.p !== "object") return;
    let p = m.p;
    if (p.mv === 2) {
      p = await openSealed(ch, m.f, p);
      if (!p || typeof p !== "object") return;
    }
    if (p.t !== "chat" || typeof p.mid !== "string" || !MID_RE.test(p.mid) || typeof p.text !== "string" || !p.text) return;
    const ts = Math.floor(+p.ts), now = Date.now();
    if (!(ts > 1e12) || now - ts > MAX_BACK || ts < base - 12e4) return;
    if (+p.ttl > 0 && ts + +p.ttl * 1e3 <= now) return;
    if (ch.pin && ch.pin !== m.f) return;
    if (ch.hist.has(p.mid) || notified.has(p.mid)) return;
    notified.add(p.mid);
    saveNotified();
    count++;
    try {
      N.hit(count);
    } catch (e) {
    }
  }
  const PX = String(CONF.proxy || "").replace(/\/+$/, "").replace(/^http/, "ws");
  const wsUrl = (u) => {
    if (!PX) return u;
    try {
      return PX + "/r/" + new URL(u).host;
    } catch (e) {
      return null;
    }
  };
  const pool = (CONF.relays || []).filter((r) => /^wss:\/\//.test(r)).sort(() => Math.random() - 0.5).slice(0, 3);
  let topics = [], subIds = [];
  const reqs = () => {
    const out = [], since = Math.max(Math.floor((Date.now() - MAX_BACK) / 1e3), Math.floor(base / 1e3) - SKEW_BLUR);
    for (let i = 0; i < topics.length; i += 40) out.push(["w" + i / 40, { kinds: [KIND_M], "#t": topics.slice(i, i + 40), since, limit: 300 }]);
    return out;
  };
  const sendSubs = (x) => {
    try {
      for (const [id, f] of reqs()) x.ws.send(JSON.stringify(["REQ", id, f]));
    } catch (e) {
    }
  };
  function connect(url) {
    const x = conns.get(url) || { url, tries: 0, open: false, ws: null, last: 0 };
    conns.set(url, x);
    if (x.ws) return;
    const target = wsUrl(url);
    if (!target) return;
    let ws;
    try {
      ws = new WebSocket(target);
    } catch (e) {
      return;
    }
    x.ws = ws;
    ws.onopen = () => {
      x.open = true;
      x.tries = 0;
      x.last = Date.now();
      subIds = reqs().map((r) => r[0]);
      sendSubs(x);
    };
    ws.onmessage = (e) => {
      x.last = Date.now();
      let a;
      try {
        a = JSON.parse(e.data);
      } catch (_) {
        return;
      }
      if (a[0] === "EVENT" && a[2]) onEvent(a[2]).catch(() => {
      });
    };
    const dead = () => {
      if (x.ws !== ws) return;
      x.ws = null;
      x.open = false;
      const n = x.tries++, wait = Math.min(6e4, 1e3 * 2 ** Math.min(n, 6)) + Math.random() * 800;
      setTimeout(() => connect(url), wait);
    };
    x.kill = () => {
      try {
        ws.close();
      } catch (e) {
      }
      dead();
    };
    ws.onclose = dead;
    ws.onerror = dead;
  }
  function probe() {
    const now = Date.now();
    for (const x of conns.values()) {
      if (!x.open || !x.ws) continue;
      if (now - x.last > 8e4 && x.kill) {
        x.kill();
        continue;
      }
      try {
        x.ws.send(JSON.stringify(["REQ", "ka", { kinds: [KIND_M], limit: 1, "#t": ["0".repeat(32)] }]));
        x.ws.send(JSON.stringify(["CLOSE", "ka"]));
      } catch (e) {
        x.kill && x.kill();
      }
    }
  }
  function kick() {
    for (const x of conns.values()) if (!x.open) {
      x.tries = 0;
      if (x.kill) x.kill();
    }
    pool.forEach(connect);
  }
  async function refresh() {
    const t = await plan(), s = t.join();
    if (!t.length) {
      try {
        N.idle();
      } catch (e) {
      }
      return;
    }
    if (s === sig) return;
    sig = s;
    topics = t;
    for (const x of conns.values()) {
      if (!x.open || !x.ws) continue;
      try {
        for (const id of subIds) x.ws.send(JSON.stringify(["CLOSE", id]));
      } catch (e) {
      }
      subIds = reqs().map((r) => r[0]);
      sendSubs(x);
    }
  }
  async function start() {
    let last = 0;
    try {
      last = +N.lastClosed() || 0;
    } catch (e) {
    }
    base = last > 0 ? Math.max(last, Date.now() - MAX_BACK) : Date.now();
    loadNotified();
    await refresh();
    if (!topics.length) return;
    pool.forEach(connect);
    setInterval(probe, 25e3);
    setInterval(() => refresh().catch(() => {
    }), 10 * 60 * 1e3);
    addEventListener("online", kick);
  }
  start().catch(() => {
  });
})();
