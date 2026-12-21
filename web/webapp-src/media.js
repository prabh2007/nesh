(() => {
  "use strict";
  const N = window.NeshNative;
  if (!N || !N.saveBeginMedia) return;
  const $ = (s, r = document) => r.querySelector(s);
  const say = (m) => {
    const el = $("#toast");
    if (!el) return;
    el.textContent = m;
    el.classList.add("show");
    clearTimeout(say.t);
    say.t = setTimeout(() => el.classList.remove("show"), 2600);
  };
  const kind = (m) => /^image\//.test(m) ? "image" : /^video\//.test(m) ? "video" : /^audio\//.test(m) ? "audio" : "file";
  const CH = 786432;
  async function pipe(blob) {
    for (let o = 0; o < blob.size; o += CH) {
      const u8 = new Uint8Array(await blob.slice(o, o + CH).arrayBuffer());
      let s = "";
      for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
      N.saveChunk(btoa(s));
    }
  }
  const getBlob = async (url) => (await fetch(url)).blob();
  async function save(url, name, mime, quiet) {
    try {
      const b = await getBlob(url), m = mime || b.type || "application/octet-stream";
      if (!N.saveBeginMedia(String(name || "file"), m)) throw new Error("open");
      await pipe(b);
      N.saveEnd();
      if (!quiet) say(kind(m) === "file" ? "Saved to Downloads/Nesh" : "Saved to your gallery");
      return true;
    } catch (e) {
      try {
        N.saveAbort();
      } catch (_) {
      }
      if (!quiet) say("Could not save");
      return false;
    }
  }
  async function share(url, name, mime) {
    try {
      const b = await getBlob(url), m = mime || b.type || "application/octet-stream";
      if (!N.shareBegin(String(name || "file"))) throw new Error("open");
      await pipe(b);
      if (!N.shareEnd(m)) throw new Error("end");
    } catch (e) {
      try {
        N.saveAbort();
      } catch (_) {
      }
      say("Could not share this file");
    }
  }
  async function openFile(url, name, mime) {
    try {
      const b = await getBlob(url), m = mime || b.type || "application/octet-stream";
      if (!N.openEnd || !N.shareBegin(String(name || "file"))) throw new Error("open");
      await pipe(b);
      if (!N.openEnd(m)) {
        const ok = await save(url, name, m, true);
        say(ok ? "No app can open this here — saved to Downloads/Nesh" : "Could not open this file");
      }
    } catch (e) {
      try {
        N.saveAbort();
      } catch (_) {
      }
      say("Could not open this file");
    }
  }
  const on = () => {
    try {
      return !!JSON.parse(N.getPrefs()).autoSave;
    } catch (e) {
      return false;
    }
  };
  const done = /* @__PURE__ */ new WeakSet();
  function auto(rec) {
    try {
      if (!rec || rec.me || !rec.url || done.has(rec) || !on()) return;
      const k = kind(rec.mime || "");
      if (k !== "image" && k !== "video") return;
      done.add(rec);
      save(rec.url, rec.name, rec.mime, true).then((ok) => {
        if (ok) say("Saved to your gallery");
      });
    } catch (e) {
    }
  }
  window.NeshSave = { save, share, open: openFile, auto, kind };
  const lb = $("#lightbox"), dl = $("#lb-dl");
  if (lb && dl && !$("#lb-share")) {
    const b = document.createElement("button");
    b.id = "lb-share";
    b.type = "button";
    b.className = "btn";
    b.innerHTML = '<svg class="ic"><use href="#i-share"/></svg><span>Share</span>';
    b.onclick = () => {
      const img = $("img", lb);
      if (img && img.src) share(img.src, dl.getAttribute("download") || "photo.jpg", "");
    };
    dl.after(b);
  }
  const ic = (n) => `<svg class="ic"><use href="#i-${n}"/></svg>`;
  const fmt = (t) => {
    t = Math.max(0, Math.floor(t || 0));
    const m = Math.floor(t / 60), s = t % 60;
    return m + ":" + String(s).padStart(2, "0");
  };
  let vv = null, hideT = 0;
  function build() {
    const el = document.createElement("div");
    el.className = "vv";
    el.hidden = true;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "Video");
    el.innerHTML = '<video class="vv-v" playsinline preload="auto"></video><div class="vv-top"><button type="button" class="vv-b" data-a="close" aria-label="Close">' + ic("x") + '</button><span class="vv-t"></span><button type="button" class="vv-b" data-a="share" aria-label="Share">' + ic("share") + '</button><button type="button" class="vv-b" data-a="save" aria-label="Save to gallery">' + ic("download") + '</button></div><div class="vv-spin" aria-hidden="true"></div><div class="vv-fast" aria-hidden="true">2×</div><div class="vv-skip l" aria-hidden="true">−10s</div><div class="vv-skip r" aria-hidden="true">+10s</div><button type="button" class="vv-big" data-a="play" aria-label="Play">' + ic("play") + '</button><div class="vv-bar"><span class="vv-c">0:00</span><input class="vv-s" type="range" min="0" max="1000" value="0" aria-label="Seek"><span class="vv-d">0:00</span><button type="button" class="vv-sp" data-a="speed" aria-label="Speed">1×</button><button type="button" class="vv-b" data-a="mute" aria-label="Sound">' + ic("volume") + "</button></div>";
    document.body.append(el);
    const v = $(".vv-v", el), seek = $(".vv-s", el), big = $(".vv-big", el);
    const show = () => {
      el.classList.add("ui");
      clearTimeout(hideT);
      if (!v.paused) hideT = setTimeout(() => el.classList.remove("ui"), 2800);
    };
    const paint = () => {
      const d = isFinite(v.duration) ? v.duration : 0;
      $(".vv-c", el).textContent = fmt(v.currentTime);
      $(".vv-d", el).textContent = fmt(d);
      if (!seek.dataset.drag) seek.value = d ? Math.round(v.currentTime / d * 1e3) : 0;
      el.classList.toggle("play", !v.paused);
      big.innerHTML = ic(v.paused ? "play" : "pause");
    };
    ["timeupdate", "durationchange", "play", "pause", "ended", "loadedmetadata"].forEach((e) => v.addEventListener(e, paint));
    v.addEventListener("play", show);
    v.addEventListener("pause", show);
    v.addEventListener("ended", () => {
      v.currentTime = 0;
      show();
    });
    v.addEventListener("error", () => say("Could not play this video"));
    v.addEventListener("waiting", () => el.classList.add("buf"));
    ["playing", "canplay", "pause", "seeked"].forEach((e) => v.addEventListener(e, () => el.classList.remove("buf")));
    v.addEventListener("timeupdate", () => {
      if (vv && vv.rec && v.currentTime > 1) vv.rec.pos = v.currentTime;
    });
    let dy = 0, sy = 0, sx0 = 0, drag = false, held = 0, boosted = false;
    el.addEventListener("pointerdown", (e) => {
      if (e.target.closest("[data-a], .vv-s")) return;
      sy = e.clientY;
      sx0 = e.clientX;
      dy = 0;
      drag = false;
      boosted = false;
      clearTimeout(held);
      held = setTimeout(() => {
        if (!drag && !v.paused) {
          boosted = true;
          v.playbackRate = 2;
          el.classList.add("fast");
        }
      }, 450);
    });
    el.addEventListener("pointermove", (e) => {
      if (e.target.closest(".vv-s")) return;
      const y = e.clientY - sy;
      if (!drag && y > 14 && y > Math.abs(e.clientX - sx0) * 1.5 && !boosted) {
        drag = true;
        clearTimeout(held);
      }
      if (drag) {
        dy = Math.max(0, y);
        v.style.transition = "none";
        v.style.transform = `translateY(${dy}px) scale(${1 - Math.min(dy, 400) / 2400})`;
        el.style.background = `rgba(0,0,0,${1 - Math.min(dy, 300) / 420})`;
      }
    });
    const endDrag = () => {
      clearTimeout(held);
      if (boosted) {
        boosted = false;
        v.playbackRate = Number($('[data-a="speed"]', el).textContent.replace("×", "")) || 1;
        el.classList.remove("fast");
      }
      if (drag) {
        drag = false;
        v.style.transition = "transform .2s ease";
        v.style.transform = "";
        el.style.background = "";
        if (dy > 120) close();
        dy = 0;
        el.dataset.swiped = String(Date.now());
      }
    };
    el.addEventListener("pointerup", endDrag);
    el.addEventListener("pointercancel", endDrag);
    seek.addEventListener("input", () => {
      seek.dataset.drag = "1";
      const d = v.duration;
      if (isFinite(d)) v.currentTime = d * seek.value / 1e3;
      show();
    });
    seek.addEventListener("change", () => {
      delete seek.dataset.drag;
    });
    let last = 0, lastX = 0;
    el.addEventListener("click", (e) => {
      const a = e.target.closest("[data-a]");
      if (a) {
        e.stopPropagation();
        const k = a.dataset.a, r = vv.rec;
        if (k === "close") close();
        else if (k === "play") {
          v.paused ? v.play().catch(() => {
          }) : v.pause();
          show();
        } else if (k === "speed") {
          const n = v.playbackRate === 1 ? 1.5 : v.playbackRate === 1.5 ? 2 : v.playbackRate === 2 ? 0.5 : 1;
          v.playbackRate = n;
          a.textContent = n + "×";
          show();
        } else if (k === "mute") {
          v.muted = !v.muted;
          a.innerHTML = ic(v.muted ? "volume-off" : "volume");
          show();
        } else if (k === "save") save(r.url, r.name, r.mime);
        else if (k === "share") share(r.url, r.name, r.mime);
        return;
      }
      if (e.target === seek || Date.now() - Number(el.dataset.swiped || 0) < 350) return;
      const now = Date.now(), w = el.clientWidth;
      if (now - last < 300 && Math.abs(e.clientX - lastX) < 80) {
        const back = e.clientX < w / 2, s = $(back ? ".vv-skip.l" : ".vv-skip.r", el);
        v.currentTime = Math.max(0, Math.min(v.duration || 1e9, v.currentTime + (back ? -10 : 10)));
        s.classList.remove("hit");
        void s.offsetWidth;
        s.classList.add("hit");
        last = 0;
        return;
      }
      last = now;
      lastX = e.clientX;
      setTimeout(() => {
        if (last === now) {
          el.classList.contains("ui") && !v.paused ? el.classList.remove("ui") : show();
        }
      }, 310);
    });
    return { el, v, show, rec: null };
  }
  function open(rec) {
    if (!rec || !rec.url) return;
    if (!vv) vv = build();
    vv.rec = rec;
    const { el, v } = vv;
    $(".vv-t", el).textContent = rec.name || "Video";
    v.src = rec.url;
    v.playbackRate = 1;
    const at = rec.pos && rec.dur && rec.pos < rec.dur - 2 ? rec.pos : 0;
    if (at) v.addEventListener("loadedmetadata", () => {
      try {
        v.currentTime = at;
      } catch (e) {
      }
    }, { once: true });
    v.muted = false;
    $('[data-a="speed"]', el).textContent = "1×";
    $('[data-a="mute"]', el).innerHTML = ic("volume");
    el.hidden = false;
    vv.show();
    v.play().catch(() => {
    });
  }
  function close() {
    if (!vv || vv.el.hidden) return false;
    vv.v.pause();
    vv.v.removeAttribute("src");
    vv.v.load();
    vv.el.hidden = true;
    clearTimeout(hideT);
    return true;
  }
  window.NeshVideo = { open, close };
})();
