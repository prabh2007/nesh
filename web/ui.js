(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const ls = { get(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  }, set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch {
    }
  } };
  const toast = (m) => {
    const t = $("#toast");
    if (!t) return;
    t.textContent = m;
    t.classList.add("show");
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.remove("show"), 2200);
  };
  const go = (id) => {
    const el = document.getElementById(id), hm = $("#home");
    if (!el || !hm) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const top = id === "tile-start" ? 0 : Math.max(0, el.getBoundingClientRect().top - hm.getBoundingClientRect().top + hm.scrollTop - 14);
    hm.scrollTo({ top, behavior: calm ? "auto" : "smooth" });
    setTimeout(() => {
      if (Math.abs(hm.scrollTop - top) > 24 && hm.scrollTop < top - 24) hm.scrollTop = top;
    }, 750);
    el.classList.remove("pulse");
    void el.offsetWidth;
    el.classList.add("pulse");
  };
  $("#btn-continue").onclick = () => {
    go("tile-create");
    if (!matchMedia("(pointer: coarse)").matches) setTimeout(() => {
      const n = $("#name-input");
      n && n.focus({ preventScroll: true });
    }, 700);
  };
  $$(".dock [data-go]").forEach((b) => b.onclick = () => go(b.dataset.go));
  const home = $("#home"), dock = $(".dock");
  const sections = ["tile-start", "tile-create", "tile-join", "tile-near"];
  const mark = () => {
    const mid = home.scrollTop + home.clientHeight * 0.4;
    let on = sections[0];
    sections.forEach((id) => {
      const el = document.getElementById(id);
      if (el && el.offsetTop - 80 <= mid) on = id;
    });
    $$(".dock [data-go]").forEach((b) => b.classList.toggle("on", b.dataset.go === on));
  };
  home.addEventListener("scroll", mark, { passive: true });
  mark();
  document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest && e.target.closest(".btn.cta");
    if (!b || b.disabled || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2;
    const s = document.createElement("span");
    s.className = "rip";
    s.style.width = s.style.height = d + "px";
    s.style.left = e.clientX - r.left - d / 2 + "px";
    s.style.top = e.clientY - r.top - d / 2 + "px";
    b.append(s);
    setTimeout(() => s.remove(), 700);
  }, { passive: true });
  const THEMES = [["default", "Classic"], ["love", "Love"], ["partner", "Partner"], ["bloom", "Bloom"], ["beach", "Beach"], ["hacker", "Hacker"], ["midnight", "Midnight"], ["sunset", "Sunset"], ["aurora", "Aurora"]];
  const NAME = Object.fromEntries(THEMES);
  const wrap = $(".msgs-wrap"), codeEl = $("#room-code"), picker = $("#bg-picker"), curPill = $("#bg-cur");
  let cur = "default", sel = "default", room = "", curV = 0;
  const key = (c) => "nesh.bg." + c;
  const prev = document.createElement("div");
  prev.className = "bgp-prev";
  prev.dataset.bg = "default";
  prev.innerHTML = '<div class="pv-bar"></div><div class="pv-b them">Hey, are you there?</div><div class="pv-b me">Always. 🔒</div><div class="pv-e">😍</div><span class="pv-name"></span>';
  const grid = document.createElement("div");
  grid.className = "bgp-grid";
  grid.setAttribute("role", "radiogroup");
  grid.setAttribute("aria-label", "Chat background");
  THEMES.forEach(([id, name]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "bgp-thumb";
    b.dataset.bg = id;
    b.setAttribute("role", "radio");
    b.setAttribute("aria-label", name);
    const sp = document.createElement("span");
    sp.textContent = name;
    b.append(sp);
    const ck = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    ck.setAttribute("class", "ic ck");
    ck.innerHTML = '<use href="#i-check"/>';
    b.append(ck);
    b.onclick = () => choose(id);
    grid.append(b);
  });
  const row = document.createElement("div");
  row.className = "bgp-actions";
  const apply = document.createElement("button");
  apply.type = "button";
  apply.className = "btn primary sm";
  apply.textContent = "Apply";
  const reset = document.createElement("button");
  reset.type = "button";
  reset.className = "btn sm quiet";
  reset.textContent = "Reset";
  row.append(reset, apply);
  const note = document.createElement("p");
  note.className = "hint";
  note.textContent = "Applies instantly for everyone in this chat. No request needed.";
  picker.append(prev, grid, row, note);
  function paint() {
    prev.dataset.bg = sel;
    $(".pv-name", prev).textContent = NAME[sel];
    $$(".bgp-thumb", grid).forEach((b) => {
      const on = b.dataset.bg === sel;
      b.setAttribute("aria-checked", on);
      b.classList.toggle("on", on);
      b.classList.toggle("cur", b.dataset.bg === cur);
    });
    apply.disabled = sel === cur;
    reset.disabled = cur === "default" && sel === "default";
    curPill.textContent = NAME[cur];
  }
  function choose(id) {
    sel = id;
    paint();
  }
  const parse = (raw) => {
    const [id, v] = String(raw || "").split("|");
    return NAME[id] ? { id, v: Number(v) || 0 } : { id: "default", v: 0 };
  };
  function set(id, save, v) {
    if (!NAME[id]) id = "default";
    cur = sel = id;
    curV = v || 0;
    wrap.classList.add("swap");
    wrap.dataset.bg = id;
    wrap.classList.toggle("has-bg", id !== "default");
    setTimeout(() => wrap.classList.remove("swap"), 380);
    if (save && room) ls.set(key(room), id + "|" + curV);
    paint();
  }
  const push = (id) => {
    const v = Date.now();
    set(id, true, v);
    window.NeshApp && window.NeshApp.sendBg(id, v);
  };
  const closeInfo = () => {
    const s = $("#side");
    if (s && s.classList.contains("open")) {
      const b = $("#side-close");
      b && b.click();
    }
  };
  apply.onclick = () => {
    push(sel);
    closeInfo();
    toast("Background: " + NAME[cur] + " (shared with the room)");
  };
  reset.onclick = () => {
    push("default");
    closeInfo();
    toast("Background reset");
  };
  const warm = /* @__PURE__ */ new Set();
  const preload = () => ["partner", "bloom", "beach", "hacker"].forEach((n) => {
    if (warm.has(n)) return;
    warm.add(n);
    const i = new Image();
    i.decoding = "async";
    i.src = "img/bg-" + (n === "partner" ? "couple" : n) + ".webp";
    i.decode && i.decode().catch(() => {
    });
  });
  (window.requestIdleCallback || ((f) => setTimeout(f, 600)))(preload);
  window.NeshUI = {
    bg: () => ({ id: cur, v: curV }),
    name: (id) => NAME[id] || "Classic",
    remote(id, v) {
      if (!NAME[id] || v <= curV) return false;
      set(id, true, v);
      return true;
    }
  };
  const readRoom = () => {
    const t = (codeEl.textContent || "").trim().toUpperCase();
    return /^[A-Z0-9]{6}$/.test(t) ? t : "";
  };
  new MutationObserver(() => {
    const r = readRoom();
    if (!r || r === room) return;
    room = r;
    const st = parse(ls.get(key(r)));
    wrap.classList.remove("swap");
    wrap.dataset.bg = st.id;
    wrap.classList.toggle("has-bg", st.id !== "default");
    cur = sel = st.id;
    curV = st.v;
    paint();
    preload();
  }).observe(codeEl, { childList: true, characterData: true, subtree: true });
  wrap.dataset.bg = "default";
  paint();
  $("#btn-bg").onclick = () => {
    const side = $("#side"), mob = getComputedStyle($("#btn-side")).display !== "none";
    if (mob) $("#btn-side").click();
    setTimeout(() => {
      $("#bg-block").scrollIntoView({ behavior: "smooth", block: "start" });
      $("#bg-block").classList.remove("pulse");
      void $("#bg-block").offsetWidth;
      $("#bg-block").classList.add("pulse");
    }, mob ? 320 : 0);
  };
})();
