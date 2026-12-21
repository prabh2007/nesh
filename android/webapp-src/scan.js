(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const box = $("#scan");
  if (!box) return;
  const torch = $("#scan-torch"), video = $("#scan-video"), msg = $("#scan-msg"), openBtn = $("#scan-open"), file = $("#scan-file"), pick = $("#scan-pick");
  const toast = (m) => {
    const t = $("#toast");
    if (!t) return;
    t.textContent = m;
    t.classList.add("show");
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.remove("show"), 2600);
  };
  const cv = document.createElement("canvas"), cx = cv.getContext("2d", { willReadFrequently: true });
  let stream = null, raf = 0, last = 0, det = null, found = null, busy = false;
  try {
    if ("BarcodeDetector" in window) det = new BarcodeDetector({ formats: ["qr_code"] });
  } catch {
    det = null;
  }
  const say = (t, bad) => {
    msg.textContent = t;
    msg.classList.toggle("bad", !!bad);
  };
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
    torch.hidden = true;
    torch.classList.remove("on");
    torch.setAttribute("aria-pressed", "false");
    video.srcObject = null;
  }
  function close() {
    stop();
    box.hidden = true;
    document.body.classList.remove("scanning");
    found = null;
    openBtn.hidden = true;
  }
  function parse(text) {
    text = String(text || "").trim();
    if (/^[A-Za-z0-9]{6}$/.test(text)) return { code: text.toUpperCase() };
    let u;
    try {
      u = new URL(text);
    } catch {
      return null;
    }
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    const room = (u.searchParams.get("room") || "").toUpperCase();
    const k = new URLSearchParams(u.hash.slice(1)).get("k");
    if (!/^[A-Z0-9]{6}$/.test(room) || !k) return null;
    return { url: u };
  }
  function handle(text) {
    const r = parse(text);
    if (!r) {
      say("That QR code is not a Nesh invite.", true);
      return false;
    }
    if (r.code) {
      close();
      const ci = $("#code-input");
      ci.value = r.code;
      ci.dispatchEvent(new Event("input", { bubbles: true }));
      const j = $("#btn-join");
      j.disabled = false;
      j.click();
      return true;
    }
    if (r.url.origin === location.origin) {
      close();
      location.href = r.url.href;
      return true;
    }
    stop();
    found = r.url;
    say("This invite is for another address:\n" + r.url.host, false);
    openBtn.hidden = false;
    return true;
  }
  let qrP = null;
  function loadQR() {
    if (window.jsQR) return Promise.resolve(true);
    if (!qrP) qrP = new Promise((res) => {
      const sc = document.createElement("script");
      sc.src = "jsqr.min.js";
      sc.onload = () => res(!!window.jsQR);
      sc.onerror = () => {
        qrP = null;
        res(false);
      };
      document.head.append(sc);
    });
    return qrP;
  }
  async function decode(source, w, h) {
    if (det) {
      try {
        const a = await det.detect(source);
        if (a && a[0] && a[0].rawValue) return a[0].rawValue;
      } catch {
      }
    }
    if (!window.jsQR && !await loadQR()) return null;
    const max = 720, sc = Math.min(1, max / Math.max(w, h));
    cv.width = Math.max(1, Math.round(w * sc));
    cv.height = Math.max(1, Math.round(h * sc));
    cx.drawImage(source, 0, 0, cv.width, cv.height);
    const id = cx.getImageData(0, 0, cv.width, cv.height), q = window.jsQR(id.data, id.width, id.height, { inversionAttempts: "attemptBoth" });
    return q && q.data || null;
  }
  async function tick(ts) {
    raf = requestAnimationFrame(tick);
    if (busy || ts - last < 130 || video.readyState < 2 || !video.videoWidth) return;
    last = ts;
    busy = true;
    try {
      const v = await decode(video, video.videoWidth, video.videoHeight);
      if (v && handle(v)) cancelAnimationFrame(raf);
    } finally {
      busy = false;
    }
  }
  async function open() {
    box.hidden = false;
    document.body.classList.add("scanning");
    openBtn.hidden = true;
    found = null;
    say("Point your camera at a Nesh invite QR code.");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      say("Camera is not available here. Choose a photo of the QR instead.", true);
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      if (box.hidden) {
        stop();
        return;
      }
      video.srcObject = stream;
      await video.play().catch(() => {
      });
      try {
        const tr = stream.getVideoTracks()[0], caps = tr.getCapabilities ? tr.getCapabilities() : {};
        torch.hidden = !(caps && caps.torch);
      } catch {
        torch.hidden = true;
      }
      raf = requestAnimationFrame(tick);
    } catch (e) {
      const denied = e && (e.name === "NotAllowedError" || e.name === "SecurityError");
      say(denied ? "Camera access is blocked. Allow it in Android Settings › Apps › Nesh › Permissions, or choose a photo of the QR instead." : "Could not start the camera. Choose a photo of the QR instead.", true);
    }
  }
  $("#btn-scan").onclick = open;
  $("#scan-close").onclick = close;
  openBtn.onclick = () => {
    if (found) {
      const u = found.href;
      close();
      location.href = u;
    }
  };
  torch.onclick = async () => {
    const tr = stream && stream.getVideoTracks()[0];
    if (!tr) return;
    const on = !torch.classList.contains("on");
    try {
      await tr.applyConstraints({ advanced: [{ torch: on }] });
      torch.classList.toggle("on", on);
      torch.setAttribute("aria-pressed", String(on));
    } catch {
      torch.hidden = true;
    }
  };
  pick.onclick = () => file.click();
  file.onchange = async () => {
    const f = file.files && file.files[0];
    file.value = "";
    if (!f) return;
    try {
      const bmp = await createImageBitmap(f);
      const v = await decode(bmp, bmp.width, bmp.height);
      bmp.close && bmp.close();
      if (v) handle(v);
      else say("No QR code found in that photo. Try a clearer one.", true);
    } catch {
      say("Could not read that photo.", true);
    }
  };
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !box.hidden) close();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && !box.hidden && stream) close();
  });
})();
