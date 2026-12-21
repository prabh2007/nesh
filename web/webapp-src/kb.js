(() => {
  "use strict";
  const N = window.NeshNative;
  if (!N) return;
  const root = document.documentElement;
  const on = () => {
    try {
      return !!JSON.parse(N.getPrefs()).scrKb;
    } catch (e) {
      return false;
    }
  };
  const mode = () => {
    try {
      return localStorage.getItem("nesh.kbm") === "key" ? "key" : "open";
    } catch (e) {
      return "open";
    }
  };
  const setMode = (m) => {
    try {
      localStorage.setItem("nesh.kbm", m);
    } catch (e) {
    }
  };
  const rnd = (n) => {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return a[0] % n;
  };
  const shuffle = (a) => {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = rnd(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const TEXTY = /* @__PURE__ */ new Set(["text", "search", "url", "email", "tel", "password", "number", ""]);
  const eligible = (el2) => !!el2 && (el2.tagName === "TEXTAREA" || el2.tagName === "INPUT" && TEXTY.has((el2.getAttribute("type") || "").toLowerCase()));
  let kb = null, cur = null, page = "abc", shift = false, system = /* @__PURE__ */ new WeakSet(), layout = null;
  const LETTERS = "abcdefghijklmnopqrstuvwxyz".split("");
  const SYMS = [".", ",", "?", "!", "@", "#", "-", "_", "/", ":", ";", "(", ")", "+", "=", "*", "&", "%", "$", "'", '"', "€", "£", "<", ">"];
  function newLayout() {
    layout = { abc: shuffle(LETTERS), num: shuffle("0123456789".split("")).concat(shuffle(SYMS)) };
  }
  function rows() {
    if (!layout) newLayout();
    if (page === "abc") {
      const a = layout.abc, c = shift ? (s) => s.toUpperCase() : (s) => s;
      return [a.slice(0, 9).map(c), a.slice(9, 18).map(c), a.slice(18).map(c)];
    }
    const n = layout.num;
    return [n.slice(0, 10), n.slice(10, 20), n.slice(20, 30)];
  }
  function el(tag, cls, txt) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function build() {
    kb = el("div", "nkb");
    kb.id = "nkb";
    kb.hidden = true;
    kb.setAttribute("role", "group");
    kb.setAttribute("aria-label", "Scrambled keyboard");
    kb.addEventListener("pointerdown", (e) => {
      e.preventDefault();
    }, { passive: false });
    kb.addEventListener("contextmenu", (e) => e.preventDefault());
    document.body.append(kb);
    paint();
  }
  function key(label, cls, fn, aria) {
    const b = el("button", "nk " + (cls || ""), label);
    b.type = "button";
    if (aria) b.setAttribute("aria-label", aria);
    let rep = null;
    const fire2 = () => {
      fn();
    };
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      fire2();
      if (cls && cls.includes("rep")) {
        clearTimeout(rep);
        rep = setTimeout(function loop() {
          fire2();
          rep = setTimeout(loop, 55);
        }, 380);
      }
    });
    for (const ev of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(ev, () => {
      clearTimeout(rep);
    });
    return b;
  }
  function paint() {
    if (!kb) return;
    const r = rows(), box = document.createDocumentFragment();
    for (const row of r) {
      const d = el("div", "nk-row");
      for (const k of row) d.append(key(k, "", () => type(k)));
      box.append(d);
    }
    const bot = el("div", "nk-row");
    bot.append(
      key(page === "abc" ? "⇧" : "", "wide " + (shift ? "on" : "") + (page === "abc" ? "" : " off"), () => {
        if (page === "abc") {
          shift = !shift;
          paint();
        }
      }, "Shift"),
      key(page === "abc" ? "123" : "abc", "wide", () => {
        page = page === "abc" ? "num" : "abc";
        shift = false;
        paint();
      }, "Switch keys"),
      key("⇄", "wide", () => {
        newLayout();
        paint();
      }, "Shuffle keys"),
      key("space", "space", () => type(" "), "Space"),
      key("⌫", "wide rep", back, "Delete"),
      key("↵", "wide go", enter, "Enter")
    );
    box.append(bot);
    const meta = el("div", "nk-meta");
    const m = el("button", "nk-m", mode() === "key" ? "Shuffle: every key" : "Shuffle: every time it opens");
    m.type = "button";
    m.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      setMode(mode() === "key" ? "open" : "key");
      paint();
    });
    const s = el("button", "nk-m", "Use phone keyboard for this box");
    s.type = "button";
    s.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (cur) {
        system.add(cur);
        cur.setAttribute("inputmode", cur.dataset.nkbm || "text");
        hide();
        const f = cur;
        f.blur();
        setTimeout(() => f.focus(), 60);
      }
    });
    const x = el("button", "nk-m", "Hide");
    x.type = "button";
    x.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      const f = cur;
      hide();
      if (f) f.blur();
    });
    meta.append(m, s, x);
    box.append(meta);
    kb.replaceChildren(box);
    size();
  }
  function size() {
    if (!kb || kb.hidden) return;
    root.style.setProperty("--kbh", kb.offsetHeight + "px");
  }
  function fire(type2, data) {
    try {
      cur.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: type2, data }));
    } catch (e) {
      cur.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }
  function type(ch) {
    if (!cur) return;
    const max = cur.maxLength > 0 ? cur.maxLength : 1e9;
    if ((cur.value || "").length - (cur.selectionEnd - cur.selectionStart) >= max) return;
    let c = ch;
    if (shift && page === "abc") {
      shift = false;
    }
    try {
      cur.setRangeText(c, cur.selectionStart, cur.selectionEnd, "end");
    } catch (e) {
      cur.value += c;
    }
    fire("insertText", c);
    if (mode() === "key") newLayout();
    paint();
  }
  function back() {
    if (!cur) return;
    let a = cur.selectionStart, b = cur.selectionEnd;
    if (a === b && a > 0) a = Math.max(0, a - ([...cur.value.slice(0, a)].pop() || " ").length);
    if (a === b) return;
    try {
      cur.setRangeText("", a, b, "end");
    } catch (e) {
      cur.value = cur.value.slice(0, a) + cur.value.slice(b);
    }
    fire("deleteContentBackward", null);
  }
  function enter() {
    if (!cur) return;
    const ev = new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true });
    const handled = !cur.dispatchEvent(ev);
    if (!handled && cur.tagName === "TEXTAREA" && cur.id !== "msg-input") type("\n");
    else if (!handled && cur.tagName === "INPUT") {
      const f = cur.form;
      if (f && f.requestSubmit) f.requestSubmit();
    }
  }
  function show(target) {
    if (!kb) build();
    cur = target;
    page = "abc";
    shift = false;
    if (mode() === "open" || !layout) newLayout();
    kb.hidden = false;
    paint();
    root.classList.add("nkb-on");
    size();
    requestAnimationFrame(() => {
      size();
      try {
        target.scrollIntoView({ block: "nearest" });
      } catch (e) {
      }
    });
  }
  function hide() {
    if (kb) kb.hidden = true;
    cur = null;
    root.classList.remove("nkb-on");
    root.style.removeProperty("--kbh");
  }
  function prep(e) {
    if (!eligible(e)) return;
    if (e.dataset.nkbm === void 0) e.dataset.nkbm = e.getAttribute("inputmode") || "text";
    if (on() && !system.has(e)) e.setAttribute("inputmode", "none");
    else e.setAttribute("inputmode", e.dataset.nkbm);
  }
  function sweep(r) {
    (r || document).querySelectorAll("input,textarea").forEach(prep);
  }
  document.addEventListener("focusin", (e) => {
    const t = e.target;
    if (!eligible(t)) {
      return;
    }
    prep(t);
    if (on() && !system.has(t)) show(t);
  });
  document.addEventListener("focusout", () => {
    setTimeout(() => {
      const a = document.activeElement;
      if (!eligible(a) && !(kb && kb.contains(a))) hide();
    }, 80);
  });
  document.addEventListener("pointerup", (e) => {
    const t = e.target;
    if (on() && eligible(t) && t === document.activeElement && (!kb || kb.hidden) && !system.has(t)) show(t);
  }, true);
  new MutationObserver((m) => {
    if (!on()) return;
    for (const x of m) for (const n of x.addedNodes) if (n.nodeType === 1) {
      if (eligible(n)) prep(n);
      else if (n.querySelectorAll) sweep(n);
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
  addEventListener("resize", size);
  window.__neshBackKb = () => {
    if (kb && !kb.hidden) {
      const f = cur;
      hide();
      if (f) f.blur();
      return true;
    }
    return false;
  };
  window.NeshKb = { refresh() {
    system = /* @__PURE__ */ new WeakSet();
    sweep();
    if (!on()) {
      hide();
    }
  } };
  sweep();
})();
