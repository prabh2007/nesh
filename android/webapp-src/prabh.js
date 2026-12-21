(() => {
  "use strict";
  if (window.PrabhLab) return;
  const W = window, D = document, NV = navigator, PF = performance, NT = W.NeshNative || null, NATIVE = !!NT, T0 = Date.now();
  const $ = (s, r = D) => r.querySelector(s), $$ = (s, r = D) => [...r.querySelectorAll(s)];
  const safe = (f, d) => {
    try {
      const v = f();
      return v === void 0 ? d : v;
    } catch {
      return d;
    }
  };
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const avg = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  const pct = (a, p) => {
    if (!a.length) return 0;
    const s = [...a].sort((x, y) => x - y);
    return s[Math.min(s.length - 1, Math.floor(p * s.length))];
  };
  const push = (a, v, n) => {
    a.push(v);
    if (a.length > n) a.shift();
  };
  const scrub = (s) => String(s == null ? "" : s).replace(/((?:https?|wss?):\/\/[^\s?#"')]+)[?#][^\s"')]*/g, "$1").replace(/#[A-Za-z0-9_\-=.%]{10,}/g, "#...").replace(/[A-Za-z0-9+\/_\-=]{40,}/g, "...").replace(/\s+/g, " ").slice(0, 170);
  const hostOf = (u) => safe(() => new URL(u, location.href).host, "");
  const inRoom = () => !!(D.body && D.body.dataset.view === "room");
  const ago = (t) => {
    const s = Math.max(0, (Date.now() - t) / 1e3);
    return s < 10 ? "just now" : s < 60 ? Math.floor(s) + "s ago" : s < 3600 ? Math.floor(s / 60) + "m ago" : s < 86400 ? Math.floor(s / 3600) + "h ago" : Math.floor(s / 86400) + "d ago";
  };
  const ls = { get: (k) => safe(() => localStorage.getItem(k), null), set: (k, v) => safe(() => localStorage.setItem(k, v)), json: (k, d) => safe(() => JSON.parse(localStorage.getItem(k)) || d, d) };
  const C = {
    err: 0,
    rej: 0,
    res: 0,
    csp: 0,
    cerr: 0,
    cwarn: 0,
    lt: 0,
    ltMs: 0,
    tbt: 0,
    hang: 0,
    hangMax: 0,
    frames: 0,
    jank: 0,
    jankSev: 0,
    roomHang: 0,
    roomJank: 0,
    roomLt: 0,
    flick: 0,
    imgReload: 0,
    failed: 0,
    recovered: 0,
    sendSlow: 0,
    wsOpen: 0,
    wsClose: 0,
    wsErr: 0,
    wsRetry: 0,
    fOk: 0,
    fFail: 0,
    fSlow: 0,
    fRetry: 0,
    inj: 0,
    offline: 0
  };
  const ST = {
    log: [],
    fps: [],
    lag: [],
    heap: [],
    inLat: [],
    inp: [],
    sendLat: [],
    hosts: {},
    fhosts: {},
    socks: /* @__PURE__ */ new Set(),
    lastWsMsg: 0,
    cls: 0,
    fcp: 0,
    lcp: 0,
    roomShifts: [],
    ring: new Float32Array(180),
    ri: 0,
    rn: 0,
    hist: ls.json("prabh.hist", []),
    res: null,
    scanning: false,
    scanAt: 0,
    hdr: null,
    hdrAt: 0,
    rtc: null,
    roomSince: 0,
    open: false
  };
  const prevLog = ls.json("prabh.log", []);
  let persistT = 0, paintT = 0;
  const persistSoon = () => {
    clearTimeout(persistT);
    persistT = setTimeout(() => ls.set("prabh.log", JSON.stringify(ST.log.slice(0, 40).map(({ kind, msg, sev, t, n }) => ({ kind, msg, sev, t, n })))), 1500);
  };
  function log(kind, msg, sev) {
    msg = scrub(msg);
    const k = kind + "|" + msg, i = ST.log.findIndex((x) => x.k === k), t = Date.now();
    if (i >= 0) {
      const e = ST.log.splice(i, 1)[0];
      e.n++;
      e.t = t;
      ST.log.unshift(e);
    } else {
      ST.log.unshift({ k, kind, msg, sev: sev || "err", t, n: 1 });
      if (ST.log.length > 80) ST.log.pop();
    }
    persistSoon();
    clearTimeout(paintT);
    paintT = setTimeout(() => {
      paintRow();
      if (ST.open) paintLog();
    }, 300);
  }
  W.addEventListener("error", (e) => {
    try {
      const t = e.target;
      if (t && t !== W && t.tagName) {
        C.res++;
        log("resource", t.tagName.toLowerCase() + " failed to load: " + scrub(t.src || t.href || ""), "warn");
        return;
      }
      C.err++;
      log("error", (e.message || "Script error") + (e.filename ? " (" + scrub(e.filename).split("/").pop() + ":" + e.lineno + ")" : ""), "err");
    } catch {
    }
  }, true);
  W.addEventListener("unhandledrejection", (e) => {
    try {
      C.rej++;
      const r = e.reason;
      log("promise", r && r.message ? (r.name || "Error") + ": " + r.message : String(r), "err");
    } catch {
    }
  });
  let probeT = 0;
  D.addEventListener("securitypolicyviolation", (e) => {
    try {
      if (e.blockedURI === "eval" && Date.now() - probeT < 1500) return;
      C.csp++;
      log("csp", e.violatedDirective + " blocked " + scrub(e.blockedURI || "inline"), "warn");
    } catch {
    }
  });
  for (const k of ["error", "warn"]) {
    const o = console[k];
    if (typeof o !== "function") continue;
    console[k] = function() {
      try {
        if (k === "error") {
          C.cerr++;
          log("console", [].map.call(arguments, (a) => a && a.message ? a.message : typeof a === "object" ? "[object]" : a).join(" "), "warn");
        } else C.cwarn++;
      } catch {
      }
      return o.apply(this, arguments);
    };
  }
  W.addEventListener("offline", () => {
    C.offline++;
    log("network", "Device went offline", "warn");
  });
  W.addEventListener("online", () => log("network", "Back online", "info"));
  const po = (type, cb, o) => safe(() => {
    new PerformanceObserver((l) => l.getEntries().forEach(cb)).observe(Object.assign({ type, buffered: true }, o || {}));
  });
  po("longtask", (e) => {
    C.lt++;
    C.ltMs += e.duration;
    C.tbt += Math.max(0, e.duration - 50);
    if (inRoom()) {
      C.roomLt++;
    }
  });
  {
    let sv2 = 0, sf = 0, sl = 0;
    po("layout-shift", (e) => {
      if (e.hadRecentInput) return;
      if (sv2 && e.startTime - sl < 1e3 && e.startTime - sf < 5e3) sv2 += e.value;
      else {
        sv2 = e.value;
        sf = e.startTime;
      }
      sl = e.startTime;
      if (sv2 > ST.cls) ST.cls = sv2;
      if (inRoom()) {
        ST.roomShifts.push([Date.now(), e.value]);
        if (e.value > 0.08) log("layout", "Chat layout jumped (" + e.value.toFixed(2) + ")", "warn");
      }
    });
  }
  po("event", (e) => {
    if (e.interactionId) push(ST.inp, e.duration, 60);
  }, { durationThreshold: 40 });
  po("paint", (e) => {
    if (e.name === "first-contentful-paint") ST.fcp = e.startTime;
  });
  po("largest-contentful-paint", (e) => {
    ST.lcp = e.startTime;
  });
  {
    let last = PF.now();
    setInterval(() => {
      const n = PF.now(), lag = Math.max(0, n - last - 1e3);
      last = n;
      if (D.hidden) return;
      push(ST.lag, lag, 90);
      if (lag > 400) {
        C.hang++;
        C.hangMax = Math.max(C.hangMax, lag);
        if (inRoom()) C.roomHang++;
        log("hang", "Screen froze for " + Math.round(lag) + " ms" + (inRoom() ? " in chat" : ""), lag > 1500 ? "err" : "warn");
      }
    }, 1e3);
    D.addEventListener("visibilitychange", () => {
      last = PF.now();
    });
  }
  {
    let lf = 0, run = false, until = 0;
    const fr = (t) => {
      if (lf) {
        const d = t - lf;
        if (d < 1e3) {
          ST.ring[ST.ri] = d;
          ST.ri = (ST.ri + 1) % 180;
          ST.rn = Math.min(180, ST.rn + 1);
          C.frames++;
          if (d > 50) {
            C.jank++;
            if (inRoom()) C.roomJank++;
          }
          if (d > 150) C.jankSev++;
        }
      }
      lf = t;
      if (!D.hidden && (ST.open || t < until)) requestAnimationFrame(fr);
      else {
        run = false;
        lf = 0;
      }
    };
    const go = () => {
      if (!D.hidden) until = PF.now() + 2e3;
      if (!run && !D.hidden) {
        run = true;
        lf = 0;
        requestAnimationFrame(fr);
      }
    };
    D.addEventListener("visibilitychange", go);
    go();
    setInterval(go, 3e4);
    setInterval(() => {
      if (D.hidden || !run || !ST.rn) return;
      const a = [];
      for (let i = 0; i < Math.min(60, ST.rn); i++) a.push(ST.ring[(ST.ri - 1 - i + 180) % 180]);
      push(ST.fps, Math.round(1e3 / Math.max(1, avg(a))), 90);
    }, 1e3);
    setInterval(() => {
      const m = PF.memory;
      if (m && !D.hidden) push(ST.heap, m.usedJSHeapSize, 120);
    }, 5e3);
  }
  {
    let track = function(ws, u) {
      const h2 = hostOf(u) || "socket", H = ST.hosts[h2] || (ST.hosts[h2] = { open: 0, close: 0, err: 0, tries: 0, lat: [], msgs: 0, lastClose: 0 });
      H.tries++;
      if (H.tries > 1 && (H.lastClose || H.err)) C.wsRetry++;
      const t0 = PF.now();
      ST.socks.add(ws);
      ws.addEventListener("open", () => {
        C.wsOpen++;
        H.open++;
        push(H.lat, PF.now() - t0, 20);
      }, { once: true });
      ws.addEventListener("message", () => {
        ST.lastWsMsg = Date.now();
        H.msgs++;
      });
      ws.addEventListener("error", () => {
        C.wsErr++;
        H.err++;
        log("socket", "Connection error: " + h2, "warn");
      });
      ws.addEventListener("close", (e) => {
        C.wsClose++;
        H.close++;
        H.lastClose = Date.now();
        if (e.code !== 1e3 && e.code !== 1005) log("socket", "Closed (" + e.code + "): " + h2, "info");
        setTimeout(() => ST.socks.delete(ws), 6e4);
      });
    };
    const NW = W.WebSocket;
    if (NW) {
      const WS = function(u, p) {
        const ws = p === void 0 ? new NW(u) : new NW(u, p);
        try {
          track(ws, String(u));
        } catch {
        }
        return ws;
      };
      WS.prototype = NW.prototype;
      ["CONNECTING", "OPEN", "CLOSING", "CLOSED"].forEach((k, i) => safe(() => {
        WS[k] = i;
      }));
      W.WebSocket = WS;
    }
  }
  {
    let fst = function(h2, d, s, fail) {
      const H = ST.fhosts[h2] || (ST.fhosts[h2] = { ok: 0, fail: 0, lat: [], lastFail: 0 });
      if (fail || s >= 400) {
        C.fFail++;
        H.fail++;
        if (Date.now() - H.lastFail < 2e4) C.fRetry++;
        H.lastFail = Date.now();
        log("network", "Request failed" + (s ? " (" + s + ")" : "") + ": " + h2, "warn");
      } else {
        C.fOk++;
        H.ok++;
        push(H.lat, d, 30);
        if (d > 4e3) {
          C.fSlow++;
          log("network", "Slow response (" + Math.round(d) + " ms): " + h2, "info");
        }
      }
    };
    const NF = W.fetch;
    if (NF) W.fetch = function(i) {
      let u = "";
      try {
        u = typeof i === "string" ? i : i && i.url || String(i);
      } catch {
      }
      const t0 = PF.now(), h2 = hostOf(u) || "local";
      return NF.apply(this, arguments).then((r) => {
        fst(h2, PF.now() - t0, r.status, false);
        return r;
      }, (e) => {
        if (!(e && e.name === "AbortError")) fst(h2, PF.now() - t0, 0, true);
        throw e;
      });
    };
  }
  let sendT = 0, lastFlick = 0;
  const imgSeen = {};
  function chatWatch() {
    const box = $(".msgs-wrap");
    if (!box || box.__pv) return;
    box.__pv = 1;
    let win = [];
    new MutationObserver((ms) => {
      if (!inRoom()) return;
      const n = Date.now();
      let add2 = 0, rem = 0;
      for (const m of ms) {
        if (m.type === "childList") {
          for (const x of m.addedNodes) if (x.nodeType === 1) add2++;
          for (const x of m.removedNodes) if (x.nodeType === 1) rem++;
        } else if (m.type === "attributes") {
          const el = m.target, old = m.oldValue || "", f = el.classList.contains("failed");
          if (f && !old.includes("failed")) {
            C.failed++;
            log("chat", "A message could not be sent. Retry is offered", "warn");
          } else if (!f && old.includes("failed")) C.recovered++;
        }
      }
      if (sendT && add2 && n - sendT < 3e3) {
        push(ST.sendLat, n - sendT, 20);
        sendT = 0;
      }
      if (n - ST.roomSince < 2500) return;
      if (add2 && rem) win.push(n);
      win = win.filter((x) => n - x < 1500);
      if (win.length >= 4 && n - lastFlick > 3e3) {
        C.flick++;
        lastFlick = n;
        log("flicker", "Chat list redrew " + win.length + " times in 1.5 s", "warn");
      }
    }).observe(box, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"], attributeOldValue: true });
    box.addEventListener("load", (e) => {
      const t = e.target;
      if (!t || t.tagName !== "IMG") return;
      const k = (t.currentSrc || t.src || "").slice(0, 80);
      if (!k || k.startsWith("data:")) return;
      const c = imgSeen[k] = (imgSeen[k] || 0) + 1;
      if (c === 3) {
        C.imgReload++;
        log("flicker", "A chat image keeps reloading", "warn");
      }
    }, true);
  }
  D.addEventListener("input", (e) => {
    if (e.target && e.target.id === "msg-input") {
      const t = PF.now();
      requestAnimationFrame(() => requestAnimationFrame(() => push(ST.inLat, PF.now() - t, 40)));
    }
  }, true);
  D.addEventListener("click", (e) => {
    if (e.target && e.target.closest && e.target.closest("#btn-send")) {
      const i = $("#msg-input");
      if (i && (i.value || "").trim()) sendT = Date.now();
      setTimeout(() => {
        if (sendT && Date.now() - sendT >= 2900) {
          C.sendSlow++;
          sendT = 0;
          log("chat", "Sent message took over 3 s to appear", "warn");
        }
      }, 3e3);
    }
  }, true);
  safe(() => new MutationObserver((ms) => {
    for (const m of ms) for (const x of m.addedNodes) {
      if (x.nodeType !== 1) continue;
      const t = x.tagName;
      if (t === "SCRIPT" && x.src && safe(() => new URL(x.src).origin !== location.origin, false)) {
        C.inj++;
        log("inject", "Foreign script added: " + scrub(x.src), "err");
      } else if (t === "IFRAME" || t === "OBJECT" || t === "EMBED") {
        C.inj++;
        log("inject", t.toLowerCase() + " added to the page" + (x.src ? ": " + scrub(x.src) : ""), "err");
      }
    }
  }).observe(D.documentElement, { childList: true, subtree: true }));
  let OUT = [];
  const add = (cat, id, t, s, d, fix, w, crit) => OUT.push({ cat, id, t, s, d: d || "", fix: fix || "", w: w || 1, crit: !!crit });
  const lo = (v, a, b) => v <= a ? "pass" : v <= b ? "warn" : "fail";
  const hi = (v, a, b) => v >= a ? "pass" : v >= b ? "warn" : "fail";
  const CATS = [["stab", "Stability", "Errors, crashes, freezes", 20], ["perf", "Performance", "Speed, frames, memory", 15], ["chat", "Chat", "Send, receive, flicker, hangs", 18], ["ui", "UI and sizing", "Touch size, text, layout", 14], ["net", "Network", "Relays, retries, delay", 9], ["sec", "Security", "Privacy, trackers, ads, browser", 16], ["dev", "Device", "Memory, storage, battery", 8]];
  const mb = (n) => (n / 1048576).toFixed(n < 1e7 ? 1 : 0) + " MB";
  const withTimeout = (p, ms, d) => Promise.race([p, new Promise((r) => setTimeout(() => r(d), ms))]);
  const rgba = (s) => {
    const m = /rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+%?))?\s*\)/.exec(s || "");
    if (!m) return null;
    const a = m[4] === void 0 ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : +m[4];
    return [+m[1], +m[2], +m[3], a];
  };
  const lum = (c) => {
    const f = (v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  const mix = (f, b) => [f[0] * f[3] + b[0] * (1 - f[3]), f[1] * f[3] + b[1] * (1 - f[3]), f[2] * f[3] + b[2] * (1 - f[3])];
  function bgOf(el) {
    const L = [];
    let p = el;
    while (p && p.nodeType === 1) {
      const cs = getComputedStyle(p);
      if (cs.backgroundImage && cs.backgroundImage !== "none") return null;
      const c = rgba(cs.backgroundColor);
      if (c && c[3] > 0) {
        L.push(c);
        if (c[3] >= 0.99) break;
      }
      p = p.parentElement;
    }
    let b = [255, 255, 255];
    for (let i = L.length - 1; i >= 0; i--) b = mix(L[i], b);
    return b;
  }
  const SKIP = /* @__PURE__ */ new Set(["SCRIPT", "STYLE", "LINK", "META", "NOSCRIPT", "TEMPLATE", "HEAD", "TITLE", "BR", "HTML", "BODY"]);
  const INTER = "button,a[href],input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=switch],summary";
  function uiAudit() {
    const t0 = PF.now(), vw = W.innerWidth, vh = W.innerHeight, pv = $(".pv");
    const R = { tt: [], tiny: 0, tinyEx: [], ovf: [], noName: [], noAlt: 0, broken: 0, cBad: 0, cN: 0, cEx: [], dup: 0, nodes: 0, depth: 0, anim: 0, fontErr: 0, docOvf: false, checked: 0, ms: 0 };
    const all = D.body ? [...D.body.getElementsByTagName("*")] : [];
    R.nodes = all.length;
    const sel = (el) => el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (el.classList && el.classList[0] ? "." + el.classList[0] : "");
    const clipped = (el) => {
      let p = el.parentElement, n = 0;
      while (p && p !== D.body && n++ < 10) {
        const c = getComputedStyle(p);
        if (c.position === "fixed") return true;
        if (/(hidden|auto|scroll|clip)/.test(c.overflowX)) {
          if (p.getBoundingClientRect().right <= vw + 2) return true;
        }
        p = p.parentElement;
      }
      return false;
    };
    let tn = 0;
    const ids = /* @__PURE__ */ new Map();
    for (const el of all) {
      if (SKIP.has(el.tagName) || el.ownerSVGElement) continue;
      if (el.id) {
        ids.set(el.id, (ids.get(el.id) || 0) + 1);
      }
      if (pv && pv.contains(el)) continue;
      if (++tn > 3500) break;
      if (!el.getClientRects().length) continue;
      const r = el.getBoundingClientRect();
      if (!r.width && !r.height) continue;
      if (r.right <= 0 || r.left >= vw) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || +cs.opacity === 0) continue;
      R.checked++;
      if (el.matches(INTER) && cs.pointerEvents !== "none" && !(el.tagName === "A" && cs.display === "inline")) {
        const bx = /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) ? el.closest("label,.field,.composer") || el : el, br = bx === el ? r : bx.getBoundingClientRect();
        if (Math.min(br.width, br.height) < 44 && br.width > 1 && br.height > 1) {
          R.tt.push(sel(el) + " " + Math.round(r.width) + "x" + Math.round(r.height));
        }
        const nm = el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.getAttribute("title") || (el.textContent || "").trim() || el.querySelector && el.querySelector("img[alt]") || el.labels && el.labels.length || el.getAttribute("placeholder") || /^(button|submit)$/.test(el.type || "") && el.value;
        if (!nm) R.noName.push(sel(el));
      }
      let own = false;
      for (const n of el.childNodes) if (n.nodeType === 3 && n.nodeValue.trim()) {
        own = true;
        break;
      }
      if (own) {
        const fs = parseFloat(cs.fontSize);
        if (fs < 11) {
          R.tiny++;
          if (R.tinyEx.length < 6) R.tinyEx.push(sel(el) + " " + fs + "px");
        }
        if (R.cN < 160 && R.checked % 2 === 0) {
          const fg = rgba(cs.color);
          if (fg) {
            const bg = bgOf(el);
            if (bg) {
              const f = mix(fg, bg), l1 = lum(f), l2 = lum(bg), cr = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05), big = fs >= 24 || fs >= 18.66 && +cs.fontWeight >= 700;
              R.cN++;
              if (cr < (big ? 3 : 4.5)) {
                R.cBad++;
                if (R.cEx.length < 6) R.cEx.push(sel(el) + " " + cr.toFixed(1) + ":1");
              }
            }
          }
        }
      }
      if (r.right > vw + 2 && cs.position !== "fixed" && !clipped(el) && R.ovf.length < 8) R.ovf.push(sel(el) + " +" + Math.round(r.right - vw) + "px");
      if (el.tagName === "IMG") {
        if (!el.hasAttribute("alt")) R.noAlt++;
        if (el.complete && !el.naturalWidth && (el.currentSrc || el.src)) R.broken++;
      }
    }
    for (const [, n] of ids) if (n > 1) R.dup++;
    R.docOvf = D.documentElement.scrollWidth > vw + 1;
    for (let i = 0; i < Math.min(300, all.length); i++) {
      let d = 0, p = all[Math.floor(Math.random() * all.length)];
      while (p) {
        d++;
        p = p.parentElement;
      }
      if (d > R.depth) R.depth = d;
    }
    R.anim = safe(() => D.getAnimations().filter((a) => a.playState === "running").length, 0);
    R.fontErr = safe(() => [...D.fonts].filter((f) => f.status === "error").length, 0);
    R.ms = Math.round(PF.now() - t0);
    return R;
  }
  async function cryptoTest() {
    const t0 = PF.now();
    try {
      const s = crypto.subtle, k = await s.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]), iv = crypto.getRandomValues(new Uint8Array(12)), m = crypto.getRandomValues(new Uint8Array(64)), c = await s.encrypt({ name: "AES-GCM", iv }, k, m), p = new Uint8Array(await s.decrypt({ name: "AES-GCM", iv }, k, c)), h2 = new Uint8Array(await s.digest("SHA-256", m));
      return { ok: p.length === 64 && p.every((v, i) => v === m[i]) && h2.length === 32, ms: Math.round(PF.now() - t0) };
    } catch (e) {
      return { ok: false, err: String(e && e.name || e) };
    }
  }
  async function idbTest() {
    return new Promise((r) => {
      try {
        const q = indexedDB.open("prabh-probe");
        q.onsuccess = () => {
          try {
            q.result.close();
            indexedDB.deleteDatabase("prabh-probe");
          } catch {
          }
          r(true);
        };
        q.onerror = () => r(false);
        q.onblocked = () => r(true);
      } catch {
        r(false);
      }
    });
  }
  async function headerTest() {
    if (NATIVE) return null;
    if (ST.hdr && Date.now() - ST.hdrAt < 6e5) return ST.hdr;
    try {
      const r = await withTimeout(fetch(location.origin + location.pathname, { method: "HEAD", cache: "no-store", credentials: "omit" }), 4e3, null);
      if (!r || r.status >= 400) return ST.hdr = { bad: true };
      const g = (n) => r.headers.get(n) || "";
      ST.hdr = { csp: g("content-security-policy"), hsts: g("strict-transport-security"), xcto: g("x-content-type-options"), rp: g("referrer-policy"), pp: g("permissions-policy") || g("feature-policy"), coop: g("cross-origin-opener-policy"), xfo: g("x-frame-options"), server: g("server"), pw: g("x-powered-by") };
      ST.hdrAt = Date.now();
      return ST.hdr;
    } catch {
      return ST.hdr = { bad: true };
    }
  }
  async function rtcTest() {
    if (ST.rtc && Date.now() - ST.rtc.at < 6e5) return ST.rtc;
    const R = { at: Date.now(), have: !!W.RTCPeerConnection, local: [], mdns: 0 };
    if (!R.have) return ST.rtc = R;
    await withTimeout(new Promise((res) => {
      try {
        const pc = new RTCPeerConnection({ iceServers: [] });
        pc.createDataChannel("p");
        pc.onicecandidate = (e) => {
          if (!e.candidate) {
            res();
            return;
          }
          const a = (e.candidate.candidate || "").split(" ")[4] || "";
          if (/\.local$/.test(a)) R.mdns++;
          else if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(a) || /^f[cd][0-9a-f]{2}:/i.test(a)) R.local.push(a);
        };
        pc.createOffer().then((o) => pc.setLocalDescription(o)).catch(res);
        setTimeout(() => {
          try {
            pc.close();
          } catch {
          }
          ;
          res();
        }, 1600);
      } catch {
        res();
      }
    }), 2200);
    return ST.rtc = R;
  }
  async function adBait() {
    const b = D.createElement("div");
    b.className = "adsbox ad-banner ad_unit advertisement pub_300x250 textads";
    b.style.position = "absolute";
    b.style.left = "-9999px";
    b.style.width = "10px";
    b.style.height = "10px";
    D.body.append(b);
    await new Promise((r) => setTimeout(r, 90));
    const hid = !b.offsetHeight || getComputedStyle(b).display === "none";
    b.remove();
    return hid;
  }
  const AD = /(doubleclick|googlesyndication|googleadservices|google-analytics|googletagmanager|googletagservices|adservice\.google|facebook\.net|connect\.facebook|hotjar|clarity\.ms|adnxs|taboola|outbrain|criteo|scorecardresearch|amazon-adsystem|mixpanel|segment\.(io|com)|amplitude|ads-twitter|analytics\.tiktok|mc\.yandex|bat\.bing|quantserve|chartbeat|newrelic|nr-data|sentry\.io|fullstory|mouseflow|crazyegg|pubmatic|rubiconproject|adsrvr|casalemedia|moatads|adform|smartadserver|yieldmo|teads|popads|propellerads|exoclick|adcash|mgid|revcontent|zedo|statcounter|matomo|plausible\.io|cloudflareinsights)/i;
  const EXT = [["Grammarly", "grammarly-extension,grammarly-desktop-integration,[data-gr-ext-installed],[data-new-gr-c-s-check-loaded]"], ["LastPass", "[data-lastpass-root],[data-lastpass-icon-root]"], ["1Password", "com-1password-button,[data-1p-ignore]"], ["Dashlane", "[data-dashlane-rid],#dashlane-hook"], ["Bitwarden", "[bw-autofill],#__bwautofill"], ["Dark Reader", "[data-darkreader-scheme],[data-darkreader-mode]"], ["Translate", "[class*=translated-],.skiptranslate"]];
  function browserInfo() {
    const ua = NV.userAgent || "";
    let n = "Browser", v = 0, m;
    if (NATIVE) {
      m = /Chrome\/(\d+)/.exec(ua);
      return { name: "Android WebView", v: m ? +m[1] : 0 };
    }
    if (m = /Edg\/(\d+)/.exec(ua)) return { name: "Edge", v: +m[1] };
    if (m = /OPR\/(\d+)/.exec(ua)) return { name: "Opera", v: +m[1] };
    if (m = /Firefox\/(\d+)/.exec(ua)) return { name: "Firefox", v: +m[1] };
    if (m = /(?:Chrome|CriOS)\/(\d+)/.exec(ua)) return { name: "Chrome", v: +m[1] };
    if (m = /Version\/(\d+)[\d.]*.*Safari/.exec(ua)) return { name: "Safari", v: +m[1] };
    return { name: n, v };
  }
  async function scan() {
    if (ST.scanning) return ST.res;
    ST.scanning = true;
    const t0 = PF.now();
    OUT = [];
    try {
      const nat = NATIVE ? safe(() => JSON.parse(NT.prabhReport()), null) : null, sec = NATIVE ? safe(() => JSON.parse(NT.securityReport()), null) : null, prefs = NATIVE ? safe(() => JSON.parse(NT.getPrefs()), {}) : {};
      const [cr, idb, hdr, rtc, bait] = await Promise.all([cryptoTest(), idbTest(), headerTest(), NATIVE ? Promise.resolve(null) : rtcTest(), adBait().catch(() => false)]);
      const ui2 = uiAudit(), res = PF.getEntriesByType("resource"), nav = PF.getEntriesByType("navigation")[0], hz = nat && nat.display && nat.display.hz || 0;
      const sock = [...ST.socks].filter((s) => s.readyState === 1).length, hostN = Object.keys(ST.hosts).length, cfg = safe(() => JSON.parse($("#nesh-config").textContent), {}) || {};
      const bi = browserInfo(), room = inRoom();
      add("stab", "err", "JavaScript errors", lo(C.err, 0, 2), C.err ? C.err + " error" + (C.err > 1 ? "s" : "") + " since the app opened. Latest: " + ((ST.log.find((x) => x.kind === "error") || {}).msg || "") : "No script errors since the app opened", "Open the log below, find the error text and report it with the steps that caused it.", 3, C.err > 5);
      add("stab", "rej", "Failed promises", lo(C.rej, 0, 2), C.rej ? C.rej + " unhandled promise failure" + (C.rej > 1 ? "s" : "") : "Every async task finished cleanly", "A background task failed without being caught. See the log for the message.", 2);
      add("stab", "cons", "Console errors", lo(C.cerr, 1, 5), C.cerr + " console error" + (C.cerr === 1 ? "" : "s") + ", " + C.cwarn + " warning" + (C.cwarn === 1 ? "" : "s"), "Check the log for repeating messages.", 1);
      add("stab", "res", "Files that failed to load", lo(C.res, 0, 1), C.res ? C.res + " file(s) did not load" : "All images, scripts and styles loaded", "Check the network and try again. If it keeps happening, reinstall or clear the cache.", 2);
      add("stab", "csp", "Blocked by security policy", lo(C.csp, 0, 2), C.csp ? C.csp + " request(s) were blocked by the page security policy" : "Nothing was blocked by the security policy", "A blocked request means something tried to load from an address that is not allowed. Find it in the log.", 2);
      add("stab", "inj", "Injected scripts and frames", C.inj ? "fail" : "pass", C.inj ? C.inj + " foreign script or frame was added to the page" : "No foreign scripts or frames appeared", "Something tried to add code to the page. Remove browser extensions that touch pages, or use a clean profile.", 3, !!C.inj);
      add("stab", "hang", "UI freezes", lo(C.hang, 0, 3), C.hang ? C.hang + " freeze" + (C.hang > 1 ? "s" : "") + " over 0.4 s, worst " + Math.round(C.hangMax) + " ms" : "The screen never froze", "Close heavy apps, free memory, and turn on Data saver to reduce work.", 3, C.hangMax > 3e3);
      if (nat) {
        const h2 = nat.health || {}, cs = h2.crashes || [], recent = cs.filter((c) => Date.now() - c.t < 6048e5).length;
        add("stab", "crash", "App crashes", cs.length ? recent ? "fail" : "warn" : "pass", cs.length ? cs.length + " crash record" + (cs.length > 1 ? "s" : "") + ". Last: " + cs[cs.length - 1].type + " in " + (cs[cs.length - 1].thread || "main") + " " + ago(cs[cs.length - 1].t) : "No crashes recorded on this phone", "Update Nesh, then send the crash name from this report.", 3, !!recent);
        add("stab", "anr", "Android UI thread", h2.worstStall >= 2e3 ? "fail" : h2.worstStall >= 700 ? "warn" : "pass", h2.worstStall ? (h2.stalls || []).length + " stall" + ((h2.stalls || []).length > 1 ? "s" : "") + ", worst " + h2.worstStall + " ms" : "The main thread never stalled", "Long stalls lead to the phone showing App Not Responding. Free memory and update Android System WebView.", 3);
        add("stab", "rend", "WebView engine restarts", h2.renderGone ? "fail" : "pass", h2.renderGone ? "The web engine crashed " + h2.renderGone + " time" + (h2.renderGone > 1 ? "s" : "") : "The web engine never crashed", "Usually caused by low memory. Close other apps and update Android System WebView.", 3, h2.renderGone > 2);
      }
      if (prevLog.length) {
        const older = prevLog.filter((x) => x.t < T0 && x.sev === "err").length;
        add("stab", "prev", "Earlier sessions", older ? "warn" : "info", older ? older + " error(s) were recorded in earlier sessions" : "No errors recorded in earlier sessions", "Clear the log after you have looked at it.", 1);
      }
      add("stab", "up", "This session", D.hidden ? "info" : "info", "Running for " + Math.max(1, Math.round((Date.now() - T0) / 6e4)) + " min" + (nat ? ", process up " + Math.round((nat.app.uptime || 0) / 60) + " min" : ""), "", 1);
      const fps = ST.fps.length ? Math.round(avg(ST.fps.slice(-20))) : 0;
      if (fps) add("perf", "fps", "Frame rate", hi(fps, 50, 30), fps + " fps" + (hz ? " on a " + Math.round(hz) + " Hz screen" : ""), "Turn on battery saver off, close other apps, reduce animations in Android settings.", 3);
      else add("perf", "fps", "Frame rate", "info", "Waiting for frames. Keep the app open for a few seconds", "", 1);
      const jr = C.frames > 60 ? C.jank / C.frames : 0;
      add("perf", "jank", "Dropped frames", C.frames > 60 ? lo(jr, 0.02, 0.06) : "info", C.frames > 60 ? (jr * 100).toFixed(1) + "% of frames were slow (" + C.jank + " of " + C.frames + "), " + C.jankSev + " very slow" : "Not enough frames yet", "Slow frames are felt as stutter while scrolling or typing.", 2);
      const lagP = Math.round(pct(ST.lag, 0.95));
      add("perf", "lag", "Event loop delay", ST.lag.length > 8 ? lo(lagP, 60, 150) : "info", ST.lag.length > 8 ? "Typical delay " + Math.round(avg(ST.lag)) + " ms, worst recent " + Math.round(Math.max(...ST.lag)) + " ms" : "Still measuring", "Heavy work is blocking the page. Close big rooms or restart Nesh.", 2);
      add("perf", "tbt", "Blocking time", lo(C.tbt, 300, 900), Math.round(C.tbt) + " ms blocked across " + C.lt + " long task" + (C.lt === 1 ? "" : "s"), "Tasks over 50 ms block taps. Fewer open rooms and smaller media help.", 2);
      const inp = ST.inp.length >= 2 ? ST.inp.length > 40 ? pct(ST.inp, 0.98) : Math.max(...ST.inp) : 0;
      add("perf", "inp", "Tap response", inp ? lo(inp, 200, 500) : "info", inp ? "Slowest tap took " + Math.round(inp) + " ms to respond" : "No taps measured yet", "Taps over 200 ms feel slow. Reduce open rooms or restart.", 2);
      add("perf", "cls", "Layout stability", lo(ST.cls, 0.1, 0.25), "Layout shift score " + ST.cls.toFixed(3), "Content is jumping around while loading. Look for images without a fixed size.", 2);
      if (ST.fcp) add("perf", "fcp", "First paint", lo(ST.fcp, 1800, 3e3), Math.round(ST.fcp) + " ms to first content", "", 1);
      if (ST.lcp) add("perf", "lcp", "Main content shown", lo(ST.lcp, 2500, 4e3), Math.round(ST.lcp) + " ms to largest content", "", 1);
      if (nav) add("perf", "load", "Page load", lo(nav.loadEventEnd || nav.domComplete, 2500, 5e3), "DOM ready " + Math.round(nav.domContentLoadedEventEnd) + " ms, loaded " + Math.round(nav.loadEventEnd) + " ms", "", 1);
      const tx = res.reduce((a, e) => a + (e.transferSize || 0), 0);
      add("perf", "xfer", "Data used by the page", NATIVE ? "info" : lo(tx, 15e5, 4e6), res.length + " files, " + mb(tx) + " transferred" + (NATIVE ? " (app files are local)" : ""), "A smaller page loads faster and uses less data.", 1);
      const pm = PF.memory;
      if (pm) {
        const r = pm.usedJSHeapSize / pm.jsHeapSizeLimit;
        add("perf", "heap", "JavaScript memory", lo(r, 0.5, 0.8), mb(pm.usedJSHeapSize) + " used of " + mb(pm.jsHeapSizeLimit) + " (" + Math.round(r * 100) + "%)", "Restart Nesh to free memory.", 2);
      }
      if (ST.heap.length >= 8) {
        const a = avg(ST.heap.slice(0, 3)), b = avg(ST.heap.slice(-3)), g = a ? (b - a) / a : 0;
        add("perf", "leak", "Memory growth", lo(g, 0.25, 0.6), "Heap changed " + (g >= 0 ? "+" : "") + Math.round(g * 100) + "% over " + Math.round(ST.heap.length * 5 / 60) + " min", "Steady growth can mean a leak. Restart if it keeps climbing.", 2);
      }
      add("perf", "dom", "Page size in elements", lo(ui2.nodes, 1800, 3500), ui2.nodes + " elements, nesting up to " + ui2.depth + " levels", "A very large page slows scrolling. Leave long rooms you do not need.", 1);
      add("perf", "anim", "Running animations", lo(ui2.anim, 25, 60), ui2.anim + " animation" + (ui2.anim === 1 ? "" : "s") + " running", "Many animations use battery and can drop frames.", 1);
      add("perf", "audit", "Prabh scan cost", "info", "This scan took " + Math.round(PF.now() - t0) + " ms, UI audit " + ui2.ms + " ms over " + ui2.checked + " visible elements", "", 1);
      const app = W.NeshApp, rooms = safe(() => app && app.rooms ? app.rooms().length : -1, -1);
      const eng = app && rooms >= 0 ? { ok: true, d: rooms + " saved room" + (rooms === 1 ? "" : "s") + " loaded" } : W.NeshNet ? { ok: true, d: "Chat network and key layer loaded" } : { ok: false, d: "The chat engine did not load" };
      add("chat", "eng", "Chat engine", eng.ok ? "pass" : "fail", eng.d, "Close and reopen Nesh. If it stays, clear the cache or reinstall.", 3, !eng.ok);
      const inp1 = $("#msg-input"), snd = $("#btn-send");
      add("chat", "comp", "Message box and send button", inp1 && snd ? "pass" : "fail", inp1 && snd ? "Both are present in the page" : "The message box or send button is missing", "Reinstall the app to restore its files.", 2);
      add("chat", "cry", "Encryption self-test", cr.ok ? "pass" : "fail", cr.ok ? "Encrypt, decrypt and hash round trip passed in " + cr.ms + " ms" : "Encryption test failed " + (cr.err || ""), "Messages cannot be protected without WebCrypto. Update the browser or Android System WebView.", 3, !cr.ok);
      const store = safe(() => {
        localStorage.setItem("prabh.t", "1");
        const ok = localStorage.getItem("prabh.t") === "1";
        localStorage.removeItem("prabh.t");
        return ok;
      }, false);
      add("chat", "stor", "Room storage", store && idb ? "pass" : "fail", (store ? "Local storage works" : "Local storage is blocked") + ", " + (idb ? "database works" : "database is blocked"), "Rooms and keys need storage. Turn off private mode or allow storage for Nesh.", 3, !store);
      const conn = sock > 0 || C.fOk > 0;
      add("chat", "conn", "Connection to the network", conn || !room ? conn ? "pass" : "info" : "fail", sock ? sock + " live connection" + (sock > 1 ? "s" : "") + " to " + hostN + " host" + (hostN === 1 ? "" : "s") : C.fOk ? "Reaching the server over HTTPS (" + C.fOk + " requests ok)" : "No connection opened yet. Open a room to test", "If nothing connects, check internet, VPN or firewall.", 3);
      if (room || ST.lastWsMsg) {
        const idle = ST.lastWsMsg ? (Date.now() - ST.lastWsMsg) / 1e3 : 0;
        add("chat", "recv", "Receiving messages", ST.lastWsMsg ? idle > 180 && room ? "warn" : "pass" : "info", ST.lastWsMsg ? "Last data " + ago(ST.lastWsMsg) : "No data received yet", "Quiet rooms are normal. If a friend is sending and nothing arrives, reopen the room.", 1);
      }
      add("chat", "fail", "Failed sends", C.failed > C.recovered ? "fail" : C.failed ? "warn" : "pass", C.failed ? C.failed + " message" + (C.failed > 1 ? "s" : "") + " failed, " + C.recovered + " recovered after retry" : "No message failed to send", "Tap a failed message to retry it. Check the connection.", 3);
      const retries = C.wsRetry + C.fRetry;
      add("chat", "retry", "Reconnects and retries", lo(retries, 3, 10), retries + " retry attempt" + (retries === 1 ? "" : "s") + " (" + C.wsRetry + " socket, " + C.fRetry + " request)", "Many retries point to a weak network or a blocked relay.", 2);
      const roomCls = ST.roomShifts.filter((x) => Date.now() - x[0] < 6e4).reduce((a, x) => a + x[1], 0);
      add("chat", "flick", "Flicker in chat", C.flick || C.imgReload ? "fail" : roomCls > 0.1 ? "warn" : "pass", C.flick || C.imgReload ? C.flick + C.imgReload + " flicker event" + (C.flick + C.imgReload > 1 ? "s" : "") + " detected (list redraws or reloading images)" : roomCls > 0.1 ? "Layout moved while in chat" : "No redraw flicker or layout jumps in chat", "Flicker comes from lists redrawing. Report the room size and what you were doing.", 3);
      add("chat", "chang", "Hanging in chat", C.roomHang ? "fail" : C.roomLt > 3 || C.roomJank > 20 ? "warn" : "pass", C.roomHang ? C.roomHang + " freeze" + (C.roomHang > 1 ? "s" : "") + " while a room was open" : C.roomJank + " slow frames, " + C.roomLt + " long tasks inside chat", "Large rooms and many images can freeze chat. Turn on Data saver.", 3);
      const il = ST.inLat;
      add("chat", "type", "Typing smoothness", il.length > 4 ? lo(pct(il, 0.9), 50, 120) : "info", il.length > 4 ? "Typical " + Math.round(avg(il)) + " ms, slowest 10% " + Math.round(pct(il, 0.9)) + " ms from key to screen" : "Type in a room to measure", "Lag while typing is usually memory pressure or a very long room.", 2);
      const sl = ST.sendLat;
      add("chat", "sendl", "Send to screen", sl.length ? lo(avg(sl), 400, 1200) : "info", sl.length ? "A sent message appeared in " + Math.round(avg(sl)) + " ms on average" + (C.sendSlow ? ", " + C.sendSlow + " took over 3 s" : "") : "Send a message to measure", "", 2);
      const msgBox = $(".msgs-wrap"), kids = msgBox ? msgBox.getElementsByTagName("*").length : 0;
      add("chat", "list", "Message list size", room ? lo(kids, 1500, 3e3) : "info", room ? kids + " elements in the open room" : "Open a room to measure", "Very long rooms get heavy. Burn old messages or start a fresh room.", 1);
      if (room && inp1) {
        const r = inp1.getBoundingClientRect(), vv2 = W.visualViewport, vis = r.bottom <= (vv2 ? vv2.height + vv2.offsetTop : W.innerHeight) + 2 && r.top >= 0, cover = safe(() => {
          const e = D.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return e && (e === inp1 || inp1.contains(e) || e.contains(inp1) || e.closest("label,form,.composer,.field"));
        }, true);
        add("chat", "cvis", "Message box visible and not covered", vis && cover ? "pass" : "fail", vis && cover ? "The message box is on screen and tappable" : "The message box is hidden or covered by another element", "Close the keyboard or any open sheet.", 2);
      }
      add("chat", "notif", "Message alerts", !W.Notification ? "warn" : Notification.permission === "granted" ? "pass" : "info", !W.Notification ? "Alerts are not supported here" : "Permission: " + Notification.permission, 'Allow alerts in Settings to get "New message" when Nesh is closed.', 1);
      const small = ui2.tt.length;
      add("ui", "tt", "Touch targets", small === 0 ? "pass" : small <= 3 ? "warn" : "fail", small ? small + " tap target" + (small > 1 ? "s" : "") + " under 44 px: " + ui2.tt.slice(0, 5).join(", ") + (small > 5 ? " ..." : "") : "Every button and link is at least 44 px", "Make buttons at least 44 by 44 px (48 dp on Android) so fingers do not miss.", 3);
      add("ui", "tiny", "Text size", ui2.tiny === 0 ? "pass" : ui2.tiny <= 5 ? "warn" : "fail", ui2.tiny ? ui2.tiny + " text item" + (ui2.tiny > 1 ? "s" : "") + " under 11 px: " + ui2.tinyEx.join(", ") : "No text smaller than 11 px", "Use 12 px or larger for body text.", 2);
      const cb = ui2.cN ? ui2.cBad / ui2.cN : 0;
      add("ui", "ctr", "Text contrast", ui2.cN < 10 ? "info" : cb < 0.04 ? "pass" : cb < 0.12 ? "warn" : "fail", ui2.cN < 10 ? "Too little text on screen to sample" : ui2.cBad + " of " + ui2.cN + " sampled texts are below the readable ratio" + (ui2.cEx.length ? ": " + ui2.cEx.slice(0, 4).join(", ") : ""), "Aim for 4.5:1 for normal text and 3:1 for large text.", 2);
      add("ui", "ovf", "Sideways overflow", ui2.docOvf || ui2.ovf.length ? "fail" : "pass", ui2.docOvf || ui2.ovf.length ? (ui2.docOvf ? "The page scrolls sideways. " : "") + ui2.ovf.slice(0, 4).join(", ") : "Nothing runs off the right edge", "Fit content to the screen width. Check long words, wide tables and fixed widths.", 3);
      add("ui", "name", "Buttons with no name", ui2.noName.length ? ui2.noName.length > 3 ? "fail" : "warn" : "pass", ui2.noName.length ? ui2.noName.length + " control(s) have no label for screen readers: " + ui2.noName.slice(0, 4).join(", ") : "Every control has a name", "Add aria-label to icon-only buttons so TalkBack can read them.", 2);
      add("ui", "img", "Images", ui2.broken ? "fail" : ui2.noAlt ? "warn" : "pass", ui2.broken ? ui2.broken + " broken image(s)" : ui2.noAlt ? ui2.noAlt + " image(s) have no alt text" : "Images load and have alt text", 'Add alt text, or alt="" for decoration.', 1);
      const vm = $('meta[name="viewport"]'), vc = vm ? vm.content : "";
      add("ui", "vp", "Viewport setting", !vm ? "fail" : /user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/.test(vc) ? "warn" : "pass", !vm ? "No viewport meta tag" : /user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/.test(vc) ? "Pinch zoom is blocked, which hurts low vision users" : "Responsive and zoom friendly", "Use width=device-width, initial-scale=1 and allow zoom.", 1);
      add("ui", "safe", "Notch and gesture bar", vc.includes("viewport-fit=cover") ? "pass" : "info", vc.includes("viewport-fit=cover") ? "Content can use the full screen with safe-area padding" : "viewport-fit=cover is not set", "", 1);
      add("ui", "dup", "Duplicate ids", ui2.dup ? "warn" : "pass", ui2.dup ? ui2.dup + " id value(s) are used twice" : "All ids are unique", "Duplicate ids break labels and scripts.", 1);
      add("ui", "font", "Fonts", ui2.fontErr ? "warn" : "pass", ui2.fontErr ? ui2.fontErr + " font(s) failed to load, text may change shape" : "Fonts loaded", "", 1);
      add("ui", "lang", "Page language", D.documentElement.lang ? "pass" : "warn", D.documentElement.lang ? "lang=" + D.documentElement.lang : "No lang attribute", "Set lang so screen readers pick the right voice.", 1);
      const fsz = parseFloat(getComputedStyle(D.documentElement).fontSize), fsc = nat && nat.display ? nat.display.font : 1;
      add("ui", "scale", "Text scaling", fsc > 1.3 || fsz > 20 ? "warn" : "pass", "Page text " + fsz + " px" + (nat && nat.display ? ", system font scale " + fsc.toFixed(2) + "x" : ""), "Large system text can clip layouts. Check rooms and settings at this scale.", 1);
      const vv = W.visualViewport;
      add("ui", "view", "Screen and viewport", "info", W.innerWidth + " x " + W.innerHeight + " CSS px at " + (W.devicePixelRatio || 1) + "x" + (vv && vv.scale !== 1 ? ", zoom " + vv.scale.toFixed(2) : "") + ", " + (W.innerWidth < W.innerHeight ? "portrait" : "landscape") + ", " + (Math.min(screen.width, screen.height) >= 600 ? "tablet class" : "phone class"), "", 1);
      const cn = NV.connection || {};
      add("net", "on", "Online", NV.onLine ? "pass" : "fail", NV.onLine ? "The device reports a connection" + (cn.effectiveType ? " (" + cn.effectiveType + (cn.downlink ? ", " + cn.downlink + " Mbps" : "") + (cn.rtt ? ", " + cn.rtt + " ms round trip" : "") + ")" : "") : "The device is offline", "Check WiFi or mobile data.", 3);
      const want = cfg.proxy ? 1 : (cfg.relays || []).length;
      add("net", "rel", "Relay connections", sock ? "pass" : room ? "warn" : "info", sock ? sock + " open of " + (want || hostN) + " planned" : "No live relay connection. " + (room ? "Open room should have one." : "Open a room to test"), "Relays can be slow or down. Nesh retries on its own.", 2);
      const att = C.wsOpen + C.wsErr, wf = att ? C.wsErr / att : 0;
      add("net", "wsf", "Connection failures", att > 2 ? lo(wf, 0.15, 0.4) : "info", att ? C.wsErr + " of " + att + " socket attempts failed" : "No attempts yet", "", 2);
      const wl = [].concat(...Object.values(ST.hosts).map((h2) => h2.lat));
      add("net", "wsl", "Connection speed", wl.length ? lo(avg(wl), 1500, 4e3) : "info", wl.length ? "Sockets open in " + Math.round(avg(wl)) + " ms on average" : "Not measured yet", "", 1);
      const fl = [].concat(...Object.values(ST.fhosts).map((h2) => h2.lat)), ft = C.fOk + C.fFail;
      add("net", "fetch", "Request failures", ft > 3 ? lo(C.fFail / ft, 0.1, 0.3) : "info", ft ? C.fFail + " of " + ft + " requests failed" + (fl.length ? ", average " + Math.round(avg(fl)) + " ms" : "") : "No requests yet", "", 2);
      add("net", "slow", "Slow responses", lo(C.fSlow, 1, 4), C.fSlow + " request(s) took over 4 s", "", 1);
      add("net", "retry", "Retry storms", lo(C.wsRetry + C.fRetry, 4, 12), C.wsRetry + C.fRetry + " retries in this session", "", 1);
      add("net", "sv", "Data saver", cn.saveData ? "info" : "info", cn.saveData ? "Browser data saver is on" : "Browser data saver is off", "", 1);
      if (nat && nat.net) add("net", "nnet", "Android network", nat.net.online ? nat.net.validated ? "pass" : "warn" : "fail", nat.net.online ? (nat.net.wifi ? "WiFi" : nat.net.cell ? "Mobile data" : "Connected") + (nat.net.vpn ? ", VPN on" : "") + (nat.net.metered ? ", metered" : "") + (nat.net.validated ? "" : ", Android could not confirm internet") : "Android reports no network", "", 2);
      add("sec", "ctx", "Secure connection", W.isSecureContext && location.protocol === "https:" ? "pass" : "fail", W.isSecureContext && location.protocol === "https:" ? "Page runs over HTTPS in a secure context" : "Not HTTPS or not a secure context", "Use the https address. Without it, encryption and clipboard features break.", 3, !W.isSecureContext);
      const mixed = location.protocol === "https:" ? res.filter((e) => e.name.startsWith("http:")).length : 0;
      add("sec", "mix", "Mixed content", mixed ? "fail" : "pass", mixed ? mixed + " file(s) loaded without HTTPS" : "Nothing loaded without HTTPS", "", 2);
      const meta = $('meta[http-equiv="Content-Security-Policy" i]'), csp = hdr && hdr.csp || meta && meta.content || "";
      add("sec", "csp", "Content security policy", !csp ? "fail" : "pass", csp ? "Active" + (hdr && hdr.csp ? " via header" : " via page tag") : "No policy found", "A policy stops injected code from running.", 3);
      if (csp) {
        const bad = [];
        if (/script-src[^;]*'unsafe-inline'/.test(csp)) bad.push("scripts allow unsafe-inline");
        if (/'unsafe-eval'/.test(csp)) bad.push("unsafe-eval is allowed");
        if (!/(default-src|script-src)/.test(csp)) bad.push("no script rule");
        if (/script-src[^;]*\s\*/.test(csp)) bad.push("scripts allowed from anywhere");
        add("sec", "cspq", "Policy strength", bad.length ? "warn" : "pass", bad.length ? bad.join(", ") : "Strict: default deny, no unsafe-inline, no unsafe-eval", "Tighten the policy so only your own files can run.", 2);
      }
      probeT = Date.now();
      let ev = false;
      try {
        new Function("return 1")();
        ev = true;
      } catch {
        ev = false;
      }
      add("sec", "eval", "Dynamic code blocked", ev ? "warn" : "pass", ev ? "eval and new Function are allowed" : "eval is blocked by policy", "", 1);
      const framed = safe(() => W.top !== W.self, true);
      add("sec", "frame", "Clickjacking (framing)", framed ? "fail" : "pass", framed ? "Nesh is running inside a frame on another page" : "Not embedded in another page", "Open Nesh directly, not through another site.", 3, framed);
      const own = location.origin, okHosts = /* @__PURE__ */ new Set([location.host]);
      [cfg.proxy, ...cfg.relays || [], ...cfg.blossom || []].forEach((u) => {
        const x = hostOf(u);
        if (x) okHosts.add(x);
      });
      const tp = /* @__PURE__ */ new Set();
      for (const e of res) {
        if (/^(fetch|xmlhttprequest|beacon)$/.test(e.initiatorType)) continue;
        const n = e.name;
        if (n.startsWith("blob:") || n.startsWith("data:") || /^(chrome|moz|safari-web)-extension:/.test(n)) continue;
        const x = hostOf(n);
        if (x && !okHosts.has(x) && safe(() => new URL(n, location.href).origin !== own, false)) tp.add(x);
      }
      add("sec", "tp", "Third-party files", tp.size ? "fail" : "pass", tp.size ? "Loaded from other sites: " + [...tp].slice(0, 5).join(", ") : "Every file comes from Nesh itself", "Third-party code could watch you. Remove it.", 3, tp.size > 2);
      const dest = [.../* @__PURE__ */ new Set([...Object.keys(ST.hosts), ...Object.keys(ST.fhosts)])].filter((x) => x !== "local" && !okHosts.has(x));
      add("sec", "dest", "Network destinations", dest.length ? "fail" : "pass", dest.length ? "Connected outside the Nesh proxy and relays: " + dest.slice(0, 4).join(", ") : "Only Nesh's own proxy and relays were contacted (" + okHosts.size + " allowed hosts)", "Unknown servers should never see Nesh traffic.", 3, dest.length > 0);
      const adHit = /* @__PURE__ */ new Set();
      for (const e of res) if (AD.test(e.name)) adHit.add(hostOf(e.name));
      $$("script[src],iframe[src],img[src],link[href]").forEach((x) => {
        const u = x.src || x.href;
        if (AD.test(u)) adHit.add(hostOf(u));
      });
      [...Object.keys(ST.hosts), ...Object.keys(ST.fhosts)].forEach((h2) => {
        if (AD.test(h2)) adHit.add(h2);
      });
      add("sec", "trk", "Trackers and analytics", adHit.size ? "fail" : "pass", adHit.size ? "Found: " + [...adHit].slice(0, 5).join(", ") : "No tracker or analytics domain contacted", "Nesh promises no tracking. Remove these.", 3, adHit.size > 0);
      const adEl = $$('ins.adsbygoogle,iframe[src*="ads"],[id^="google_ads"],[data-ad-client],[class*="ad-slot"],[class*="adsbox"]:not(.adsbox)').length;
      add("sec", "ads", "Ads in the page", adEl ? "fail" : "pass", adEl ? adEl + " ad slot(s) found in the page" : "No ads or ad frames present", "", 2);
      if (!NATIVE) add("sec", "blk", "Ad and tracker blocker", "info", bait ? "A blocker is active in this browser, which also limits trackers elsewhere" : "No ad blocker detected. Consider uBlock Origin for the rest of the web", "", 1);
      const ex = [];
      for (const [n, s] of EXT) if (safe(() => D.querySelector(s), null)) ex.push(n);
      const ee = res.some((e) => /^(chrome|moz|safari-web)-extension:/.test(e.name));
      if (ee && !ex.length) ex.push("an extension");
      if (!NATIVE) add("sec", "ext", "Extensions touching the page", ex.length ? "warn" : "pass", ex.length ? "Detected: " + ex.join(", ") + ". Extensions with page access can read what you see" : "No extension traces found", "Use a clean browser profile for private chats.", 2);
      const ck = (D.cookie || "").split(";").filter(Boolean).length;
      add("sec", "ck", "Cookies readable by scripts", ck ? "warn" : "pass", ck ? ck + " cookie(s) are visible to scripts" : "No script-readable cookies", "Nesh does not need cookies.", 1);
      const blank = $$('a[target="_blank"]').filter((a) => !/noopener/.test(a.rel || "") && hostOf(a.href) !== location.host).length;
      add("sec", "noop", "Safe external links", blank ? "warn" : "pass", blank ? blank + " external link(s) open a tab without noopener" : "External links use noopener", 'Add rel="noopener noreferrer".', 1);
      const httpL = $$('a[href^="http:"],form[action^="http:"]').length;
      add("sec", "httpl", "Insecure links", httpL ? "warn" : "pass", httpL ? httpL + " link(s) use plain http" : "No plain http links", "", 1);
      add("sec", "auto", "Automation or debugging", NV.webdriver ? "fail" : "pass", NV.webdriver ? "This browser reports automation (webdriver)" : "No automation flag", "A controlled browser can read the page. Use a normal browser.", 2);
      const feats = { WebCrypto: !!(W.crypto && crypto.subtle), RandomValues: !!(W.crypto && crypto.getRandomValues), IndexedDB: !!W.indexedDB, WebSocket: !!W.WebSocket, Workers: !!W.Worker, TextEncoder: !!W.TextEncoder, BigInt: typeof BigInt === "function", Blob: !!W.Blob, Streams: !!W.ReadableStream, WebRTC: !!W.RTCPeerConnection }, miss = Object.keys(feats).filter((k) => !feats[k]);
      add("sec", "feat", "Required browser features", miss.length ? "fail" : "pass", miss.length ? "Missing: " + miss.join(", ") : "All " + Object.keys(feats).length + " required features are present", "Update the browser or Android System WebView.", 2, miss.includes("WebCrypto"));
      const minV = { Chrome: 120, Edge: 120, Opera: 105, Firefox: 120, Safari: 16, "Android WebView": 120 }, need = minV[bi.name];
      add("sec", "bver", NATIVE ? "WebView version" : "Browser version", need && bi.v ? bi.v >= need ? "pass" : "warn" : "info", bi.name + " " + (bi.v || "?") + (need && bi.v && bi.v < need ? " is old, update it for security fixes" : ""), NATIVE ? "Update Android System WebView in Play Store." : "Update your browser.", 2);
      if (!NATIVE) {
        const onion = /\.onion$/.test(location.hostname), tor = onion || /Firefox/.test(NV.userAgent) && NV.hardwareConcurrency === 2 && !(NV.plugins && NV.plugins.length) && W.innerWidth % 200 === 0;
        add("sec", "tor", "Tor or onion", onion ? "pass" : "info", onion ? "On the .onion address. Your IP is hidden from Nesh" : tor ? "Looks like Tor Browser" : "Not using Tor. Your IP is visible to the site and your provider", "For best IP privacy use Tor Browser with the .onion address.", 1);
        if (rtc && rtc.have) add("sec", "rtc", "WebRTC local IP leak", rtc.local.length ? "warn" : "pass", rtc.local.length ? "Sites can read your local address: " + rtc.local[0] : rtc.mdns ? "Local address is hidden by the browser (mDNS)" : "No local address exposed", "Turn on mDNS / disable WebRTC IP handling in browser privacy settings.", 2);
        const cv = safe(() => {
          const f = () => {
            const c = D.createElement("canvas");
            c.width = 80;
            c.height = 20;
            const x = c.getContext("2d");
            x.textBaseline = "top";
            x.font = "14px Arial";
            x.fillText("Prabh V1 ☃", 2, 2);
            return c.toDataURL();
          };
          return f() !== f();
        }, false), gl = safe(() => {
          const g = D.createElement("canvas").getContext("webgl"), e = g && g.getExtension("WEBGL_debug_renderer_info");
          return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : "";
        }, ""), fp = [(NV.languages || []).length > 1 ? "languages" : "", NV.hardwareConcurrency > 2 ? "cores" : "", NV.deviceMemory ? "memory" : "", gl ? "GPU name" : "", NV.plugins && NV.plugins.length ? "plugins" : "", screen.colorDepth > 24 ? "color depth" : ""].filter(Boolean);
        add("sec", "fp", "Fingerprint exposure", cv ? "pass" : fp.length > 3 ? "warn" : "info", cv ? "Canvas is randomised, so fingerprinting is harder" : "Sites can read: " + (fp.join(", ") || "little") + (gl ? " (" + scrub(gl).slice(0, 40) + ")" : ""), "Privacy browsers (Tor, Brave, Firefox resist fingerprinting) reduce this.", 1);
        const gpc = NV.globalPrivacyControl, dnt = NV.doNotTrack === "1";
        add("sec", "dnt", "Do Not Track and GPC", gpc || dnt ? "pass" : "info", (gpc ? "Global Privacy Control on. " : "") + (dnt ? "Do Not Track on." : !gpc ? "Both off" : ""), "Turn on Global Privacy Control in browser settings.", 1);
        const hd = hdr && !hdr.bad ? hdr : null;
        if (hd) {
          const m = [];
          if (!hd.hsts) m.push("HSTS");
          if (!/nosniff/i.test(hd.xcto)) m.push("X-Content-Type-Options");
          if (!hd.rp) m.push("Referrer-Policy");
          if (!hd.pp) m.push("Permissions-Policy");
          if (!hd.coop) m.push("Cross-Origin-Opener-Policy");
          if (!hd.xfo && !/frame-ancestors/.test(hd.csp || "")) m.push("frame-ancestors");
          if (!hd.csp) m.push("CSP header");
          add("sec", "hdr", "Security headers", m.length ? m.length > 3 ? "fail" : "warn" : "pass", m.length ? "Missing: " + m.join(", ") : "HSTS, nosniff, referrer, permissions, COOP and framing rules all set", "Set these in the web server headers.", 3);
          const lk = [hd.server, hd.pw].filter((x) => /\d/.test(x || ""));
          add("sec", "leak", "Server version leak", lk.length ? "warn" : "pass", lk.length ? "Server reveals: " + lk.join(", ") : "Server does not reveal its version", "Hide Server and X-Powered-By versions.", 1);
        } else add("sec", "hdr", "Security headers", "info", "Could not read the page headers from this browser", "", 1);
        safe(() => {
          if (NV.serviceWorker && NV.serviceWorker.controller) add("sec", "sw", "Service worker", "info", "A service worker controls this page (" + scrub(NV.serviceWorker.controller.scriptURL).split("/").pop() + ")", "", 1);
        });
      }
      if (NATIVE && sec) {
        add("sec", "root", "Rooted phone", sec.root ? "fail" : "pass", sec.root ? "This phone looks rooted. Other apps could read Nesh data" : "No root found", "", 3, !!sec.root);
        add("sec", "dbg", "Debugger attached", sec.debugger ? "fail" : "pass", sec.debugger ? "A debugger is attached" : "No debugger attached", "", 3, !!sec.debugger);
        add("sec", "adb", "USB debugging", sec.adb ? "warn" : "pass", sec.adb ? "USB debugging is on" : "USB debugging is off", "Turn off Developer options when not needed.", 1);
        add("sec", "lock", "Phone screen lock", sec.screenLock ? "pass" : "fail", sec.screenLock ? "A screen lock is set" : "No screen lock", "Set a PIN, pattern or fingerprint in Android settings.", 3);
        add("sec", "a11y", "Screen-reading apps", sec.a11y && sec.a11y.length ? "warn" : "pass", sec.a11y && sec.a11y.length ? "Apps with screen access: " + sec.a11y.slice(0, 4).join(", ") : "No third-party app can read the screen", "Remove accessibility access from apps you do not trust.", 2);
        if (sec.patchDays >= 0) add("sec", "patch", "Android security patch", sec.patchDays > 365 ? "fail" : sec.patchDays > 180 ? "warn" : "pass", "Patch is " + sec.patchDays + " days old", "Install system updates.", 2);
        add("sec", "pin", "Nesh lock", prefs.appLock || prefs.pin ? "pass" : "warn", prefs.appLock ? "Lock Nesh is on" : prefs.pin ? "PIN is set" : "Nesh opens without a lock", "Turn on Lock Nesh in Security settings.", 2);
        add("sec", "scr", "Screenshot protection", prefs.secure ? "pass" : "info", prefs.secure ? "Screenshots and app switcher are blocked" : "Screenshots are allowed", "", 1);
        if (nat && nat.app) add("sec", "dbgb", "Build type", nat.app.debuggable ? "warn" : "pass", nat.app.debuggable ? "This is a debuggable build" : "Release build", "Use a release build for real chats.", 2);
      }
      const perm = [];
      if (!NATIVE) for (const n of ["camera", "microphone", "geolocation"]) safe(() => NV.permissions && NV.permissions.query({ name: n }).then((p) => {
        if (p.state === "granted") perm.push(n);
      }));
      const ps = nat && nat.perm ? Object.entries(nat.perm).filter(([k, v]) => v && k !== "notif").map(([k]) => k) : perm;
      add("sec", "perm", "Permissions granted", ps.length > 2 ? "warn" : "info", ps.length ? ps.join(", ") : "No camera, microphone or location permission granted", "Remove permissions you do not use.", 1);
      add("sec", "store", "Where keys are kept", NATIVE ? "pass" : "info", NATIVE ? "Room keys are sealed by the Android keystore on this phone" : "Room keys stay inside this browser only and never reach a server", "", 1);
      const dm = NV.deviceMemory;
      if (nat && nat.memory) {
        const m = nat.memory, r = m.avail / m.total;
        add("dev", "mem", "Phone memory", m.low ? "fail" : lo(1 - r, 0.8, 0.92), mb(m.avail) + " free of " + mb(m.total) + (m.low ? ". Android reports low memory" : ""), "Close other apps.", 3);
      } else if (dm) add("dev", "mem", "Device memory", dm >= 4 ? "pass" : dm >= 2 ? "warn" : "fail", "About " + dm + " GB (rounded by the browser)", "", 2);
      if (nat && nat.memory) {
        const m = nat.memory;
        add("dev", "trim", "Memory pressure events", lo(m.trims, 0, 3), m.trims ? m.trims + " time(s) Android asked the app to free memory" : "Android never asked Nesh to free memory", "", 2);
        add("dev", "nheap", "App memory use", "info", "Java heap " + mb(m.heapUsed) + " of " + mb(m.heapMax) + ", native " + mb(m.native), "", 1);
      }
      if (nat && nat.storage && nat.storage.total) {
        const fr = nat.storage.free / nat.storage.total;
        add("dev", "disk", "Phone storage", hi(fr, 0.2, 0.1), mb(nat.storage.free) + " free of " + mb(nat.storage.total), "Free space so Nesh can store media and keys.", 3);
      } else safe(() => NV.storage && NV.storage.estimate && NV.storage.estimate().then((e) => {
        ST.est = e;
      }));
      if (!nat && ST.est && ST.est.quota) {
        const r = ST.est.usage / ST.est.quota;
        add("dev", "disk", "Browser storage", lo(r, 0.6, 0.85), mb(ST.est.usage) + " used of " + mb(ST.est.quota), "", 1);
      }
      if (nat && nat.power) {
        const p = nat.power;
        if (p.level >= 0) add("dev", "bat", "Battery", p.level < 10 && !p.charging ? "fail" : p.level < 20 && !p.charging ? "warn" : "pass", p.level + "%" + (p.charging ? " charging" : "") + (p.saver ? ", battery saver on" : ""), "Battery saver slows background alerts.", 1);
        add("dev", "heat", "Phone temperature", p.temp >= 45 ? "fail" : p.temp >= 40 ? "warn" : "pass", p.temp + " C, thermal state " + p.thermal, "A hot phone slows everything. Let it cool.", 2);
        add("dev", "batopt", "Battery restrictions", prefs.bgAlerts && !p.batteryFree ? "warn" : "pass", p.batteryFree ? "Nesh is exempt from battery limits" : prefs.bgAlerts ? "Android may stop background alerts" : "Not needed", "Set Battery to Unrestricted in app settings.", 1);
      }
      if (nat && nat.display) {
        const d = nat.display;
        add("dev", "disp", "Display", d.swDp < 320 ? "warn" : "pass", d.wPx + " x " + d.hPx + " px, " + d.wDp + " x " + d.hDp + " dp, " + d.dpi + " dpi" + (d.hz ? ", " + Math.round(d.hz) + " Hz" : ""), "", 1);
      }
      if (nat && nat.device) add("dev", "os", "Android version", nat.device.sdk < 30 ? "warn" : "pass", nat.device.brand + " " + nat.device.model + ", Android " + nat.device.android + " (API " + nat.device.sdk + "), " + nat.device.abi, "Older Android versions no longer get security updates.", 1);
      if (nat && nat.app && nat.app.webview) {
        const wv = parseInt(nat.app.webview) || 0;
        add("dev", "wv", "Android System WebView", wv && wv < 120 ? "warn" : "pass", nat.app.webview + " (" + nat.app.webviewPkg + ")", "Update it in Play Store.", 2);
      }
      add("dev", "cpu", "CPU cores", NV.hardwareConcurrency >= 4 ? "pass" : "info", (NV.hardwareConcurrency || "?") + " logical cores", "", 1);
      safe(() => NV.getBattery && NV.getBattery().then((b) => {
        ST.bat = b;
      }));
      if (!nat && ST.bat) add("dev", "bat", "Battery", ST.bat.level < 0.1 && !ST.bat.charging ? "fail" : ST.bat.level < 0.2 && !ST.bat.charging ? "warn" : "pass", Math.round(ST.bat.level * 100) + "%" + (ST.bat.charging ? " charging" : ""), "", 1);
      add("dev", "pwa", "App mode", "info", NATIVE ? "Running inside the Nesh Android app" : safe(() => matchMedia("(display-mode: standalone)").matches, false) ? "Installed web app" : "Running in a browser tab", "", 1);
      const ver = nat && nat.app ? nat.app.version : "";
      const V = { pass: 1, warn: 0.55, fail: 0 }, cats = CATS.map(([id, name, sub, wt]) => {
        const it = OUT.filter((x) => x.cat === id), sc = it.filter((x) => x.s !== "info"), tw = sc.reduce((a, x) => a + x.w, 0);
        return { id, name, sub, wt, items: it, score: tw ? Math.round(100 * sc.reduce((a, x) => a + x.w * V[x.s], 0) / tw) : null, fail: it.filter((x) => x.s === "fail").length, warn: it.filter((x) => x.s === "warn").length, pass: it.filter((x) => x.s === "pass").length };
      }).filter((c) => c.items.length);
      const sw = cats.filter((c) => c.score !== null).reduce((a, c) => a + c.wt, 0);
      let score = Math.round(cats.filter((c) => c.score !== null).reduce((a, c) => a + c.wt * c.score, 0) / (sw || 1));
      const crit = OUT.some((x) => x.crit && x.s === "fail");
      if (crit) score = Math.min(score, 69);
      const counts = { pass: OUT.filter((x) => x.s === "pass").length, warn: OUT.filter((x) => x.s === "warn").length, fail: OUT.filter((x) => x.s === "fail").length, info: OUT.filter((x) => x.s === "info").length };
      ST.res = { score, crit, cats, items: OUT, counts, at: Date.now(), ms: Math.round(PF.now() - t0), ver, nat };
      ST.scanAt = Date.now();
      if (!ST.hist.length || Date.now() - ST.hist[ST.hist.length - 1][0] > 3e4) {
        ST.hist.push([Date.now(), score]);
        if (ST.hist.length > 30) ST.hist.shift();
        ls.set("prabh.hist", JSON.stringify(ST.hist));
      }
    } catch (e) {
      log("prabh", "Scan error: " + (e && e.message), "warn");
      ST.res = ST.res || { score: 0, cats: [], items: [], counts: { pass: 0, warn: 0, fail: 0, info: 0 }, at: Date.now(), ms: 0 };
    }
    ST.scanning = false;
    paintRow();
    if (ST.open) paintAll();
    return ST.res;
  }
  const NS = "http://www.w3.org/2000/svg";
  const h = (t, p, ...k) => {
    const e = D.createElement(t);
    if (p) for (const a in p) {
      const v = p[a];
      if (v == null || v === false) continue;
      if (a === "class") e.className = v;
      else if (a === "text") e.textContent = v;
      else if (a.startsWith("on")) e[a] = v;
      else e.setAttribute(a, v === true ? "" : v);
    }
    for (const x of k.flat()) if (x != null && x !== false) e.append(x.nodeType ? x : D.createTextNode(String(x)));
    return e;
  };
  const sv = (d, cls, sw) => {
    const s = D.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("class", "pv-i" + (cls ? " " + cls : ""));
    s.setAttribute("aria-hidden", "true");
    const p = D.createElementNS(NS, "path");
    p.setAttribute("d", d);
    p.setAttribute("fill", "none");
    p.setAttribute("stroke", "currentColor");
    p.setAttribute("stroke-width", sw || "2.2");
    p.setAttribute("stroke-linecap", "round");
    p.setAttribute("stroke-linejoin", "round");
    s.append(p);
    return s;
  };
  const spEl = () => {
    const s = D.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 100 28");
    s.setAttribute("preserveAspectRatio", "none");
    s.setAttribute("class", "pv-sp");
    s.setAttribute("aria-hidden", "true");
    return s;
  };
  const IC = {
    back: "M15 5l-7 7 7 7",
    ref: "M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5",
    copy: "M9 9h10v11H9zM5 15V4h10",
    chev: "M9 6l6 6-6 6",
    share: "M12 3v12M7 8l5-5 5 5M5 14v6h14v-6",
    trash: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13",
    pass: "M5 12.5l4.5 4.5L19 7.5",
    warn: "M12 7v6.5M12 17.2v.1",
    fail: "M7 7l10 10M17 7L7 17",
    info: "M12 11v6M12 7.2v.1"
  };
  const lvOf = (s) => s >= 90 ? "g" : s >= 75 ? "o" : s >= 55 ? "w" : "b", LBL = { g: "Excellent", o: "Good", w: "Needs work", b: "Poor" };
  let root = null, ui = { filter: "all", cat: null, open: /* @__PURE__ */ new Set(), returnFocus: null }, liveT = 0;
  function paintRow() {
    const r = ST.res, b = $("#pv-badge"), s = $("#pv-score"), sub = $("#pv-sub");
    if (!b) return;
    if (!r) {
      s.textContent = "..";
      b.dataset.lv = "x";
      return;
    }
    s.textContent = String(r.score);
    b.dataset.lv = lvOf(r.score);
    const n = r.counts.fail + r.counts.warn;
    if (sub) sub.textContent = "Error monitoring system on app" + (n ? " · " + n + " to review" : "");
  }
  function mount() {
    if (root) return;
    const bar = h(
      "div",
      { class: "pv-bar" },
      h("button", { class: "pv-ib", type: "button", "aria-label": "Back", id: "pv-back", onclick: close }, sv(IC.back)),
      h("div", { class: "pv-bt" }, h("b", { text: "Prabh V1 Lab" }), h("small", { text: "Error monitoring system" })),
      h("button", { class: "pv-ib", type: "button", "aria-label": "Scan again", id: "pv-ref", onclick: () => rescan() }, sv(IC.ref)),
      h("button", { class: "pv-ib", type: "button", "aria-label": "Copy report", id: "pv-cp", onclick: copyReport }, sv(IC.copy))
    );
    const ring = D.createElementNS(NS, "svg");
    ring.setAttribute("viewBox", "0 0 160 160");
    ring.setAttribute("class", "pv-ring");
    ring.setAttribute("aria-hidden", "true");
    for (const c of ["pv-rg-bg", "pv-rg-fg"]) {
      const e = D.createElementNS(NS, "circle");
      e.setAttribute("cx", "80");
      e.setAttribute("cy", "80");
      e.setAttribute("r", "68");
      e.setAttribute("class", c);
      e.setAttribute("fill", "none");
      e.setAttribute("stroke-width", "12");
      e.setAttribute("stroke-linecap", "round");
      ring.append(e);
    }
    const fg = ring.querySelector(".pv-rg-fg");
    fg.setAttribute("stroke-dasharray", String(2 * Math.PI * 68));
    fg.setAttribute("transform", "rotate(-90 80 80)");
    const hero = h(
      "section",
      { class: "pv-hero", "aria-live": "polite" },
      h("div", { class: "pv-rw" }, ring, h("div", { class: "pv-rc" }, h("b", { id: "pv-n", text: "--" }), h("small", { text: "of 100" }))),
      h("div", { class: "pv-hi" }, h("b", { id: "pv-gr", text: "Scanning" }), h("p", { id: "pv-sum", text: "Checking this device, the app and the chat engine..." }), h("div", { class: "pv-tr", id: "pv-tr" }))
    );
    const live = h("section", { class: "pv-live", "aria-label": "Live" }, ...["fps", "lag", "heap", "iss"].map((k) => h("div", { class: "pv-tile", id: "pv-t-" + k }, h("small", { text: { fps: "Frames per second", lag: "UI delay", heap: "JS memory", iss: "Issues logged" }[k] }), h("b", { text: "--" }), spEl())));
    root = h(
      "div",
      { class: "pv", id: "pv", role: "dialog", "aria-modal": "true", "aria-label": "Prabh V1 Lab", hidden: true, tabindex: "-1", "data-lv": "x" },
      bar,
      h("div", { class: "pv-sc", id: "pv-sc" }, h(
        "div",
        { class: "pv-in" },
        hero,
        live,
        h("h3", { class: "pv-h", text: "Areas checked" }),
        h("div", { class: "pv-cats", id: "pv-cats" }),
        h("div", { class: "pv-chips", id: "pv-chips", role: "tablist", "aria-label": "Filter checks" }),
        h("div", { class: "pv-list", id: "pv-list" }),
        h("div", { class: "pv-lh" }, h("h3", { class: "pv-h", text: "Live error log" }), h("button", { class: "pv-lb", type: "button", onclick: clearLog, "aria-label": "Clear log" }, sv(IC.trash), "Clear")),
        h("div", { class: "pv-log", id: "pv-log" }),
        h("div", { class: "pv-act" }, h("button", { class: "pv-btn", type: "button", onclick: copyReport }, sv(IC.copy), "Copy full report"), h("button", { class: "pv-btn pv-sec", type: "button", onclick: mailReport }, sv(IC.share), "Email report"), h("button", { class: "pv-btn pv-sec", type: "button", id: "pv-share", onclick: shareReport }, sv(IC.share), "Share")),
        h("p", { class: "pv-note", text: "Prabh V1 runs only on this device. It never records chat text, room keys, invite links or anything after a # in an address. Reports you copy contain no message content." })
      ))
    );
    D.body.append(root);
    root.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
        return;
      }
      if (e.key !== "Tab") return;
      const f = $$("button:not([disabled]),[tabindex='0']", root).filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const a = f[0], z = f[f.length - 1];
      if (e.shiftKey && D.activeElement === a) {
        e.preventDefault();
        z.focus();
      } else if (!e.shiftKey && D.activeElement === z) {
        e.preventDefault();
        a.focus();
      }
    });
    if (!NV.share) $("#pv-share").hidden = true;
  }
  function spark(el, arr, mx) {
    const n = arr.length;
    while (el.firstChild) el.firstChild.remove();
    if (n < 2) return;
    const m = mx || Math.max(...arr, 1), pts = arr.map((v, i) => (i / (n - 1) * 100).toFixed(1) + "," + (26 - clamp(v / m, 0, 1) * 24).toFixed(1)).join(" "), pl = D.createElementNS(NS, "polyline");
    pl.setAttribute("points", pts);
    pl.setAttribute("fill", "none");
    pl.setAttribute("stroke", "currentColor");
    pl.setAttribute("stroke-width", "2");
    pl.setAttribute("stroke-linejoin", "round");
    pl.setAttribute("stroke-linecap", "round");
    pl.setAttribute("vector-effect", "non-scaling-stroke");
    el.append(pl);
  }
  function paintLive() {
    if (!root) return;
    const set = (k, v, a, m) => {
      const t = $("#pv-t-" + k, root);
      t.querySelector("b").textContent = v;
      spark(t.querySelector("svg"), a, m);
    };
    const f = ST.fps.length ? ST.fps[ST.fps.length - 1] : 0;
    set("fps", f ? f + " fps" : "--", ST.fps.slice(-40), Math.max(60, ...ST.fps));
    const l = ST.lag.slice(-40);
    set("lag", l.length ? Math.round(avg(l.slice(-8))) + " ms" : "--", l, Math.max(100, ...l));
    const pm = PF.memory;
    set("heap", pm ? Math.round(pm.usedJSHeapSize / 1048576) + " MB" : ST.res && ST.res.nat && ST.res.nat.memory ? Math.round(ST.res.nat.memory.heapUsed / 1048576) + " MB" : "n/a", ST.heap.slice(-40));
    const ni = ST.log.filter((x) => x.sev !== "info").length;
    $("#pv-t-iss b", root).textContent = String(ni);
    const ia = [];
    spark($("#pv-t-iss svg", root), ia);
    $$(".pv-tile", root).forEach((t) => t.dataset.on = "1");
  }
  function paintLog() {
    if (!root) return;
    const box = $("#pv-log", root);
    box.textContent = "";
    if (!ST.log.length) {
      box.append(h("div", { class: "pv-empty" }, sv(IC.pass), h("div", {}, h("b", { text: "No errors recorded" }), h("small", { text: "Prabh V1 is watching crashes, freezes, failed sends and slow screens." }))));
      return;
    }
    for (const e of ST.log.slice(0, 30)) box.append(h("div", { class: "pv-ev", "data-sev": e.sev }, h("span", { class: "pv-k", text: e.kind }), h("div", { class: "pv-em" }, h("span", { text: e.msg }), h("small", { text: ago(e.t) + (e.n > 1 ? " · seen " + e.n + " times" : "") }))));
    if (prevLog.length && !ST.log.length) {
    }
  }
  function paintAll() {
    if (!root) return;
    const r = ST.res;
    if (!r) return;
    const lv = lvOf(r.score);
    root.dataset.lv = lv;
    const fg = $(".pv-rg-fg", root);
    fg.style.strokeDashoffset = String(2 * Math.PI * 68 * (1 - r.score / 100));
    const n = $("#pv-n", root), from = +n.dataset.v || 0;
    n.dataset.v = r.score;
    const t0 = PF.now();
    const step = (t) => {
      const p = clamp((t - t0) / 700, 0, 1), e = 1 - Math.pow(1 - p, 3);
      n.textContent = String(Math.round(from + (r.score - from) * e));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    $("#pv-gr", root).textContent = LBL[lv] + (r.crit ? " · critical issue" : "");
    $("#pv-sum", root).textContent = r.counts.pass + " passed, " + r.counts.warn + " to improve, " + r.counts.fail + " failing, " + r.counts.info + " notes. " + r.items.length + " checks · " + ago(r.at) + (r.ver ? " · v" + String(r.ver).replace(/^Nesh-/, "") : "");
    const tr = $("#pv-tr", root);
    tr.textContent = "";
    if (ST.hist.length > 1) {
      const s = D.createElementNS(NS, "svg");
      s.setAttribute("viewBox", "0 0 100 28");
      s.setAttribute("preserveAspectRatio", "none");
      s.setAttribute("class", "pv-sp");
      tr.append(h("small", { text: "Score trend" }), s);
      spark(s, ST.hist.map((x) => x[1]), 100);
    }
    const cb = $("#pv-cats", root);
    cb.textContent = "";
    for (const c of r.cats) {
      const l = c.score === null ? "i" : lvOf(c.score), on = ui.cat === c.id;
      const row = h(
        "button",
        { class: "pv-cat" + (on ? " on" : ""), type: "button", "data-lv": l, "aria-pressed": on ? "true" : "false", onclick: () => {
          ui.cat = on ? null : c.id;
          paintAll();
        } },
        h("div", { class: "pv-ct" }, h("b", { text: c.name }), h("small", { text: c.sub + (c.fail || c.warn ? " · " + (c.fail + c.warn) + " to review" : "") })),
        h("span", { class: "pv-cs", text: c.score === null ? "--" : String(c.score) }),
        h("i", { class: "pv-bw" }, h("i", { class: "pv-bf" }))
      );
      row.querySelector(".pv-bf").style.setProperty("--w", (c.score || 0) + "%");
      cb.append(row);
    }
    const chips = $("#pv-chips", root);
    chips.textContent = "";
    for (const [k, t] of [["all", "All " + r.items.length], ["issues", "To review " + (r.counts.fail + r.counts.warn)], ["pass", "Passed " + r.counts.pass], ["info", "Notes " + r.counts.info]]) chips.append(h("button", { class: "pv-chip" + (ui.filter === k ? " on" : ""), type: "button", role: "tab", "aria-selected": ui.filter === k ? "true" : "false", onclick: () => {
      ui.filter = k;
      paintAll();
    } }, t));
    if (ui.cat) {
      const c = r.cats.find((x) => x.id === ui.cat);
      chips.append(h("button", { class: "pv-chip x", type: "button", onclick: () => {
        ui.cat = null;
        paintAll();
      }, "aria-label": "Clear area filter" }, (c ? c.name : "") + "  ✕"));
    }
    const list = $("#pv-list", root);
    list.textContent = "";
    let shown = 0;
    for (const c of r.cats) {
      if (ui.cat && ui.cat !== c.id) continue;
      const it = c.items.filter((x) => ui.filter === "all" || (ui.filter === "issues" ? x.s === "fail" || x.s === "warn" : x.s === ui.filter)).sort((a, b) => ({ fail: 0, warn: 1, pass: 2, info: 3 })[a.s] - { fail: 0, warn: 1, pass: 2, info: 3 }[b.s]);
      if (!it.length) continue;
      const g = h("section", { class: "pv-g" }, h("h4", { text: c.name + "  " + it.length }));
      for (const x of it) {
        shown++;
        const key = x.cat + x.id, op = ui.open.has(key);
        const row = h("div", { class: "pv-it" + (op ? " open" : ""), "data-s": x.s }, h(
          "button",
          { class: "pv-ih", type: "button", "aria-expanded": op ? "true" : "false", onclick: () => {
            op ? ui.open.delete(key) : ui.open.add(key);
            paintAll();
          } },
          h("span", { class: "pv-st" }, sv(IC[x.s], "", x.s === "warn" || x.s === "info" ? "2.6" : "2.4")),
          h("span", { class: "pv-it-t" }, h("b", { text: x.t }), h("small", { text: x.d })),
          sv(IC.chev, "pv-ch", "2")
        ));
        if (op) {
          row.append(h("div", { class: "pv-ib2" }, h("p", { text: x.d || "No extra detail." }), x.fix && (x.s === "fail" || x.s === "warn") ? h("p", { class: "pv-fix" }, h("b", { text: "How to fix: " }), x.fix) : null));
        }
        g.append(row);
      }
      list.append(g);
    }
    if (!shown) list.append(h("div", { class: "pv-empty" }, sv(IC.pass), h("div", {}, h("b", { text: "Nothing in this view" }), h("small", { text: "Try another filter." }))));
    paintLive();
    paintLog();
  }
  function reportText() {
    const r = ST.res;
    if (!r) return "Prabh V1 Lab: no scan yet";
    const L = [];
    L.push("PRABH V1 LAB REPORT", new Date(r.at).toISOString() + (r.ver ? " · Nesh " + r.ver : ""), "Score " + r.score + "/100 (" + LBL[lvOf(r.score)] + ")" + (r.crit ? " - critical issue" : ""), "");
    for (const c of r.cats) L.push(c.name + ": " + (c.score === null ? "--" : c.score) + "/100  (" + c.pass + " ok, " + c.warn + " warn, " + c.fail + " fail)");
    L.push("");
    for (const s of ["fail", "warn"]) {
      const it = r.items.filter((x) => x.s === s);
      if (it.length) {
        L.push(s === "fail" ? "FAILING" : "TO IMPROVE");
        for (const x of it) L.push("- [" + x.cat + "] " + x.t + ": " + x.d + (x.fix ? " -> " + x.fix : ""));
        L.push("");
      }
    }
    L.push("PASSED");
    for (const x of r.items.filter((x2) => x2.s === "pass")) L.push("- [" + x.cat + "] " + x.t);
    L.push("");
    L.push("NOTES");
    for (const x of r.items.filter((x2) => x2.s === "info")) L.push("- " + x.t + ": " + x.d);
    L.push("", "RECENT EVENTS");
    if (!ST.log.length) L.push("(none)");
    for (const e of ST.log.slice(0, 25)) L.push("- " + new Date(e.t).toISOString() + " [" + e.kind + "] " + e.msg + (e.n > 1 ? " x" + e.n : ""));
    return L.join("\n");
  }
  async function copyReport() {
    const t = reportText();
    let ok = false;
    try {
      await NV.clipboard.writeText(t);
      ok = true;
    } catch {
      const a = h("textarea", { class: "pv-ta" });
      a.value = t;
      D.body.append(a);
      a.select();
      ok = safe(() => D.execCommand("copy"), false);
      a.remove();
    }
    toast(ok ? "Report copied" : "Could not copy");
  }
  function mailReport() {
    const a = h("a", { href: "mailto:reports@guhya.space?subject=" + encodeURIComponent("Nesh bug report") + "&body=" + encodeURIComponent("What happened:\n\n\n" + reportText().slice(0, 1500)), target: "_blank", rel: "noopener" });
    D.body.append(a);
    a.click();
    a.remove();
  }
  function shareReport() {
    safe(() => NV.share({ title: "Prabh V1 Lab report", text: reportText() }));
  }
  function toast(m) {
    const t = $("#toast");
    if (t) {
      t.textContent = m;
      t.classList.add("show");
      setTimeout(() => t.classList.remove("show"), 2200);
    }
  }
  function clearLog() {
    ST.log = [];
    prevLog.length = 0;
    ls.set("prabh.log", "[]");
    if (NATIVE) safe(() => NT.prabhClear());
    for (const k in C) C[k] = 0;
    ST.roomShifts = [];
    ST.cls = 0;
    paintLog();
    paintRow();
    rescan();
    toast("Log cleared");
  }
  async function rescan() {
    const b = $("#pv-ref");
    if (b) b.classList.add("spin");
    await scan();
    if (b) setTimeout(() => b.classList.remove("spin"), 300);
  }
  function open() {
    mount();
    ui.returnFocus = D.activeElement;
    root.hidden = false;
    ST.open = true;
    D.documentElement.classList.add("pv-lock");
    requestAnimationFrame(() => {
      root.classList.add("on");
      root.focus({ preventScroll: true });
    });
    if (ST.res) paintAll();
    else {
      paintLive();
      paintLog();
    }
    scan();
    clearInterval(liveT);
    liveT = setInterval(() => {
      paintLive();
      if (ST.res && Date.now() - ST.res.at > 15e3 && !ST.scanning) scan();
    }, 1e3);
    safe(() => NT && NT.haptic("tap"));
  }
  function close() {
    if (!root || root.hidden) return;
    root.classList.remove("on");
    ST.open = false;
    clearInterval(liveT);
    D.documentElement.classList.remove("pv-lock");
    setTimeout(() => {
      if (!ST.open) root.hidden = true;
    }, 220);
    const f = ui.returnFocus;
    if (f && f.focus) safe(() => f.focus({ preventScroll: true }));
  }
  function boot() {
    chatWatch();
    new MutationObserver(() => chatWatch()).observe(D.body, { childList: true, subtree: true });
    let lastView = D.body.dataset.view;
    new MutationObserver(() => {
      const v = D.body.dataset.view;
      if (v !== lastView) {
        if (v === "room") ST.roomSince = Date.now();
        lastView = v;
        chatWatch();
        if (v === "room") setTimeout(() => {
          if (!ST.scanning && Date.now() - ST.scanAt > 2e4) scan();
        }, 9e3);
      }
    }).observe(D.body, { attributes: true, attributeFilter: ["data-view"] });
    $$("[data-prabh-open]").forEach((b) => b.addEventListener("click", open));
    const pb = W.__neshBack;
    if (typeof pb === "function") W.__neshBack = () => {
      if (ST.open) {
        close();
        return true;
      }
      return pb();
    };
    else W.__neshBack = () => {
      if (ST.open) {
        close();
        return true;
      }
      return false;
    };
    const idle = W.requestIdleCallback || ((f) => setTimeout(f, 1));
    setTimeout(() => idle(() => scan(), { timeout: 4e3 }), 3500);
    setInterval(() => {
      if (!D.hidden && !ST.open && !ST.scanning) idle(() => scan(), { timeout: 4e3 });
    }, 6e4);
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot);
  else boot();
  W.PrabhLab = { open, close, scan, report: reportText, state: () => ({ counters: { ...C }, log: ST.log.map(({ kind, msg, sev, t, n }) => ({ kind, msg, sev, t, n })), result: ST.res && { score: ST.res.score, counts: ST.res.counts } }) };
})();
