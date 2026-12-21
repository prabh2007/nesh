(() => {
  "use strict";
  const done = /* @__PURE__ */ new WeakSet();
  addEventListener("error", (e) => {
    const t = e.target;
    if (!t || t.tagName !== "IMG" || done.has(t)) return;
    const raw = t.getAttribute("src") || "";
    if (!raw || /^(data|blob):/i.test(raw)) return;
    done.add(t);
    setTimeout(() => {
      try {
        const p = t.parentNode;
        if (p && p.tagName === "PICTURE") p.querySelectorAll("source").forEach((s) => s.remove());
        t.removeAttribute("loading");
        t.src = raw + (raw.indexOf("?") < 0 ? "?" : "&") + "r=1";
      } catch (_) {
      }
    }, 1200);
  }, true);
  try {
    if (!("loading" in HTMLImageElement.prototype)) document.querySelectorAll('img[loading="lazy"]').forEach((i) => i.removeAttribute("loading"));
  } catch (_) {
  }
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      });
    });
  }
})();
