(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const N = window.NeshNative || null;
  const root = document.documentElement, home = $("#home");
  const PAGES = ["chats", "new", "join", "near", "more"];
  let cur = "chats";
  const toast = (m) => {
    const t = $("#toast");
    if (!t) return;
    t.textContent = m;
    t.classList.add("show");
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.remove("show"), 2600);
  };
  function show(p) {
    if (!PAGES.includes(p)) p = "chats";
    cur = p;
    $$(".ah-page").forEach((el) => el.classList.toggle("on", el.dataset.page === p));
    $$(".dock [data-go]").forEach((b) => {
      const on = b.dataset.go === p;
      b.classList.toggle("on", on);
      on ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current");
    });
    home.scrollTop = 0;
  }
  $$(".dock [data-go]").forEach((b) => b.onclick = () => show(b.dataset.go));
  const click = (id) => {
    const el = document.getElementById(id);
    if (el && !el.disabled) el.click();
  };
  $("#q-group").onclick = () => click("btn-create");
  $("#q-pair").onclick = () => click("btn-create-duo");
  $("#q-scan").onclick = () => click("btn-scan");
  $("#q-code").onclick = () => {
    show("join");
    setTimeout(() => {
      const c = $("#code-input");
      c && c.focus();
    }, 280);
  };
  $("#btn-continue").onclick = () => show("new");
  $("#ah-me").onclick = () => {
    show("new");
    setTimeout(() => {
      const n = $("#name-input");
      if (n) {
        n.focus();
        n.select();
      }
    }, 280);
  };
  const nameIn = $("#name-input"), meName = $("#ah-me-name"), meAv = $("#ah-me-av");
  const hue = (id) => {
    let h = 0;
    for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) % 360;
    return h;
  };
  const paintMe = () => {
    const n = (nameIn.value || "").trim() || "Guest";
    meName.textContent = n;
    meAv.textContent = (n[0] || "·").toUpperCase();
    meAv.style.setProperty("--h", hue(n));
  };
  nameIn.addEventListener("input", paintMe);
  nameIn.addEventListener("change", paintMe);
  paintMe();
  const rooms = $("#my-rooms"), empty = $("#chats-empty");
  const syncEmpty = () => {
    empty.hidden = !rooms.hidden;
  };
  new MutationObserver(syncEmpty).observe(rooms, { attributes: true, attributeFilter: ["hidden"] });
  syncEmpty();
  let lastView = document.body.dataset.view;
  new MutationObserver(() => {
    const v = document.body.dataset.view;
    if (v === lastView) return;
    lastView = v;
    if (v === "home") {
      show("chats");
      paintMe();
    }
    if (N) {
      try {
        N.setInRoom(v === "room");
      } catch (e) {
      }
    }
  }).observe(document.body, { attributes: true, attributeFilter: ["data-view"] });
  window.__neshBack = () => {
    const vis = (el) => el && !el.hidden;
    if (vis($("#scan"))) {
      $("#scan-close").click();
      return true;
    }
    if (window.__neshBackKit && __neshBackKit()) return true;
    if (window.__neshBackLink && __neshBackLink()) return true;
    if (window.__neshBackFind && __neshBackFind()) return true;
    if (window.__neshBackCall && __neshBackCall()) return true;
    if (window.__neshBackKb && __neshBackKb()) return true;
    if (window.NeshVideo && NeshVideo.close()) return true;
    if (vis($("#lightbox"))) {
      $("#lb-close").click();
      return true;
    }
    const mmn = $("#msg-menu");
    if (mmn && !mmn.hidden) {
      dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      return true;
    }
    if (vis($("#modal"))) {
      $("#modal").hidden = true;
      return true;
    }
    const side = $("#side");
    if (side && side.classList.contains("open")) {
      $("#side-close").click();
      return true;
    }
    if (document.body.dataset.view === "room") {
      $("#btn-back").click();
      return true;
    }
    if (cur !== "chats") {
      show("chats");
      return true;
    }
    return false;
  };
  if (!N) return;
  const toHex = (rgb) => "#" + (String(rgb).match(/\d+/g) || [0, 0, 0]).slice(0, 3).map((x) => (+x).toString(16).padStart(2, "0")).join("");
  const syncBars = () => {
    const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    try {
      N.setTheme(dark, toHex(getComputedStyle(document.body).backgroundColor));
    } catch (e) {
    }
  };
  new MutationObserver(syncBars).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  try {
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", syncBars);
  } catch (e) {
  }
  syncBars();
  let P = {};
  const readPrefs = () => {
    try {
      P = JSON.parse(N.getPrefs()) || {};
    } catch (e) {
      P = {};
    }
  };
  readPrefs();
  const BINDS = [];
  const bind = (id, key, fail, after) => {
    const el = $(id);
    if (!el) return;
    BINDS.push([el, key]);
    el.checked = !!P[key];
    el.onchange = async () => {
      let ok = false;
      try {
        ok = N.setPref(key, el.checked);
      } catch (e) {
      }
      if (!ok) {
        el.checked = !el.checked;
        toast((typeof fail === "function" ? fail() : fail) || "Not available on this phone");
        return;
      }
      if (after) after(el.checked);
    };
  };
  const syncBinds = () => {
    for (const [el, key] of BINDS) el.checked = !!P[key];
  };
  bind("#set-lock", "appLock", () => P.pin ? "Remove your PIN first to turn the lock off" : "Set a screen lock in Android Settings first");
  bind("#set-secure", "secure");
  bind("#set-alive", "keepAlive");
  bind("#set-fast", "lockFast");
  bind("#set-bio", "bioUnlock", "Set up a fingerprint or face in Android Settings first");
  bind("#set-pinwipe", "pinWipe");
  bind("#set-shake", "shakeLock", "Turn on Lock Nesh first");
  bind("#set-kb", "scrKb", null, () => {
    if (window.NeshKb) NeshKb.refresh();
  });
  bind("#set-clip", "clipClear");
  bind("#set-save", "autoSave");
  bind("#set-bg", "bgAlerts", null, async (on) => {
    if (!on) return;
    try {
      if (window.Notification && Notification.permission === "default") await Notification.requestPermission();
      if (Notification.permission !== "granted") toast("Allow notifications so alerts can show", 3200);
      else toast("Alerts on. For best results set Battery to Unrestricted", 3600);
    } catch (e) {
    }
    paintNotif();
  });
  const paintNotif = () => {
    const p = window.Notification ? Notification.permission : "denied";
    $("#set-notif-s").textContent = p === "granted" ? "On. Alerts show only “New message”." : p === "denied" ? "Blocked. Allow them in Android settings." : "Off. Tap to allow alerts.";
    $("#set-notif-b").textContent = p === "granted" ? "Settings" : p === "denied" ? "Fix" : "Allow";
  };
  $("#set-notif").onclick = async () => {
    const p = Notification.permission;
    if (p === "default") await Notification.requestPermission();
    else N.openNotifSettings();
    paintNotif();
  };
  $("#set-batt").onclick = () => N.openBatterySettings();
  $("#set-app").onclick = () => N.openAppSettings();
  paintNotif();
  $("#ah-ver").textContent = "Nesh for Android " + String(P.version || "").replace(/^Nesh-/, "");
  const paintSec = () => {
    const on = !!P.pin;
    const hid = (id, h) => {
      const el = $(id);
      const r = el && (el.closest(".ah-row") || el);
      if (r) r.hidden = h;
    };
    hid("#set-pin-rm", !on);
    hid("#set-bio", !on || !P.canBio);
    hid("#set-pinwipe", !on);
    hid("#set-duress", !on);
    hid("#set-duress-rm", !on || !P.duress);
    hid("#set-shake", !P.appLock);
    const db = $("#set-duress-b");
    if (db) db.textContent = P.duress ? "Change" : "Set";
    const b = $("#set-pin-b"), t = $("#set-pin-s");
    if (b) b.textContent = on ? "Change" : "Set";
    if (t) t.textContent = on ? "PIN is on. Only your fingerprint, face or this PIN opens Nesh" : "Your own PIN. The phone’s screen-lock PIN will no longer open Nesh";
  };
  const pinBtn = $("#set-pin");
  if (pinBtn) pinBtn.onclick = () => {
    try {
      N.pinFlow(P.pin ? "change" : "set");
    } catch (e) {
    }
  };
  const dsBtn = $("#set-duress");
  if (dsBtn) dsBtn.onclick = () => {
    try {
      N.pinFlow("dset");
    } catch (e) {
    }
  };
  const dsRm = $("#set-duress-rm");
  if (dsRm) dsRm.onclick = () => {
    try {
      N.pinFlow("drm");
    } catch (e) {
    }
  };
  const pinRm = $("#set-pin-rm");
  if (pinRm) pinRm.onclick = () => {
    try {
      N.pinFlow("remove");
    } catch (e) {
    }
  };
  paintSec();
  window.__neshToast = (m) => toast(m, 3200);
  window.__neshPrefs = () => {
    readPrefs();
    syncBinds();
    paintSec();
    if (window.NeshShield) NeshShield.refresh();
  };
  window.__neshResume = () => {
    readPrefs();
    syncBinds();
    paintSec();
    paintNotif();
    syncBars();
    if (window.NeshShield) NeshShield.refresh();
  };
  try {
    N.setInRoom(document.body.dataset.view === "room");
  } catch (e) {
  }
  let sharing = false;
  const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");
  window.__neshShare = () => {
    if (sharing) return;
    let info = null;
    try {
      info = JSON.parse(N.shareInfo() || "null");
    } catch (e) {
    }
    if (!info) return;
    const rooms2 = window.NeshApp ? NeshApp.rooms() : [];
    if (!rooms2.length) {
      toast("Create or join a room first, then share again", 3600);
      try {
        N.shareDone();
      } catch (e) {
      }
      return;
    }
    sharing = true;
    const nf = (info.f || []).length, parts = [];
    if (nf) parts.push(plural(nf, "file"));
    if (info.t) parts.push("a text");
    const wrap = document.createElement("div");
    wrap.className = "shs";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    const card = document.createElement("div");
    card.className = "shs-c";
    const h = document.createElement("b");
    h.textContent = "Send to which room?";
    const sub = document.createElement("small");
    sub.textContent = "Sharing " + parts.join(" and ") + ". It is encrypted before it leaves this phone.";
    card.append(h, sub);
    const close = () => {
      wrap.remove();
      sharing = false;
    };
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "shs-x";
    cancel.textContent = "Cancel";
    cancel.onclick = () => {
      close();
      try {
        N.shareDone();
      } catch (e) {
      }
    };
    for (const r of rooms2) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "shs-r";
      b.textContent = "Room " + r.room + (r.d ? " · pair" : " · group");
      b.onclick = async () => {
        close();
        toast("Opening room…", 1800);
        const ok = await NeshApp.open(r.room);
        if (!ok) {
          toast("Could not open that room", 3200);
          return;
        }
        try {
          if (info.t) NeshApp.setText(info.t);
          const files = [];
          for (let i = 0; i < nf; i++) {
            const m = info.f[i], bufs = [];
            for (let off = 0; off < m.s; off += 786432) {
              const b64 = N.shareRead(i, off, Math.min(786432, m.s - off));
              if (!b64) throw new Error("read");
              const bin = atob(b64), u8 = new Uint8Array(bin.length);
              for (let k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
              bufs.push(u8);
            }
            files.push(new File(bufs, m.n, { type: m.m }));
          }
          if (files.length) NeshApp.sendFiles(files);
        } catch (e) {
          toast("Could not read the shared file", 3200);
        }
        try {
          N.shareDone();
        } catch (e) {
        }
      };
      card.append(b);
    }
    card.append(cancel);
    wrap.append(card);
    document.body.append(wrap);
  };
  try {
    if (N.shareInfo()) setTimeout(() => window.__neshShare(), 600);
  } catch (e) {
  }
})();
(() => {
  const N = window.NeshNative;
  if (!N) return;
  const $ = (q, r = document) => r.querySelector(q);
  const SIMX = "https://guhya.space/";
  const sheet = $("#call-sheet"), btn = $("#btn-call");
  if (sheet && btn) {
    const open = () => {
      sheet.hidden = false;
      const g = $("#cs-go");
      g && g.focus({ preventScroll: true });
    };
    const close = () => {
      sheet.hidden = true;
    };
    btn.addEventListener("click", open);
    sheet.addEventListener("click", (e) => {
      if (e.target.closest("[data-close]")) close();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !sheet.hidden) close();
    });
    $("#cs-go").addEventListener("click", () => {
      try {
        N.openSite(SIMX);
      } catch (e) {
      }
      close();
    });
    window.__neshBackCall = () => {
      if (sheet.hidden) return false;
      close();
      return true;
    };
  }
  const lite = $("#set-lite");
  if (lite) {
    try {
      lite.checked = localStorage.getItem("nesh.lite") === "1";
    } catch (e) {
    }
    lite.onchange = () => {
      try {
        localStorage.setItem("nesh.lite", lite.checked ? "1" : "0");
      } catch (e) {
      }
    };
  }
  const bl = $("#set-blur");
  {
    let on = false;
    try {
      on = localStorage.getItem("nesh.blur") === "1";
    } catch (e) {
    }
    document.documentElement.classList.toggle("nblur", on);
    if (bl) {
      bl.checked = on;
      bl.onchange = () => {
        try {
          localStorage.setItem("nesh.blur", bl.checked ? "1" : "0");
        } catch (e) {
        }
        document.documentElement.classList.toggle("nblur", bl.checked);
      };
    }
  }
  const mb = $("#set-media"), mbs = $("#set-media-s");
  if (mb && mbs && N.vaultUsage) {
    const fmt = (n) => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + " KB" : (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + " MB";
    const paint = () => {
      let n = 0;
      try {
        n = +N.vaultUsage() || 0;
      } catch (e) {
      }
      mbs.textContent = n ? fmt(n) + " of encrypted media saved on this phone" : "Nothing saved on this phone";
    };
    let armed = 0;
    mb.onclick = () => {
      if (!armed) {
        armed = setTimeout(() => {
          armed = 0;
          paint();
        }, 4e3);
        mbs.textContent = "Tap again to delete all saved media";
        return;
      }
      clearTimeout(armed);
      armed = 0;
      try {
        N.vaultWipe();
      } catch (e) {
      }
      paint();
    };
    paint();
  }
  const scan = $("#set-scan");
  if (scan) scan.onclick = () => {
    if (window.NeshShield) return NeshShield.focus();
    let r = null;
    try {
      r = JSON.parse(N.securityReport());
    } catch (e) {
    }
    const out = $("#set-scan-s");
    if (!out || !r) return;
    const issues = [];
    if (r.root) issues.push("This phone looks rooted. Other apps could read Nesh data");
    if (r.debugger) issues.push("A debugger is attached");
    if (r.a11y && r.a11y.length) issues.push("Apps with screen access: " + r.a11y.slice(0, 4).join(", "));
    if (!r.screenLock) issues.push("No phone screen lock is set");
    out.textContent = issues.length ? issues.join(". ") + "." : "All clear. No risky apps or settings found.";
  };
})();
(() => {
  const sheet = document.getElementById("lk-sheet");
  if (!sheet) return;
  const $ = (q) => sheet.querySelector(q);
  const SHORT = /^(bit\.ly|t\.co|tinyurl\.com|goo\.gl|is\.gd|cutt\.ly|rb\.gy|ow\.ly|buff\.ly|t\.ly|shorturl\.at|tiny\.cc|rebrand\.ly|s\.id|v\.gd|lnkd\.in|wa\.me\/c)$/i;
  const BRANDS = {
    paypal: ["paypal.com"],
    google: ["google.com", "google.co.in", "googleapis.com", "goo.gl"],
    whatsapp: ["whatsapp.com", "whatsapp.net", "wa.me"],
    instagram: ["instagram.com"],
    facebook: ["facebook.com", "fb.com"],
    amazon: ["amazon.com", "amazon.in", "amazon.co.uk", "amazonaws.com"],
    apple: ["apple.com", "icloud.com"],
    microsoft: ["microsoft.com", "live.com", "office.com"],
    paytm: ["paytm.com"],
    phonepe: ["phonepe.com"],
    netflix: ["netflix.com"],
    telegram: ["telegram.org", "t.me"],
    binance: ["binance.com"],
    coinbase: ["coinbase.com"],
    sbi: ["sbi.co.in", "onlinesbi.sbi"],
    hdfc: ["hdfcbank.com"],
    icici: ["icicibank.com"]
  };
  const TRACK = /^(utm_.+|fbclid|gclid|dclid|msclkid|igshid|mc_cid|mc_eid|_hsenc|_hsmi|yclid|twclid|ttclid|gbraid|wbraid)$/i;
  const SLD = /^(co|com|org|net|gov|ac|edu)$/;
  const reg = (host) => {
    const p = host.split(".");
    if (p.length >= 3 && SLD.test(p[p.length - 2]) && p[p.length - 1].length === 2) return p.slice(-3).join(".");
    return p.slice(-2).join(".");
  };
  const check = (href) => {
    let u;
    try {
      u = new URL(href);
    } catch (e) {
      return null;
    }
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    const host = u.hostname.toLowerCase(), flags = [];
    const add = (lvl, t, d) => flags.push({ lvl, t, d });
    if (u.protocol === "http:") add("warn", "Not encrypted", "This site does not use a secure connection");
    if (u.username || u.password) add("bad", "Hides the real site", "Text before an @ is used to disguise where the link goes");
    if (/(^|\.)xn--/.test(host)) add("bad", "Look-alike characters", "The address uses unusual letters that can imitate a real site");
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":") || /^\[/.test(host)) add("bad", "Goes to a raw IP address", "Real services almost never use these");
    else {
      if (SHORT.test(host)) add("warn", "Shortened link", "The real destination is hidden until you open it");
      const r = reg(host);
      for (const k in BRANDS) if (host.includes(k) && !BRANDS[k].includes(r)) {
        add("bad", "May imitate " + k[0].toUpperCase() + k.slice(1), "The address contains the name but belongs to a different site");
        break;
      }
      if (host.split(".").length > 4) add("warn", "Very long address", "Often used to imitate real sites");
    }
    if (/\.(apk|xapk|apks|exe|msi|scr|bat|cmd|jar|ps1|vbs|dmg|pkg)$/i.test(u.pathname)) add("bad", "Downloads an installable file", "Only open if you fully trust the sender");
    if (u.port && u.port !== "80" && u.port !== "443") add("warn", "Unusual port", "Port " + u.port);
    let cut = 0;
    for (const k of [...u.searchParams.keys()]) if (TRACK.test(k)) {
      u.searchParams.delete(k);
      cut++;
    }
    return { host, flags, url: u.toString(), cut, shown: u.toString().length > 140 ? u.toString().slice(0, 140) + "…" : u.toString() };
  };
  const launch = (url) => {
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer nofollow";
    a.__lkok = true;
    a.style.display = "none";
    document.body.append(a);
    a.click();
    a.remove();
  };
  const close = () => {
    sheet.hidden = true;
  };
  let cur = null;
  const open = (r) => {
    cur = r;
    $("#lk-dom").textContent = r.host;
    const sm = document.createElement("small");
    sm.textContent = r.shown;
    $("#lk-dom").append(sm);
    const ul = $("#lk-list");
    ul.textContent = "";
    for (const f of r.flags) {
      const li = document.createElement("li");
      li.className = "lk-" + f.lvl;
      const ic = document.createElement("span");
      ic.innerHTML = '<svg class="ic"><use href="#i-shield"/></svg>';
      const d = document.createElement("div");
      const b = document.createElement("b"), sg = document.createElement("small");
      b.textContent = f.t;
      sg.textContent = f.d;
      d.append(b, sg);
      li.append(ic, d);
      ul.append(li);
    }
    sheet.hidden = false;
    const g = $("#lk-no");
    g && g.focus({ preventScroll: true });
  };
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest(".bubble a[href]");
    if (!a || a.__lkok) return;
    const r = check(a.href);
    if (!r) return;
    e.preventDefault();
    e.stopPropagation();
    if (window.NeshShield) {
      if (r.flags.length) NeshShield.bump("l");
      if (r.cut) NeshShield.bump("t", r.cut);
    }
    if (r.flags.length) open(r);
    else launch(r.url);
  }, true);
  sheet.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) close();
  });
  $("#lk-open").addEventListener("click", () => {
    const u = cur && cur.url;
    close();
    if (u) launch(u);
  });
  $("#lk-copy").addEventListener("click", () => {
    const u = cur && cur.url;
    try {
      navigator.clipboard.writeText(u);
    } catch (e) {
    }
    close();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !sheet.hidden) close();
  });
  window.__neshBackLink = () => {
    if (sheet.hidden) return false;
    close();
    return true;
  };
  window.__neshLinkCheck = check;
})();
(() => {
  const sheet = document.getElementById("kit-sheet");
  if (!sheet) return;
  const $ = (q) => sheet.querySelector(q);
  const box = $("#kit-box"), pass = $("#kit-pass"), pw = $("#kit-pw"), showb = $("#kit-show"), msg = $("#kit-msg"), go = $("#kit-go"), copy = $("#kit-copy");
  let mode = "", busy = false;
  const say = (t, c) => {
    msg.textContent = t || "";
    msg.className = "kit-msg" + (c ? " " + c : "");
  };
  const label = (t) => {
    go.firstElementChild.textContent = t;
  };
  const close = () => {
    sheet.hidden = true;
    box.value = "";
    pass.value = "";
    pass.type = "password";
    showb.textContent = "Show";
    showb.setAttribute("aria-pressed", "false");
    say("");
    busy = false;
  };
  const open = (m) => {
    mode = m;
    box.value = "";
    pass.value = "";
    say("");
    copy.hidden = true;
    go.hidden = false;
    pw.hidden = false;
    pass.type = "password";
    showb.textContent = "Show";
    showb.setAttribute("aria-pressed", "false");
    box.readOnly = false;
    if (m === "make") {
      $("#kit-t").textContent = "Back up my rooms";
      $("#kit-lead").textContent = "Choose a passphrase. Your rooms are locked into one text that only the passphrase can open. Keep both safe, we cannot recover them for you.";
      box.hidden = true;
      label("Create kit");
    } else {
      $("#kit-t").textContent = "Restore from a kit";
      $("#kit-lead").textContent = "Paste the kit text you saved and type its passphrase. Rooms already on this phone are left as they are.";
      box.hidden = false;
      box.placeholder = "NESHKIT1.…";
      label("Restore rooms");
    }
    sheet.hidden = false;
    (m === "make" ? pass : box).focus({ preventScroll: true });
  };
  const run = async () => {
    if (busy) return;
    const A = window.NeshApp;
    if (!A || !A.kitExport) return say("Not ready yet. Try again in a moment.", "bad");
    busy = true;
    go.disabled = true;
    say("Locking with a strong key. This takes a moment…");
    await new Promise((r) => setTimeout(r, 60));
    try {
      if (mode === "make") {
        const kit = await A.kitExport(pass.value);
        try {
          window.NeshShield && NeshShield.kitMade(A.rooms().map((x) => x.room));
        } catch (e) {
        }
        box.hidden = false;
        box.readOnly = true;
        box.value = kit;
        pw.hidden = true;
        go.hidden = true;
        copy.hidden = false;
        say("Done. Copy this kit and keep it somewhere safe, away from your passphrase.", "ok");
      } else {
        const r = await A.kitImport(box.value, pass.value);
        say(r.added ? r.added + (r.added === 1 ? " room" : " rooms") + " restored." + (r.skipped ? " " + r.skipped + " already here." : "") : "Nothing new to restore. These rooms are already on this phone.", r.added ? "ok" : "");
        if (r.added) {
          pass.value = "";
          box.value = "";
        }
      }
    } catch (e) {
      say(e && e.message ? e.message : "Something went wrong", "bad");
    }
    busy = false;
    go.disabled = false;
  };
  const a = document.getElementById("set-kit-make"), b = document.getElementById("set-kit-load");
  if (a) a.onclick = () => open("make");
  if (b) b.onclick = () => open("load");
  showb.addEventListener("pointerdown", (e) => e.preventDefault());
  showb.addEventListener("click", () => {
    const sh = pass.type === "password";
    pass.type = sh ? "text" : "password";
    showb.textContent = sh ? "Hide" : "Show";
    showb.setAttribute("aria-pressed", String(sh));
  });
  go.addEventListener("click", run);
  pass.addEventListener("keydown", (e) => {
    if (e.key === "Enter") run();
  });
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(box.value);
      say("Copied.", "ok");
    } catch (e) {
      box.select();
      say("Press and hold to copy the text.");
    }
  });
  sheet.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) close();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !sheet.hidden) close();
  });
  window.__neshBackKit = () => {
    if (sheet.hidden) return false;
    close();
    return true;
  };
})();
