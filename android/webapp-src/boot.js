(function() {
  "use strict";
  try {
    var t = localStorage.getItem("nesh.theme");
    if (t) document.documentElement.dataset.theme = t;
  } catch (e) {
  }
  var N = window.NeshNative;
  if (!N) return;
  var root = document.documentElement;
  root.classList.add("native");
  function Notif(title, opts) {
    opts = opts || {};
    try {
      N.notify(String(title || "Nesh"), String(opts.body || ""), String(opts.tag || "nesh"));
    } catch (e) {
    }
  }
  Object.defineProperty(Notif, "permission", { get: function() {
    try {
      return N.notifPermission();
    } catch (e) {
      return "denied";
    }
  } });
  Notif.requestPermission = function(cb) {
    return new Promise(function(res) {
      window.__neshNotifDone = function(p) {
        res(p);
        if (typeof cb === "function") cb(p);
      };
      try {
        N.requestNotifPermission();
      } catch (e) {
        res("denied");
      }
    });
  };
  try {
    window.Notification = Notif;
  } catch (e) {
  }
  try {
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: function(d) {
        d = d || {};
        try {
          N.share(String(d.title || ""), String(d.text || ""), String(d.url || ""));
          return Promise.resolve();
        } catch (e) {
          return Promise.reject(e);
        }
      }
    });
  } catch (e) {
  }
  try {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: function(s) {
          try {
            N.copy(String(s));
            return Promise.resolve();
          } catch (e) {
            return Promise.reject(e);
          }
        },
        readText: function() {
          return Promise.reject(new Error("blocked"));
        }
      }
    });
  } catch (e) {
  }
  var H = function(k) {
    try {
      N.haptic(k);
    } catch (e) {
    }
  };
  try {
    navigator.vibrate = function(p) {
      H(Array.isArray(p) || p > 30 ? "heavy" : "tick");
      return true;
    };
  } catch (e) {
  }
  var last = 0;
  document.addEventListener("click", function(e) {
    var t2 = e.target && e.target.closest && e.target.closest("button,.btn,a,label.ah-row,.near-item,[role=button],.dock");
    if (!t2 || t2.disabled) return;
    var n = Date.now();
    if (n - last < 60) return;
    last = n;
    var heavy = t2.id === "btn-create" || t2.id === "btn-create-duo" || t2.id === "btn-panic" || t2.classList.contains("danger");
    H(heavy ? "heavy" : t2.closest(".dock") ? "tick" : "tap");
  }, true);
  document.addEventListener("change", function(e) {
    var t2 = e.target;
    if (t2 && t2.type === "checkbox") H("confirm");
  }, true);
  function say(m) {
    var el = document.getElementById("toast");
    if (!el) return;
    el.textContent = m;
    el.classList.add("show");
    clearTimeout(say.t);
    say.t = setTimeout(function() {
      el.classList.remove("show");
    }, 2600);
  }
  async function saveBlob(url, name) {
    try {
      var b = await (await fetch(url)).blob();
      var mt = b.type || "application/octet-stream", gal = /^(image|video|audio)\//.test(mt) && N.saveBeginMedia;
      if (!(gal ? N.saveBeginMedia(String(name || "file"), mt) : N.saveBegin(String(name || "file"), mt))) throw new Error("open");
      var CH = 786432;
      for (var o = 0; o < b.size; o += CH) {
        var u8 = new Uint8Array(await b.slice(o, o + CH).arrayBuffer()), s = "";
        for (var i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
        N.saveChunk(btoa(s));
      }
      var nm = N.saveEnd();
      say(gal ? "Saved to your gallery · " + nm : "Saved to Downloads/Nesh · " + nm);
    } catch (e) {
      try {
        N.saveAbort();
      } catch (_) {
      }
      say("Could not save the file");
    }
  }
  document.addEventListener("click", function(e) {
    var a = e.target && e.target.closest && e.target.closest("a[download]");
    if (!a || !/^(blob:|data:)/.test(a.href)) return;
    e.preventDefault();
    e.stopPropagation();
    saveBlob(a.href, a.getAttribute("download") || "file");
  }, true);
})();
