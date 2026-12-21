(() => {
  "use strict";
  const N = window.NeshNative;
  const host = document.getElementById("shield");
  if (!N || !host) return;
  const SVGNS = "http://www.w3.org/2000/svg";
  const DAY = 864e5;
  const LS = {
    get(k, d) {
      try {
        const v = localStorage.getItem(k);
        return v == null ? d : v;
      } catch (e) {
        return d;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(k, v);
      } catch (e) {
      }
    },
    del(k) {
      try {
        localStorage.removeItem(k);
      } catch (e) {
      }
    },
    json(k, d) {
      try {
        const v = JSON.parse(localStorage.getItem(k));
        return v == null ? d : v;
      } catch (e) {
        return d;
      }
    },
    put(k, o) {
      try {
        localStorage.setItem(k, JSON.stringify(o));
      } catch (e) {
      }
    }
  };
  const h = (tag, p, ...kids) => {
    const e = document.createElement(tag);
    if (p) for (const k in p) {
      const v = p[k];
      if (v == null || v === false) continue;
      if (k === "class") e.className = v;
      else if (k === "text") e.textContent = v;
      else if (k.startsWith("on")) e[k] = v;
      else e.setAttribute(k, v === true ? "" : v);
    }
    for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
    return e;
  };
  const sv = (tag, p) => {
    const e = document.createElementNS(SVGNS, tag);
    for (const k in p) e.setAttribute(k, p[k]);
    return e;
  };
  const ico = (id, cls) => {
    const s = sv("svg", { class: "ic" + (cls ? " " + cls : "") });
    s.append(sv("use", { href: "#i-" + id }));
    return s;
  };
  const toast = (m) => {
    try {
      window.__neshToast && window.__neshToast(m);
    } catch (e) {
    }
  };
  const buzz = (k) => {
    try {
      N.haptic(k);
    } catch (e) {
    }
  };
  const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");
  const today = () => Math.floor((Date.now() - (/* @__PURE__ */ new Date()).getTimezoneOffset() * 6e4) / DAY);
  const ago = (t) => {
    const s = Math.max(0, (Date.now() - t) / 1e3);
    if (s < 60) return "just now";
    if (s < 3600) return Math.floor(s / 60) + "m ago";
    if (s < 86400) return Math.floor(s / 3600) + "h ago";
    return Math.floor(s / 86400) + "d ago";
  };
  const clock = (t) => {
    try {
      return new Date(t).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" });
    } catch (e) {
      return "";
    }
  };
  const readP = () => {
    try {
      return JSON.parse(N.getPrefs()) || {};
    } catch (e) {
      return {};
    }
  };
  const readR = () => {
    try {
      return JSON.parse(N.securityReport());
    } catch (e) {
      return null;
    }
  };
  const readRooms = () => {
    try {
      return window.NeshApp && NeshApp.rooms ? NeshApp.rooms().map((r) => r.room) : [];
    } catch (e) {
      return [];
    }
  };
  const readGuard = () => {
    try {
      const a = JSON.parse(N.guardLog());
      return Array.isArray(a) ? a : [];
    } catch (e) {
      return [];
    }
  };
  const setPref = (k, v) => {
    try {
      return !!N.setPref(k, v);
    } catch (e) {
      return false;
    }
  };
  const syncUi = () => {
    try {
      window.__neshPrefs && window.__neshPrefs();
    } catch (e) {
    }
  };
  const sys = (k) => {
    try {
      N.openSystem(k);
    } catch (e) {
    }
  };
  const prefOn = (key) => () => {
    if (!setPref(key, true)) return false;
    syncUi();
    return true;
  };
  const TTLS = ["30", "300", "3600", "86400"];
  const ITEMS = [
    { id: "pin", w: 15, ic: "key", t: "Set your own PIN", d: "A PIN only you know, separate from the phone lock", ok: (c) => !!c.P.pin, run: () => {
      N.pinFlow("set");
      return "flow";
    } },
    {
      id: "kit",
      w: 15,
      ic: "download",
      t: "Back up your rooms",
      na: (c) => !c.rooms.length,
      d: (c) => c.kit && c.kitMissing ? plural(c.kitMissing, "room") + (c.kitMissing === 1 ? " is" : " are") + " not in your last backup" : "A locked recovery kit so a lost phone is not the end",
      ok: (c) => !!c.kit && c.kitMissing === 0,
      run: () => {
        const b = document.getElementById("set-kit-make");
        if (!b) return false;
        b.click();
        return "flow";
      }
    },
    {
      id: "kb",
      w: 10,
      ic: "keyboard",
      t: "Scrambled keyboard",
      d: "Keys shuffle so typing cannot be read from video",
      ok: (c) => !!c.P.scrKb,
      run: () => {
        if (!setPref("scrKb", true)) return false;
        try {
          window.NeshKb && NeshKb.refresh();
        } catch (e) {
        }
        syncUi();
        return true;
      }
    },
    { id: "clip", w: 5, ic: "copy", t: "Clear copied links", d: "Wipes the clipboard a minute after you copy", ok: (c) => !!c.P.clipClear, auto: true, run: prefOn("clipClear") },
    {
      id: "blur",
      w: 5,
      ic: "eyeoff",
      t: "Privacy blur",
      d: "Blurs chats so people nearby cannot read them",
      ok: () => LS.get("nesh.blur", "0") === "1",
      auto: true,
      run: () => {
        const b = document.getElementById("set-blur");
        if (b) {
          b.checked = true;
          if (b.onchange) b.onchange();
        } else {
          LS.set("nesh.blur", "1");
          document.documentElement.classList.add("nblur");
        }
        return true;
      }
    },
    {
      id: "duress",
      w: 6,
      ic: "flame",
      t: "Emergency PIN",
      ok: (c) => !!c.P.duress,
      d: (c) => c.P.pin ? "A second PIN that wipes Nesh if you are forced to unlock it" : "A second PIN that wipes Nesh if you are forced. Needs your own PIN first",
      run: (c) => {
        N.pinFlow(c.P.pin ? "dset" : "set");
        return "flow";
      }
    },
    {
      id: "lock",
      w: 6,
      ic: "lock",
      t: "Lock Nesh",
      d: "Ask for fingerprint, face or PIN every time you open it",
      ok: (c) => !!c.P.appLock,
      run: () => {
        if (!setPref("appLock", true)) {
          toast("Set a screen lock in Android Settings first");
          sys("lock");
          return "flow";
        }
        syncUi();
        return true;
      }
    },
    { id: "fast", w: 4, ic: "timer", t: "Lock the moment you leave", d: "No grace period when you switch apps", ok: (c) => !!c.P.lockFast, auto: true, run: prefOn("lockFast") },
    { id: "shot", w: 5, ic: "eyeoff", t: "Hide in screenshots", d: "Blocks screenshots and blanks the app switcher", ok: (c) => !!c.P.secure, auto: true, run: prefOn("secure") },
    { id: "a11yblock", w: 4, ic: "shield", t: "Block screen-reading apps", d: "Other apps cannot read your chats through accessibility", ok: (c) => !!c.P.hideA11y, auto: true, run: prefOn("hideA11y") },
    {
      id: "vanish",
      w: 4,
      ic: "timer",
      t: "Messages vanish by default",
      d: "New chats start with a one day timer so nothing piles up",
      ok: () => TTLS.includes(LS.get("nesh.ttl", "86400")),
      auto: true,
      run: () => {
        LS.set("nesh.ttl", "86400");
        return true;
      }
    },
    {
      id: "screenLock",
      w: 5,
      ic: "lock",
      t: "Phone screen lock",
      dev: true,
      na: (c) => !c.R,
      ok: (c) => !!c.R.screenLock,
      d: "This phone has no screen lock, so anyone holding it can open Nesh",
      run: () => {
        sys("lock");
        return "flow";
      }
    },
    {
      id: "noRoot",
      w: 5,
      ic: "info",
      t: "Phone is not rooted",
      dev: true,
      na: (c) => !c.R,
      ok: (c) => !c.R.root,
      fix: false,
      d: "This phone looks rooted, so other apps could read Nesh data. Nesh cannot fix this"
    },
    {
      id: "noA11y",
      w: 5,
      ic: "eyeoff",
      t: "No apps watching your screen",
      dev: true,
      na: (c) => !c.R,
      ok: (c) => !(c.R.a11y && c.R.a11y.length),
      d: (c) => "Screen access: " + (c.R.a11y || []).slice(0, 3).join(", ") + ". Remove any you do not trust",
      run: () => {
        sys("a11y");
        return "flow";
      }
    },
    {
      id: "adb",
      w: 3,
      ic: "zap",
      t: "USB debugging is off",
      dev: true,
      na: (c) => !c.R,
      ok: (c) => !c.R.adb,
      d: "A plugged-in computer could copy data while debugging is on",
      run: () => {
        sys("dev");
        return "flow";
      }
    },
    {
      id: "patch",
      w: 3,
      ic: "download",
      t: "Android security update",
      dev: true,
      na: (c) => !c.R || c.R.patchDays < 0,
      ok: (c) => c.R.patchDays <= 180,
      d: (c) => "Your last security update is " + plural(c.R.patchDays, "day") + " old. Check for a newer one",
      run: () => {
        sys("about");
        return "flow";
      }
    }
  ];
  const LV = [[0, "Exposed"], [20, "Basic"], [40, "Guarded"], [60, "Strong"], [80, "Fortified"], [95, "Fortress"]];
  const lvOf = (s) => {
    let i = 0;
    for (let j = 0; j < LV.length; j++) if (s >= LV[j][0]) i = j;
    return i;
  };
  const ALERTS = {
    screenLock: "Your phone screen lock was turned off",
    noRoot: "This phone now looks rooted",
    adb: "USB debugging was turned on"
  };
  const compute = () => {
    const P = readP(), R = readR(), rooms = readRooms(), kit = LS.json("nesh.kit", null);
    const kitRooms = kit && Array.isArray(kit.r) ? kit.r : [];
    const c = { P, R, rooms, kit, kitMissing: rooms.filter((x) => !kitRooms.includes(x)).length };
    let poss = 0, earn = 0;
    const list = [];
    for (const it of ITEMS) {
      if (it.na && it.na(c)) continue;
      const ok = !!it.ok(c);
      poss += it.w;
      if (ok) earn += it.w;
      list.push({ it, ok });
    }
    const score = poss ? Math.round(earn * 100 / poss) : 0;
    for (const x of list) {
      x.pts = Math.max(1, Math.round(x.it.w * 100 / poss));
      x.desc = typeof x.it.d === "function" ? x.it.d(c) : x.it.d;
      x.fixable = x.it.fix !== false && !!x.it.run;
    }
    return { c, list, score, valid: Object.keys(P).length > 0 };
  };
  const arr = (k) => {
    const a = LS.json(k, []);
    return Array.isArray(a) ? a : [];
  };
  const evPush = (k, m) => {
    const a = arr("nesh.sh.ev");
    a.push({ t: Date.now(), k, m });
    LS.put("nesh.sh.ev", a.slice(-30));
  };
  const bump = (k, n) => {
    const s = LS.json("nesh.sh.st", {});
    s[k] = (+s[k] || 0) + (n || 1);
    LS.put("nesh.sh.st", s);
    later();
  };
  const track = (score) => {
    const d = today();
    const hist = arr("nesh.sh.h").filter((q) => Array.isArray(q) && q.length === 2);
    const last = hist[hist.length - 1];
    if (last && last[0] === d) last[1] = score;
    else hist.push([d, score]);
    LS.put("nesh.sh.h", hist.slice(-30));
    const s = LS.json("nesh.sh.s", { d: 0, n: 0, b: 0 });
    if (s.d !== d) {
      s.n = s.d === d - 1 ? s.n + 1 : 1;
      s.d = d;
      s.b = Math.max(s.b || 0, s.n);
      LS.put("nesh.sh.s", s);
    }
    return { hist: hist.slice(-14), streak: s };
  };
  const watch = (res) => {
    const prev = LS.json("nesh.sh.ok", null), now = res.list.filter((x) => x.ok).map((x) => x.it.id);
    LS.put("nesh.sh.ok", now);
    const names = res.c.R && Array.isArray(res.c.R.a11y) ? res.c.R.a11y : null;
    const seen = LS.json("nesh.sh.a11y", null);
    if (names) LS.put("nesh.sh.a11y", names);
    if (!prev) return;
    const byId = {};
    for (const x of res.list) byId[x.it.id] = x;
    let alert = null;
    for (const id of prev) {
      const x = byId[id];
      if (!x || x.ok) continue;
      if (x.it.dev && ALERTS[id]) {
        alert = ALERTS[id];
        evPush("alert", alert);
      } else if (id !== "noA11y") {
        evPush("drop", id === "kit" ? "A new room is not in your backup yet" : id === "pin" ? "Your app PIN was removed" : x.it.t + " was turned off");
      }
    }
    if (names && Array.isArray(seen)) {
      const fresh = names.filter((n) => !seen.includes(n));
      if (fresh.length) {
        alert = "A new app can read your screen: " + fresh.slice(0, 2).join(", ");
        evPush("alert", alert);
      }
    }
    if (alert) LS.put("nesh.sh.alert", { t: Date.now(), m: alert });
  };
  const C = 2 * Math.PI * 34;
  let disp = 0, ringReady = false, timer = 0, open = LS.get("nesh.sh.open", "1") !== "0", lastLv = -1;
  const el = {};
  const build = () => {
    const track2 = sv("circle", { class: "sh-track", cx: 40, cy: 40, r: 34, fill: "none", "stroke-width": 8 });
    el.arc = sv("circle", { class: "sh-arc", cx: 40, cy: 40, r: 34, fill: "none", "stroke-width": 8, "stroke-linecap": "round", "stroke-dasharray": C.toFixed(2) });
    const ring = sv("svg", { viewBox: "0 0 80 80", "aria-hidden": "true" });
    ring.append(track2, el.arc);
    el.num = h("b", { class: "sh-num", text: "0" });
    el.lv = h("b", { class: "sh-lv" });
    el.next = h("span", { class: "sh-next" });
    const up = sv("svg", { class: "ic", "aria-hidden": "true" });
    up.append(sv("path", { d: "M12 19V5M5 12l7-7 7 7" }));
    el.chev = h("span", { class: "sh-chev" }, up);
    el.head = h(
      "button",
      { type: "button", class: "sh-head", "aria-expanded": String(open), "aria-controls": "sh-body", onclick: toggle },
      h("span", { class: "sh-ring", role: "img" }, ring, el.num),
      h("span", { class: "sh-ht" }, h("small", { text: "Your shield" }), el.lv, el.next),
      el.chev
    );
    el.alert = h("div", { class: "sh-alert", hidden: true });
    el.boost = h("button", { type: "button", class: "sh-boost", hidden: true, onclick: boost });
    el.list = h("div", { class: "sh-list" });
    el.done = h("details", { class: "sh-done" });
    el.pulse = h("div", { class: "sh-sec" });
    el.stats = h("div", { class: "sh-sec" });
    el.guard = h("div", { class: "sh-sec" });
    el.inner = h("div", { class: "sh-in" }, el.alert, el.boost, el.list, el.done, el.pulse, el.stats, el.guard);
    el.body = h("div", { class: "sh-body", id: "sh-body" }, el.inner);
    host.replaceChildren(h("div", { class: "sh-card" }, el.head, el.body));
    setOpen(open, true);
  };
  const setOpen = (v, quiet) => {
    open = v;
    host.dataset.open = v ? "1" : "0";
    el.head.setAttribute("aria-expanded", String(v));
    el.body.inert = !v;
    if (!quiet) LS.set("nesh.sh.open", v ? "1" : "0");
  };
  const toggle = () => {
    buzz("tick");
    setOpen(!open);
  };
  const countTo = (to) => {
    const from = disp;
    if (from === to || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      disp = to;
      el.num.textContent = to;
      return;
    }
    const t0 = performance.now(), dur = 700;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      disp = Math.round(from + (to - from) * e);
      el.num.textContent = disp;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const row = (x, cls) => {
    const fixable = x.fixable;
    const tag = fixable ? "button" : "div";
    return h(
      tag,
      { class: "sh-row " + cls, type: fixable ? "button" : null, onclick: fixable ? () => act(x.it.id) : null },
      h("span", { class: "sh-ri" }, ico(x.it.ic)),
      h("span", { class: "sh-rt" }, h("b", { text: x.it.t }), h("small", { text: x.desc })),
      fixable ? h("span", { class: "sh-pts", text: "+" + x.pts }) : h("span", { class: "sh-pts mute", text: "+" + x.pts })
    );
  };
  const render = (res) => {
    const lv = lvOf(res.score);
    host.dataset.lv = lv;
    el.lv.textContent = LV[lv][1];
    el.head.querySelector(".sh-ring").setAttribute("aria-label", "Shield score " + res.score + " of 100, " + LV[lv][1]);
    countTo(res.score);
    el.arc.style.strokeDashoffset = String(C * (1 - res.score / 100));
    if (lastLv >= 0 && lv > lastLv) {
      el.head.classList.remove("up");
      void el.head.offsetWidth;
      el.head.classList.add("up");
      toast("Shield level up: " + LV[lv][1]);
      buzz("confirm");
    }
    if (lastLv >= 0 && lv > lastLv) evPush("up", "Shield reached " + LV[lv][1]);
    lastLv = lv;
    const todo = res.list.filter((x) => !x.ok).sort((a, b) => b.pts - a.pts);
    const fix = todo.filter((x) => x.fixable), stuck = todo.filter((x) => !x.fixable), done = res.list.filter((x) => x.ok);
    el.next.textContent = fix.length ? "Next: " + fix[0].it.t + " (+" + fix[0].pts + ")" : stuck.length ? "Nothing left that Nesh can fix" : "Everything is on. Nothing left to fix";
    const al = LS.json("nesh.sh.alert", null);
    el.alert.hidden = !al;
    if (al) {
      el.alert.replaceChildren(
        h("span", { class: "sh-ai" }, ico("bell")),
        h("span", { class: "sh-at" }, h("b", { text: "Shield alert" }), h("small", { text: al.m + " · " + ago(al.t) })),
        h("button", { type: "button", class: "sh-ax", "aria-label": "Dismiss alert", onclick: () => {
          LS.del("nesh.sh.alert");
          later();
        } }, ico("x"))
      );
    }
    const auto = fix.filter((x) => x.it.auto);
    const gain = auto.reduce((a, x) => a + x.pts, 0);
    el.boost.hidden = auto.length < 2;
    if (auto.length >= 2) {
      el.boost.replaceChildren(
        h("span", { class: "sh-bi" }, ico("zap")),
        h("span", { class: "sh-bt" }, h("b", { text: "Strengthen in one tap" }), h("small", { text: "Turns on " + auto.length + " safe protections" })),
        h("span", { class: "sh-pts inv", text: "+" + gain })
      );
    }
    el.list.replaceChildren(...fix.map((x) => row(x, "")), ...stuck.map((x) => row(x, "stuck")));
    el.list.hidden = !todo.length;
    if (!todo.length) {
      el.list.hidden = false;
      el.list.replaceChildren(h("div", { class: "sh-win" }, ico("check"), h("span", { text: "Every protection is on. Shield is at full strength." })));
    }
    const wasOpen = el.done.open;
    el.done.replaceChildren(
      h("summary", {}, h("span", { text: "Protecting you now" }), h("span", { class: "sh-n", text: done.length }), ico("down", "sh-dn")),
      ...done.map((x) => h("div", { class: "sh-ok" }, ico("check"), h("span", { text: x.it.t })))
    );
    el.done.open = wasOpen;
    el.done.hidden = !done.length;
    const tr = track(res.score);
    const pts = tr.hist;
    const first = pts.length > 1 ? pts[0][1] : res.score, diff = res.score - first;
    el.pulse.replaceChildren(
      h(
        "div",
        { class: "sh-pulse" },
        h("div", { class: "sh-streak" }, ico("flame"), h("span", {}, h("b", { text: plural(tr.streak.n, "day") }), h("small", { text: tr.streak.b > tr.streak.n ? "streak · best " + tr.streak.b : "check-in streak" }))),
        spark(pts)
      ),
      h("p", { class: "sh-trend", text: pts.length < 2 ? "Open Nesh each day to build your streak and see your trend." : diff > 0 ? "Up " + diff + " over the last " + plural(pts.length, "day") + "." : diff < 0 ? "Down " + -diff + " over the last " + plural(pts.length, "day") + "." : "Holding steady over the last " + plural(pts.length, "day") + "." })
    );
    const st = LS.json("nesh.sh.st", {}), g = guardRows(readGuard());
    const tiles = [["Links flagged", st.l | 0], ["Trackers cut", st.t | 0], ["Files cleaned", st.f | 0], ["Bad PINs, 7d", g.week]];
    el.stats.replaceChildren(
      h("h4", { text: "Shield activity" }),
      h("div", { class: "sh-tiles" }, tiles.map((x) => h("div", { class: "sh-tile" + (x[1] ? " on" : "") }, h("b", { text: x[1] }), h("small", { text: x[0] })))),
      h("p", { class: "sh-fine", text: "Counted on this phone only. Risky links, tracking tags removed from links, photos and files stripped of hidden data, and wrong PIN tries." })
    );
    const ev = arr("nesh.sh.ev").filter((e) => e && typeof e.t === "number" && typeof e.m === "string");
    const all = g.rows.concat(ev).sort((a, b) => b.t - a.t).slice(0, 6);
    const IC = { pin: "lock", alert: "bell", drop: "info", up: "zap", kit: "download" };
    el.guard.replaceChildren(
      h("h4", {}, h("span", { text: "Guard log" }), all.length ? h("button", { type: "button", class: "sh-clr", text: "Clear", onclick: clearLog }) : null),
      all.length ? h("ul", { class: "sh-log" }, all.map((e) => h("li", { class: "k-" + e.k, title: clock(e.t) }, h("span", { class: "sh-li" }, ico(IC[e.k] || "info")), h("span", { class: "sh-lt", text: e.m }), h("time", { text: ago(e.t) })))) : h("p", { class: "sh-fine", text: "Quiet so far. If someone guesses your PIN, or a new app gains access to your screen, it shows here." })
    );
    const sc = document.getElementById("set-scan-s");
    if (sc) sc.textContent = "Shield " + res.score + " · " + LV[lv][1] + (fix.length ? ". Tap to see what to improve" : ". Everything is on");
    const sb = document.querySelector("#set-scan .ah-go");
    if (sb) sb.textContent = "Open";
    host.hidden = false;
  };
  const guardRows = (raw) => {
    const src = raw.filter((e) => e && e.k === "pin" && typeof e.t === "number").sort((a, b) => a.t - b.t);
    const rows = [];
    for (const e of src) {
      const l = rows[rows.length - 1];
      if (l && e.t - l.last < 6e5) {
        l.n++;
        l.last = e.t;
        l.t = e.t;
      } else rows.push({ t: e.t, last: e.t, n: 1, k: "pin" });
    }
    for (const r of rows) r.m = r.n > 1 ? "Wrong PIN entered " + r.n + " times" : "Wrong PIN entered";
    return { rows, week: src.filter((e) => Date.now() - e.t < 7 * DAY).length };
  };
  const spark = (pts) => {
    const W = 120, H = 38, p = 4;
    const s = sv("svg", { viewBox: "0 0 " + W + " " + H, class: "sh-spark", role: "img", "aria-label": "Shield score over the last two weeks" });
    if (pts.length < 2) {
      s.append(sv("line", { x1: p, y1: H / 2, x2: W - p, y2: H / 2, class: "sh-sl", "stroke-dasharray": "2 5", "stroke-linecap": "round" }));
      return s;
    }
    const xs = (i) => p + (W - 2 * p) * i / (pts.length - 1), ys = (v) => H - p - (H - 2 * p) * v / 100;
    const d = pts.map((q, i) => (i ? "L" : "M") + xs(i).toFixed(1) + " " + ys(q[1]).toFixed(1)).join("");
    s.append(
      sv("path", { d: d + "L" + xs(pts.length - 1).toFixed(1) + " " + (H - p) + "L" + xs(0).toFixed(1) + " " + (H - p) + "Z", class: "sh-sa" }),
      sv("path", { d, class: "sh-sl", fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" }),
      sv("circle", { cx: xs(pts.length - 1).toFixed(1), cy: ys(pts[pts.length - 1][1]).toFixed(1), r: 3, class: "sh-sd" })
    );
    return s;
  };
  let cache = null;
  const act = (id) => {
    const x = cache && cache.list.find((q) => q.it.id === id);
    if (!x || x.ok || !x.it.run) return;
    let r = false;
    try {
      r = x.it.run(cache.c);
    } catch (e) {
      r = false;
    }
    if (r === true) {
      buzz("confirm");
      toast(x.it.t + " is on. Shield +" + x.pts);
    } else if (r === false) {
      buzz("reject");
      toast("That is not available on this phone");
    }
    refresh();
  };
  const boost = () => {
    if (!cache) return;
    let n = 0;
    for (const x of cache.list) {
      if (x.ok || !x.it.auto) continue;
      try {
        if (x.it.run(cache.c) === true) n++;
      } catch (e) {
      }
    }
    syncUi();
    buzz("confirm");
    toast(n ? "Turned on " + plural(n, "protection") : "Nothing could be turned on");
    evPush("up", "Strengthened in one tap: " + plural(n, "protection") + " turned on");
    refresh();
  };
  const clearLog = () => {
    try {
      N.guardClear();
    } catch (e) {
    }
    LS.del("nesh.sh.ev");
    LS.del("nesh.sh.alert");
    refresh();
  };
  const refresh = () => {
    clearTimeout(timer);
    timer = 0;
    const res = compute();
    cache = res;
    if (!res.valid) {
      host.hidden = true;
      return;
    }
    if (!el.head) build();
    watch(res);
    render(res);
  };
  function later() {
    if (timer) return;
    timer = setTimeout(() => {
      timer = 0;
      refresh();
    }, 160);
  }
  build();
  refresh();
  window.NeshShield = {
    refresh: later,
    bump,
    kitMade: (rooms) => {
      LS.put("nesh.kit", { t: Date.now(), r: rooms });
      evPush("kit", "Recovery kit created for " + plural(rooms.length, "room"));
      later();
    },
    focus: () => {
      const b = document.querySelector('.dock [data-go="chats"]');
      if (b) b.click();
      setOpen(true);
      refresh();
      setTimeout(() => {
        try {
          host.scrollIntoView({ behavior: "smooth", block: "start" });
        } catch (e) {
        }
      }, 60);
    },
    score: () => cache ? cache.score : 0
  };
  const rl = document.getElementById("my-rooms-list");
  if (rl) new MutationObserver(later).observe(rl, { childList: true });
  new MutationObserver(later).observe(document.body, { attributes: true, attributeFilter: ["data-view"] });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) later();
  });
})();
