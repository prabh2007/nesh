(() => {
  "use strict";
  const enc = new TextEncoder();
  const hex = (u8) => [...u8].map((b) => b.toString(16).padStart(2, "0")).join("");
  const sha = async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", typeof s === "string" ? enc.encode(s) : s));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const KIND = 27437, KIND_B = 7437, KIND_M = 7438;
  const DAY = 864e5, MBOX_DAYS = 7;
  const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const knockTopic = async (code) => hex(await sha("nesh/v2/knock/" + code)).slice(0, 32);
  const lobbyTopic = async (scope) => hex(await sha("nesh/v2/lobby/" + scope)).slice(0, 32);
  const ECDSA = { name: "ECDSA", namedCurve: "P-256" }, SIGN = { name: "ECDSA", hash: "SHA-256" };
  const b64 = (u8) => {
    let s = "";
    for (const x of u8) s += String.fromCharCode(x);
    return btoa(s);
  };
  const unb64 = (s) => {
    const b = atob(s), u = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return u;
  };
  const b64u = (u8) => b64(u8).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const idOf = async (pub) => "p" + b64u(await sha(pub)).slice(0, 21);
  async function ident(saved) {
    let priv = null, pub, jwk;
    if (saved && saved.pub && saved.priv) {
      try {
        priv = await crypto.subtle.importKey("jwk", saved.priv, ECDSA, false, ["sign"]);
        pub = unb64(saved.pub);
        jwk = saved.priv;
        if ((await idOf(pub)).length < 10) priv = null;
      } catch {
        priv = null;
      }
    }
    if (!priv) {
      const kp = await crypto.subtle.generateKey(ECDSA, true, ["sign", "verify"]);
      pub = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
      jwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
      priv = await crypto.subtle.importKey("jwk", jwk, ECDSA, false, ["sign"]);
    }
    return { id: await idOf(pub), pub, saved: { pub: b64(pub), priv: jwk }, sign: async (m) => new Uint8Array(await crypto.subtle.sign(SIGN, priv, m)) };
  }
  async function verify(pub, sig, msg) {
    try {
      return await crypto.subtle.verify(SIGN, await crypto.subtle.importKey("raw", pub, ECDSA, false, ["verify"]), sig, msg);
    } catch {
      return false;
    }
  }
  function php(H, conf) {
    const url = conf.api || "signal.php";
    let c = null, pv = "", timer = 0;
    const api = async (action, params = {}, body = null) => {
      const u = new URL(url, location.href);
      u.searchParams.set("action", action);
      for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
      const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 12e3);
      try {
        const r = await fetch(u, { method: body ? "POST" : "GET", cache: "no-store", signal: ctl.signal, credentials: "omit", referrerPolicy: "no-referrer", headers: body ? { "Content-Type": "application/json" } : void 0, body: body ? JSON.stringify(body) : void 0 });
        const t = await r.text();
        try {
          return JSON.parse(t);
        } catch {
          throw new Error("The server did not answer like Nesh. Is PHP running?");
        }
      } finally {
        clearTimeout(to);
      }
    };
    async function rejoin() {
      const cc = c;
      if (!cc) return;
      const d = await api("join", { room: cc.code, peer: cc.id, guest: cc.guest ? 1 : 0 });
      if (c !== cc) return;
      if (d.ok) {
        pv = d.pv;
        H.peers(d.peers, d.disc);
      } else if (d.dead) H.gone();
    }
    async function loop() {
      const cc = c;
      if (!cc) return;
      let mail = false;
      try {
        const d = await api("poll", { room: cc.code, peer: cc.id, pv });
        if (c !== cc) return;
        H.net(true);
        if (d.dead) return H.gone();
        if (d.rejoin) await rejoin();
        if (d.peers) {
          pv = d.pv;
          H.peers(d.peers, d.disc);
        }
        for (const m of d.messages || []) {
          mail = true;
          H.env(m);
        }
      } catch {
        if (c !== cc) return;
        H.net(false);
      }
      if (c === cc) timer = setTimeout(loop, H.pace(mail));
    }
    return {
      kind: "php",
      lobby: false,
      async create(disc) {
        const d = await api("create", { discoverable: disc ? 1 : 0 });
        if (!d.ok) throw new Error(d.error || "Could not create a room");
        return d.room;
      },
      async exists(code) {
        const d = await api("exists", { room: code });
        return !!d.exists;
      },
      async join({ code, id, guest }) {
        const d = await api("join", { room: code, peer: id, guest: guest ? 1 : 0 });
        if (!d.ok) throw new Error(d.error || "Could not join");
        c = { code, id, guest: !!guest };
        pv = d.pv;
        return { joined: d.me.joined, peers: d.peers, disc: d.disc };
      },
      async send(ids, type, payload, retries = 3) {
        const cc = c;
        if (!cc) throw new Error("not in a room");
        for (let i = 0; ; i++) {
          try {
            const d = await api("send", { room: cc.code }, { from: cc.id, to: ids, type, payload });
            if (d.ok) return d;
            if (d.error === "Unknown sender" && c === cc) {
              await rejoin();
              continue;
            }
            throw new Error(d.error || "send failed");
          } catch (e) {
            if (i >= retries || c !== cc) throw e;
            await sleep(250 * (i + 1));
          }
        }
      },
      start() {
        clearTimeout(timer);
        loop();
      },
      nudge(ms = 800) {
        clearTimeout(timer);
        if (c) timer = setTimeout(loop, ms);
      },
      stop() {
        clearTimeout(timer);
        c = null;
        pv = "";
      },
      leave() {
        const cc = c;
        if (cc) api("leave", { room: cc.code, peer: cc.id }).catch(() => {
        });
      },
      beacon() {
        if (c) try {
          navigator.sendBeacon(`${url}?action=leave&room=${c.code}&peer=${c.id}`);
        } catch {
        }
      },
      async burn() {
        if (c) await api("burn", { room: c.code, peer: c.id });
      },
      retopic() {
      },
      async stash() {
        return false;
      },
      setDiscover(on) {
        if (c) api("discover", { room: c.code, peer: c.id, on: on ? 1 : 0 }).catch(() => {
        });
      },
      async browse() {
        const d = await api("nearby");
        if (!d.ok) throw new Error(d.error || "Server error");
        return d.rooms;
      }
    };
  }
  function nostr(H, conf) {
    const relays = (conf.relays || []).slice(0, Math.max(1, Math.min(10, +conf.maxRelays || 10)));
    const PX = String(conf.proxy || "").replace(/\/+$/, "").replace(/^http/, "ws");
    const wsUrl = (url) => {
      if (!PX) return url;
      try {
        return PX + "/r/" + new URL(url).host;
      } catch {
        return null;
      }
    };
    const WIN = Math.max(60, +conf.topicWindow || 3600) * 1e3, GRACE = Math.min(3e5, WIN / 4);
    const conns = /* @__PURE__ */ new Map(), subs = /* @__PURE__ */ new Map(), seen = /* @__PURE__ */ new Set(), queue = [];
    let wanted = false, everOpen = false, lastOk = null, noRelayT = 0, closeT = 0;
    let c = null, joined = 0, peers = /* @__PURE__ */ new Map(), timers = [];
    let xSets = [], ephPub = null, ephSig = null, hb = null, lastHb = 0, prevOk = null;
    const qs = /* @__PURE__ */ new Map();
    const RESCUE_MS = 24 * 36e5;
    const ads = /* @__PURE__ */ new Map();
    let watchCb = null, watchTimers = [], adv = null;
    let me = null, helloSig = null, mkMsg = null;
    const vc = /* @__PURE__ */ new Map();
    const chans = /* @__PURE__ */ new Map();
    let rSets = [], kSet = null, curR = [], curK = null, rtSig = "", retuning = null, gNew = [];
    const anyOpen = () => [...conns.values()].some((x) => x.open);
    const cat = (...a) => {
      const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0));
      let i = 0;
      for (const x of a) {
        o.set(x, i);
        i += x.length;
      }
      return o;
    };
    const rawKey = async (s) => crypto.subtle.importKey("raw", await sha(s), "AES-GCM", false, ["encrypt", "decrypt"]);
    const tw = async (base, w) => hex(await sha(`nesh/v3/win|${base}|${w}`)).slice(0, 32);
    const wb = (n) => n <= 1024 ? 1024 : n <= 2048 ? 2048 : n <= 4096 ? 4096 : Math.ceil(n / 4096) * 4096;
    async function wseal(key, topic, obj, min = 0) {
      const j = enc.encode(JSON.stringify(obj)), pt = new Uint8Array(wb(Math.max(4 + j.length, min)));
      new DataView(pt.buffer).setUint32(0, j.length);
      pt.set(j, 4);
      const iv = crypto.getRandomValues(new Uint8Array(12));
      return b64(cat(iv, new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(topic) }, key, pt))));
    }
    async function wopen(key, topic, s) {
      try {
        const u = unb64(s);
        if (u.length < 12 + 16 + 4) return null;
        const pt = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: u.subarray(0, 12), additionalData: enc.encode(topic) }, key, u.subarray(12)));
        const n = new DataView(pt.buffer).getUint32(0);
        if (4 + n > pt.length) return null;
        return JSON.parse(new TextDecoder().decode(pt.subarray(4, 4 + n)));
      } catch {
        return null;
      }
    }
    const loopRand = (fn, lo, hi) => {
      let t, live = true;
      const go = () => {
        if (live) t = setTimeout(() => {
          try {
            fn();
          } catch {
          }
          go();
        }, lo + Math.random() * (hi - lo));
      };
      go();
      return () => {
        live = false;
        clearTimeout(t);
      };
    };
    function report() {
      const ok = anyOpen();
      if (ok) everOpen = true;
      if (ok && prevOk === false && hb) setTimeout(() => hb && hb(), 400 + Math.random() * 600);
      prevOk = ok;
      if (ok !== lastOk && (ok || everOpen)) {
        lastOk = ok;
        H.net(ok);
      }
      clearTimeout(noRelayT);
      if (!ok && wanted && !everOpen) noRelayT = setTimeout(() => {
        if (wanted && !anyOpen() && lastOk !== false) {
          lastOk = false;
          H.net(false);
        }
      }, 7e3);
    }
    function reqOne(x, id, spec) {
      try {
        const f = Array.isArray(spec) ? { kinds: [KIND], "#t": spec, since: Math.floor(Date.now() / 1e3) - 120 } : { kinds: [spec.kind], "#t": spec.topics, since: Math.floor(Date.now() / 1e3) - spec.back, limit: spec.limit || 400 };
        x.ws.send(JSON.stringify(["REQ", id, f]));
      } catch {
      }
    }
    function flush() {
      while (queue.length && anyOpen()) {
        const { ev, t } = queue.shift();
        if (Date.now() - t < 2e4) raw(ev);
      }
    }
    function raw(ev, lim = 99) {
      const s = JSON.stringify(["EVENT", ev]);
      let n = 0;
      const l = [...conns.values()].filter((x) => x.open);
      if (lim < l.length) l.sort(() => Math.random() - 0.5);
      for (const x of l) {
        if (n >= lim) break;
        try {
          x.ws.send(s);
          n++;
        } catch {
        }
      }
      return n;
    }
    function connect(url) {
      if (!wanted) return;
      const x = conns.get(url) || { url, tries: 0, open: false, ws: null };
      conns.set(url, x);
      if (x.ws) return;
      const target = wsUrl(url);
      if (!target) return;
      let ws;
      try {
        ws = new WebSocket(target);
      } catch {
        return;
      }
      x.ws = ws;
      ws.onopen = () => {
        x.open = true;
        x.ever = true;
        x.tries = 0;
        x.last = Date.now();
        for (const [id, t] of subs) reqOne(x, id, t);
        flush();
        report();
      };
      ws.onmessage = (e) => {
        x.last = Date.now();
        onMsg(e.data);
      };
      const dead = () => {
        if (x.ws !== ws) return;
        x.ws = null;
        x.open = false;
        x.kill = null;
        report();
        if (wanted) {
          const n = x.tries++, base = Math.min(12e3, 700 * 2 ** Math.min(n, 4));
          setTimeout(() => connect(url), (!x.ever && n >= 6 ? Math.min(9e4, base * 2 ** (n - 5)) : base) + Math.random() * 500);
        }
      };
      x.kill = () => {
        try {
          ws.close();
        } catch {
        }
        dead();
      };
      ws.onclose = dead;
      ws.onerror = dead;
    }
    function probe() {
      if (!wanted) return;
      const now = Date.now();
      for (const x of conns.values()) {
        if (!x.open || !x.ws) continue;
        if (now - (x.last || 0) > 6e4 && x.kill) {
          x.kill();
          continue;
        }
        try {
          x.ws.send(JSON.stringify(["REQ", "ka", { kinds: [KIND], limit: 1, "#t": ["0".repeat(32)] }]));
          x.ws.send(JSON.stringify(["CLOSE", "ka"]));
        } catch {
          x.kill && x.kill();
        }
      }
    }
    setInterval(probe, 2e4);
    function kick() {
      if (!wanted) return;
      for (const x of conns.values()) if (!x.open) {
        x.tries = 0;
        if (x.ws && x.kill) x.kill();
      }
      relays.forEach(connect);
    }
    addEventListener("online", kick);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) {
        kick();
        setTimeout(probe, 1500);
      }
    });
    function ensure() {
      clearTimeout(closeT);
      if (wanted) return;
      wanted = true;
      relays.forEach(connect);
    }
    function maybeClose() {
      clearTimeout(closeT);
      closeT = setTimeout(() => {
        if (c || watchCb || adv) return;
        wanted = false;
        clearTimeout(noRelayT);
        for (const x of conns.values()) {
          const w = x.ws;
          x.ws = null;
          x.open = false;
          try {
            w && w.close();
          } catch {
          }
        }
        conns.clear();
        subs.clear();
        queue.length = 0;
        lastOk = null;
        everOpen = false;
      }, 3e3);
    }
    function sub(id, topics) {
      subs.set(id, topics);
      for (const x of conns.values()) if (x.open) reqOne(x, id, topics);
    }
    function unsub(id) {
      if (!subs.delete(id)) return;
      for (const x of conns.values()) if (x.open) {
        try {
          x.ws.send(JSON.stringify(["CLOSE", id]));
        } catch {
        }
      }
    }
    async function mk(topic, content, kind = KIND, extra = [], skew = 0) {
      const sk = crypto.getRandomValues(new Uint8Array(32)), pk = hex(NeshSchnorr.pub(sk));
      const tags = [["t", topic], ...extra], created = Math.floor(Date.now() / 1e3) - skew;
      const id = hex(await sha(JSON.stringify([0, pk, created, kind, tags, content])));
      const sig = hex(NeshSchnorr.sign(Uint8Array.from(id.match(/../g).map((h) => parseInt(h, 16))), sk));
      const ev = { id, pubkey: pk, created_at: created, kind, tags, content, sig };
      Object.defineProperty(ev, "_sk", { value: sk });
      return ev;
    }
    const DK = (code) => "nesh.dl." + code;
    function keepDel(code, id, sk, exp) {
      try {
        const now = Math.floor(Date.now() / 1e3);
        let o = null;
        try {
          o = JSON.parse(localStorage.getItem(DK(code)) || "null");
        } catch {
        }
        let a = o && Array.isArray(o.v) ? o.v.filter((x) => Array.isArray(x) && x[2] > now) : [];
        a.push([id, hex(sk), +exp]);
        if (a.length > 300) a = a.slice(-300);
        localStorage.setItem(DK(code), JSON.stringify({ t: Date.now(), v: a }));
      } catch {
      }
    }
    async function sweepNotes(code) {
      let a = [];
      try {
        const o = JSON.parse(localStorage.getItem(DK(code)) || "null");
        a = o && Array.isArray(o.v) ? o.v : [];
      } catch {
      }
      try {
        localStorage.removeItem(DK(code));
      } catch {
      }
      const now = Math.floor(Date.now() / 1e3);
      for (const [id, skh, exp] of a.slice(-300)) {
        if (!(exp > now) || !/^[0-9a-f]{64}$/.test(skh) || !/^[0-9a-f]{64}$/.test(id)) continue;
        try {
          const sk = Uint8Array.from(skh.match(/../g).map((h) => parseInt(h, 16))), pk = hex(NeshSchnorr.pub(sk)), tags = [["e", id]], created = now;
          const eid = hex(await sha(JSON.stringify([0, pk, created, 5, tags, ""])));
          const sig = hex(NeshSchnorr.sign(Uint8Array.from(eid.match(/../g).map((h) => parseInt(h, 16))), sk));
          raw({ id: eid, pubkey: pk, created_at: created, kind: 5, tags, content: "", sig });
        } catch {
        }
      }
      await sleep(300);
    }
    async function pub(targets, obj, { queueIt = false, min = 0, lim = 99 } = {}) {
      let ok = false;
      for (const t of targets) {
        if (!t || !t.topic) continue;
        const ev = await mk(t.topic, await wseal(t.key, t.topic, obj, min));
        seen.add(ev.id);
        if (raw(ev, lim) > 0) ok = true;
        else if (queueIt) {
          queue.push({ ev, t: Date.now() });
          ok = true;
        }
      }
      return ok;
    }
    async function retune() {
      if (retuning) return retuning;
      return retuning = (async () => {
        try {
          const now = Date.now(), w = Math.floor(now / WIN), ph = now % WIN;
          const ws = [w];
          if (WIN - ph < GRACE) ws.push(w + 1);
          if (ph < GRACE) ws.push(w - 1);
          const nc = /* @__PURE__ */ new Map();
          rSets = rSets.filter((s) => !s.until || s.until > now);
          const rT = [], rCur = [];
          for (const s of rSets) for (const x of ws) {
            const t = await tw(s.base, x);
            rT.push(t);
            nc.set(t, { key: s.wire, kind: "r", old: !!s.until });
            if (x === w) rCur.push({ topic: t, key: s.wire });
          }
          const kT = [];
          let kCur = null;
          if (kSet) for (const x of ws) {
            const t = await tw(kSet.base, x);
            kT.push(t);
            nc.set(t, { key: kSet.wire, kind: "k" });
            if (x === w) kCur = { topic: t, key: kSet.wire };
          }
          xSets = xSets.filter((s) => s.until > now);
          const xT = [];
          if (c && !c.guest) for (const s of xSets) for (const x of ws) {
            const t = await tw(s.base, x);
            if (nc.has(t) || xT.includes(t)) continue;
            xT.push(t);
            nc.set(t, { key: s.wire, kind: "x" });
          }
          const mT = [], ms = rSets.find((s) => !s.until);
          if (c && !c.guest && ms) {
            const d0 = Math.floor(now / DAY);
            for (let i = -1; i < MBOX_DAYS; i++) {
              const t = await tw(ms.base + "|mb", d0 - i);
              mT.push(t);
              nc.set(t, { key: ms.wire, kind: "m" });
            }
          }
          if (c && !c.guest) for (const s of xSets) {
            const d0 = Math.floor(now / DAY);
            for (let i = -1; i < MBOX_DAYS; i++) {
              const t = await tw(s.base + "|mb", d0 - i);
              if (nc.has(t)) continue;
              mT.push(t);
              nc.set(t, { key: s.wire, kind: "m" });
            }
          }
          for (const [k, v] of [...chans]) if (v.kind !== "l" && !nc.has(k)) chans.delete(k);
          if (c) for (const [k, v] of nc) chans.set(k, v);
          curR = rCur;
          curK = kCur;
          const sig = rT.join() + "|" + kT.join() + "|" + xT.join() + "|" + mT.join();
          if (sig !== rtSig && c) {
            rtSig = sig;
            if (c.guest) unsub("r");
            else sub("r", rT);
            sub("k", kT);
            if (xT.length) sub("x", xT);
            else unsub("x");
            if (mT.length) sub("m", { topics: mT, kind: KIND_M, back: MBOX_DAYS * 86400 + 10800, limit: 400 });
            else unsub("m");
          }
        } finally {
          retuning = null;
        }
      })();
    }
    const TTL = { m: 8e4, g: 26e3 }, MAXP = 600, MAXG = 80;
    function emit() {
      H.peers([...peers.values()].sort((a, b) => a.joined - b.joined || (a.id < b.id ? -1 : 1)).map(({ id, joined: joined2, g }) => ({ id, joined: joined2, g })), true);
    }
    function note(f, j, g) {
      const old = peers.get(f), changed = !old || old.joined !== j || old.g !== (g ? 1 : 0);
      peers.set(f, { id: f, joined: j, g: g ? 1 : 0, t: Date.now() });
      if (changed) emit();
      return !old;
    }
    function room(f, g) {
      if (peers.has(f)) return true;
      if (peers.size >= MAXP) return false;
      if (g) {
        const now = Date.now();
        gNew = gNew.filter((t) => now - t < 6e4);
        if (gNew.length >= 60 || [...peers.values()].filter((p) => p.g).length >= MAXG) return false;
        gNew.push(now);
      }
      return true;
    }
    function prune() {
      let ch = false;
      const now = Date.now();
      for (const [id, p] of peers) if (now - p.t > (p.g ? TTL.g : TTL.m)) {
        peers.delete(id);
        ch = true;
      }
      if (ch) emit();
    }
    const hello = async (extra = {}) => {
      const o = { ty: "hello", f: c.id, j: joined, g: c.guest ? 1 : 0, ...extra };
      if (!c.guest && me) {
        o.k = b64(me.pub);
        o.sg = await helloSig;
        if (ephPub) {
          o.e = b64(ephPub);
          o.es = await ephSig;
        }
        if (mkMsg) {
          o.mk = mkMsg.pub;
          o.md = mkMsg.day;
          o.ms = await mkMsg.sig;
        }
      }
      return o;
    };
    async function vhello(m) {
      if (typeof m.k !== "string" || typeof m.sg !== "string" || !Number.isFinite(+m.j)) return false;
      const old = vc.get(m.f);
      if (old && old.k === m.k && old.sg === m.sg && old.j === +m.j) return true;
      let pub2, sig;
      try {
        pub2 = unb64(m.k);
        sig = unb64(m.sg);
      } catch {
        return false;
      }
      if (pub2.length !== 65 || await idOf(pub2) !== m.f) return false;
      if (!await verify(pub2, sig, enc.encode(`nesh/hello|${m.f}|${+m.j}`))) return false;
      vc.set(m.f, { k: m.k, sg: m.sg, j: +m.j, pub: pub2 });
      if (vc.size > 300) vc.delete(vc.keys().next().value);
      return true;
    }
    const mkSet = (id, mk2) => mk2 && me && mk2.pub && Number.isInteger(mk2.day) ? { pub: b64(mk2.pub), day: mk2.day, sig: me.sign(cat(enc.encode(`nesh/mbk|${id}|${mk2.day}|`), mk2.pub)).then(b64) } : null;
    async function onPrekey(m) {
      const v = vc.get(m.f);
      if (!v || typeof m.mk !== "string" || typeof m.ms !== "string" || !Number.isInteger(+m.md)) return;
      const tag = m.mk + "|" + m.ms + "|" + +m.md;
      if (v.mt === tag) return;
      let pk, sg;
      try {
        pk = unb64(m.mk);
        sg = unb64(m.ms);
      } catch {
        return;
      }
      if (pk.length !== 65 || !await verify(v.pub, sg, cat(enc.encode(`nesh/mbk|${m.f}|${+m.md}|`), pk))) return;
      v.mt = tag;
      if (c) H.prekey(m.f, pk, +m.md);
    }
    async function offer(m, ch, topic) {
      if (!c || c.guest || m.g || !H.rescue || m.f === c.id || typeof m.e !== "string" || typeof m.es !== "string" || !await vhello(m) || !c) return;
      const v = vc.get(m.f);
      let eph, es;
      try {
        eph = unb64(m.e);
        es = unb64(m.es);
      } catch {
        return;
      }
      if (eph.length !== 65 || !await verify(v.pub, es, cat(enc.encode(`nesh/eph|${m.f}|${+m.j}|`), eph))) return;
      const tgt = { topic, key: ch.key }, to = m.f;
      H.rescue(to, v.pub, eph, (obj) => pub([tgt], { ...obj, f: c.id, to: [to] }, { lim: 3 }));
    }
    async function onMsg(data) {
      let a;
      try {
        a = JSON.parse(data);
      } catch {
        return;
      }
      if (qs.has(a[1])) {
        const q = qs.get(a[1]);
        if (a[0] === "EVENT" && a[2]) q.ev(a[2]);
        else if (a[0] === "EOSE") q.eose();
        return;
      }
      if (a[0] !== "EVENT" || !a[2]) return;
      const ev = a[2];
      if (!ev || typeof ev.id !== "string" || seen.has(ev.id) || ev.kind !== KIND && ev.kind !== KIND_M || typeof ev.content !== "string" || ev.content.length > 4e5 || !Array.isArray(ev.tags)) return;
      const topic = (ev.tags.find((t) => t && t[0] === "t") || [])[1], ch = chans.get(topic);
      if (!ch || ev.kind === KIND_M !== (ch.kind === "m")) return;
      seen.add(ev.id);
      if (seen.size > 4e3) seen.delete(seen.values().next().value);
      const m = await wopen(ch.key, topic, ev.content);
      if (!m || typeof m !== "object" || typeof m.ty !== "string") return;
      if (ch.kind === "l") {
        if (m.ty === "ad") onAd(m);
        else if (m.ty === "ask") onAsk();
        return;
      }
      if (!c) return;
      if (ch.kind === "m") {
        if (m.ty === "mb" && typeof m.f === "string" && m.f !== c.id && m.p && typeof m.p === "object" && H.mail) H.mail(m.f, m.p);
        return;
      }
      if (ch.kind === "x") {
        if (m.ty === "hello" && typeof m.f === "string" && /^[A-Za-z0-9_-]{6,64}$/.test(m.f)) await offer(m, ch, topic);
        return;
      }
      if (m.ty === "hello") {
        if (typeof m.f !== "string" || !/^[A-Za-z0-9_-]{6,64}$/.test(m.f) || m.f === c.id) return;
        if (c.guest && m.g) return;
        if (!m.g && !await vhello(m)) return;
        if (!m.g && H.prekey && m.mk) await onPrekey(m);
        if (!c || !room(m.f, !!m.g)) return;
        const fresh = note(m.f, +m.j || 0, !!m.g);
        if (ch.old) offer(m, ch, topic).catch(() => {
        });
        if (!m.r && !c.guest) {
          const onKnock = ch.kind === "k" && m.g;
          if (fresh || onKnock) setTimeout(async () => {
            if (!c) return;
            try {
              await pub(onKnock ? [curK] : curR, { ...await hello({ r: 1 }), to: onKnock ? [m.f] : void 0 });
            } catch {
            }
          }, 40 + Math.random() * 360);
        }
        return;
      }
      if (m.ty === "bye") {
        const o = vc.get(m.f);
        if (!o || typeof m.sg !== "string" || +m.j !== o.j) return;
        let sig;
        try {
          sig = unb64(m.sg);
        } catch {
          return;
        }
        const forever = +m.d === 1;
        if (await verify(o.pub, sig, enc.encode(`nesh/bye|${m.f}|${o.j}${forever ? "|d" : ""}`))) {
          if (forever && H.bye) H.bye(m.f);
          if (peers.delete(m.f)) emit();
        }
        return;
      }
      if (["relay", "knock", "kpub", "grant", "deny", "rescue", "closed"].includes(m.ty)) {
        if (typeof m.f !== "string") return;
        if (Array.isArray(m.to) && !m.to.includes(c.id)) return;
        if (c.guest && m.ty === "relay") return;
        H.env({ from: m.f, type: m.ty, payload: m.p });
      }
    }
    async function onAsk() {
      if (!adv) return;
      setTimeout(() => adv && adv.send().catch(() => {
      }), 100 + Math.random() * 900);
    }
    function onAd(m) {
      if (!watchCb || typeof m.room !== "string" || !/^[A-Z0-9]{6}$/.test(m.room)) return;
      if (ads.size > 200 && !ads.has(m.room)) return;
      ads.set(m.room, { room: m.room, count: Math.max(1, Math.min(99, +m.n || 1)), t: Date.now() });
      watchCb && watchCb.dirty();
    }
    const lobbyItem = async (scope) => ({ topic: await lobbyTopic(scope), key: await rawKey("nesh/v3/lobbykey/" + scope) });
    return {
      kind: "nostr",
      lobby: true,
      async create() {
        let s = "";
        const r = crypto.getRandomValues(new Uint8Array(6));
        for (const b of r) s += CODE_CHARS[b % CODE_CHARS.length];
        return s;
      },
      async exists() {
        return true;
      },
      async join({ code, id, guest, topic, wire, ident: ident2, eph, mk: mk2 }) {
        ensure();
        c = { code, id, guest: !!guest };
        joined = Date.now();
        peers = /* @__PURE__ */ new Map();
        me = ident2 || null;
        vc.clear();
        gNew = [];
        rtSig = "";
        xSets = [];
        ephPub = eph && !guest ? eph : null;
        ephSig = me && ephPub ? me.sign(cat(enc.encode(`nesh/eph|${id}|${joined}|`), ephPub)).then(b64) : null;
        helloSig = me && !guest ? me.sign(enc.encode(`nesh/hello|${id}|${joined}`)).then(b64) : null;
        mkMsg = guest ? null : mkSet(id, mk2);
        rSets = guest || !topic || !wire ? [] : [{ base: topic, wire }];
        kSet = { base: hex(await sha("nesh/v3/knock/" + code)).slice(0, 32), wire: await rawKey("nesh/v3/knockkey/" + code) };
        await retune();
        const beat = () => c && hello().then((o) => c && pub(c.guest ? [curK] : curR, o, { queueIt: true, lim: 3 })).catch(() => {
        });
        const cover = () => {
          if (!c || c.guest || document.hidden && Math.random() < 0.75 || peers.size > 6 && Math.random() > 6 / peers.size) return;
          pub(curR, { ty: "pad" }, { lim: 3 }).catch(() => {
          });
        };
        const coverK = () => {
          if (!c || c.guest || document.hidden) return;
          pub([curK], { ty: "pad" }, { lim: 3 }).catch(() => {
          });
        };
        hb = () => {
          lastHb = Date.now();
          beat();
        };
        beat();
        setTimeout(beat, 1200);
        setTimeout(beat, 3500);
        timers.push(loopRand(beat, c.guest ? 3500 : 1e4, c.guest ? 6500 : 2e4), setInterval(prune, 4e3), setInterval(retune, 2e4));
        if (!guest) timers.push(loopRand(cover, 8e3, 2e4), loopRand(coverK, 15e3, 4e4));
        return { joined, peers: [], disc: true };
      },
      async send(ids, type, payload) {
        if (!c) throw new Error("not in a room");
        const big = typeof payload === "string" && payload.length > 4096;
        if (!big) await sleep(20 + Math.random() * 180);
        if (!c) throw new Error("not in a room");
        const ok = await pub(type === "relay" ? curR : [curK], { ty: type, f: c.id, to: ids, p: payload });
        if (!ok) throw new Error("No relay connection yet");
      },
      start() {
        ensure();
      },
      prekey(mk2) {
        if (c && !c.guest) mkMsg = mkSet(c.id, mk2);
      },
      // Coming back to the app or to the network: say hello now instead of waiting for the next beat.
      nudge() {
        if (hb && c && Date.now() - lastHb > 5e3) hb();
      },
      stop() {
        timers.forEach((t) => typeof t === "function" ? t() : clearInterval(t));
        timers = [];
        if (c) {
          unsub("r");
          unsub("k");
        }
        if (c) {
          unsub("x");
          unsub("m");
        }
        c = null;
        hb = null;
        peers = /* @__PURE__ */ new Map();
        rSets = [];
        xSets = [];
        ephPub = ephSig = null;
        mkMsg = null;
        kSet = null;
        curR = [];
        curK = null;
        rtSig = "";
        for (const [k, v] of [...chans]) if (v.kind !== "l") chans.delete(k);
        maybeClose();
      },
      leave(forever) {
        if (!c || c.guest) return;
        const cc = c, j = joined, m = me, d = forever ? 1 : 0, tg = curR.slice();
        (async () => {
          const sg = m ? b64(await m.sign(enc.encode(`nesh/bye|${cc.id}|${j}${d ? "|d" : ""}`))) : "";
          await pub(tg, { ty: "bye", f: cc.id, j, sg, d });
        })().catch(() => {
        });
      },
      // Store a small encrypted note on the relays so a member who is offline right now still gets it when they next open the room.
      async stash(obj, life) {
        const s = rSets.find((x) => !x.until);
        if (!c || c.guest || !s) throw new Error("not in a room");
        const t = await tw(s.base + "|mb", Math.floor(Date.now() / DAY));
        const exp = String(Math.floor(Date.now() / 1e3) + Math.max(60, Math.min(MBOX_DAYS * 86400, life | 0 || MBOX_DAYS * 86400)));
        const ev = await mk(t, await wseal(s.wire, t, { ty: "mb", f: c.id, p: obj }, 2048), KIND_M, [["expiration", exp]], Math.floor(Math.random() * 7200));
        seen.add(ev.id);
        if (raw(ev) === 0) queue.push({ ev, t: Date.now() });
        keepDel(c.code, ev.id, ev._sk, exp);
        return true;
      },
      // After a key change keep the old topic for 90s so slower members still receive the rekey message.
      retopic(topic, wire) {
        if (!c || c.guest) return;
        const until = Date.now() + 9e4;
        rSets = rSets.map((s) => ({ ...s, until: s.until || until }));
        rSets.unshift({ base: topic, wire });
        rtSig = "";
        retune();
        setTimeout(retune, 91e3);
      },
      // Old room topics to keep watching (after a key change) so a member who missed it can be caught up.
      rescue(list) {
        if (!c || c.guest) return;
        const until = Date.now() + RESCUE_MS;
        xSets = (list || []).slice(0, 4).map((x) => ({ base: x.topic, wire: x.wire, until }));
        rtSig = "";
        retune();
      },
      // Which of these "room burned" markers exist on the relays? Resolves with the set of topics found.
      async burned(topics, wait = 6e3) {
        topics = [...new Set(topics || [])].filter(Boolean);
        const found = /* @__PURE__ */ new Set();
        if (!topics.length) return found;
        ensure();
        const t0 = Date.now();
        while (!anyOpen() && Date.now() - t0 < 4500) await sleep(150);
        const open = [...conns.values()].filter((x) => x.open);
        if (!open.length) {
          if (!c) maybeClose();
          return found;
        }
        const id = "q" + Math.random().toString(36).slice(2, 9);
        return new Promise((res) => {
          let left = open.length, fin = false;
          const done = () => {
            if (fin) return;
            fin = true;
            clearTimeout(to);
            qs.delete(id);
            for (const x of open) {
              try {
                x.ws.send(JSON.stringify(["CLOSE", id]));
              } catch {
              }
            }
            if (!c) maybeClose();
            res(found);
          };
          const to = setTimeout(done, wait);
          qs.set(id, { ev: (ev) => {
            const t = (ev && ev.tags || []).find((a) => a && a[0] === "t");
            if (ev && ev.kind === KIND_B && t && topics.includes(t[1])) found.add(t[1]);
          }, eose: () => {
            if (--left <= 0) done();
          } });
          for (const x of open) {
            try {
              x.ws.send(JSON.stringify(["REQ", id, { kinds: [KIND_B], "#t": topics, limit: 100 }]));
            } catch {
              left--;
            }
          }
          if (left <= 0) done();
        });
      },
      // Leave a small, expiring "this room was burned" marker so members who were offline find out when they next open the app.
      async entomb(topics) {
        topics = [...new Set(topics || [])].filter(Boolean);
        if (!topics.length) return;
        ensure();
        const t0 = Date.now();
        while (!anyOpen() && Date.now() - t0 < 3e3) await sleep(100);
        const exp = String(Math.floor(Date.now() / 1e3) + 30 * 86400);
        for (const t of topics) {
          try {
            const ev = await mk(t, b64(crypto.getRandomValues(new Uint8Array(24))), KIND_B, [["expiration", exp]]);
            seen.add(ev.id);
            raw(ev);
          } catch {
          }
        }
        await sleep(250);
      },
      beacon() {
        this.leave(false);
      },
      async burn() {
        const code = c && c.code;
        if (code) {
          try {
            await sweepNotes(code);
          } catch {
          }
        }
        this.leave(true);
      },
      setDiscover() {
      },
      async watch(scopes, cb) {
        ensure();
        ads.clear();
        const items = await Promise.all(scopes.map(lobbyItem)), topics = items.map((i) => i.topic);
        items.forEach((i) => chans.set(i.topic, { key: i.key, kind: "l" }));
        const ctl = { dirty() {
          if (!ctl.t) ctl.t = setTimeout(() => {
            ctl.t = 0;
            push();
          }, 250);
        } };
        const push = () => {
          const now = Date.now();
          for (const [k, v] of ads) if (now - v.t > 7e4) ads.delete(k);
          cb([...ads.values()].sort((a, b) => b.count - a.count));
        };
        watchCb = ctl;
        sub("lw", topics);
        const ask = () => pub(items, { ty: "ask" }, { queueIt: true }).catch(() => {
        });
        setTimeout(ask, 600);
        const stopAsk = loopRand(ask, 12e3, 18e3);
        watchTimers.push(setInterval(push, 5e3));
        return () => {
          stopAsk();
          watchTimers.forEach(clearInterval);
          watchTimers = [];
          unsub("lw");
          watchCb = null;
          ads.clear();
          items.forEach((i) => {
            if (!adv || adv.topic !== i.topic) chans.delete(i.topic);
          });
          maybeClose();
        };
      },
      async advertise(scope, room2, getCount) {
        ensure();
        const it = await lobbyItem(scope);
        chans.set(it.topic, { key: it.key, kind: "l" });
        adv = { topic: it.topic, send: () => pub([it], { ty: "ad", room: room2, n: getCount() }, { queueIt: true }) };
        sub("la", [it.topic]);
        adv.send().catch(() => {
        });
        const stop = loopRand(() => adv && adv.send().catch(() => {
        }), 2e4, 3e4);
        return () => {
          stop();
          adv = null;
          unsub("la");
          if (!watchCb) chans.delete(it.topic);
        };
      }
    };
  }
  window.NeshNet = { php, nostr, knockTopic, lobbyTopic, hex, sha, ident, verify, idOf };
})();
