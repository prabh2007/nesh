(() => {
  "use strict";
  const B = window.NeshNative || window.NeshWatch;
  if (!B || typeof B.seal !== "function" || typeof B.open !== "function") return;
  let P;
  try {
    P = Storage.prototype;
  } catch (e) {
    return;
  }
  const MARK = "nz1:", SKIP = /^nesh\.(theme|kbm)$/;
  const rawGet = P.getItem, rawSet = P.setItem, cache = /* @__PURE__ */ new Map();
  const mine = (k) => typeof k === "string" && k.slice(0, 5) === "nesh.";
  const unseal = (v) => {
    if (typeof v !== "string" || v.slice(0, 4) !== MARK) return v;
    if (cache.has(v)) return cache.get(v);
    let r = null;
    try {
      r = B.open(v);
    } catch (e) {
    }
    r = typeof r === "string" ? r : null;
    if (cache.size > 64) cache.delete(cache.keys().next().value);
    cache.set(v, r);
    return r;
  };
  P.getItem = function(k) {
    const v = rawGet.call(this, k);
    return mine(k) ? unseal(v) : v;
  };
  P.setItem = function(k, v) {
    if (mine(k) && !SKIP.test(k)) {
      let t = String(v);
      try {
        const z = B.seal(t);
        if (typeof z === "string" && z) t = z;
      } catch (e) {
      }
      return rawSet.call(this, k, t);
    }
    return rawSet.call(this, k, v);
  };
})();
