(() => {
  "use strict";
  const enc = new TextEncoder();
  const hex = (u8) => [...u8].map((b) => b.toString(16).padStart(2, "0")).join("");
  const unhex = (s) => Uint8Array.from(s.match(/../g).map((h) => parseInt(h, 16)));
  const sha = async (u8) => new Uint8Array(await crypto.subtle.digest("SHA-256", u8));
  const b64 = (s) => btoa(s);
  let route = (s) => s;
  const setRoute = (fn) => {
    route = typeof fn === "function" ? fn : (s) => s;
  };
  async function auth(verb, hash, sk, secs = 900) {
    const pk = hex(NeshSchnorr.pub(sk)), now = Math.floor(Date.now() / 1e3);
    const tags = [["t", verb], ["x", hash], ["expiration", String(now + secs)]], content = verb === "delete" ? "Delete" : "Upload";
    const id = hex(await sha(enc.encode(JSON.stringify([0, pk, now, 24242, tags, content]))));
    const sig = hex(NeshSchnorr.sign(unhex(id), sk));
    return "Nostr " + b64(JSON.stringify({ id, pubkey: pk, created_at: now, kind: 24242, tags, content, sig }));
  }
  const padme = (n) => {
    n = Math.max(4096, n);
    const L = Math.floor(Math.log2(n)), S = Math.floor(Math.log2(L)) + 1, m = 2 ** (L - S);
    return Math.ceil(n / m) * m;
  };
  const frame = (u8) => {
    const out = new Uint8Array(padme(u8.length + 4));
    new DataView(out.buffer).setUint32(0, u8.length);
    out.set(u8, 4);
    return out;
  };
  const unframe = (u8) => {
    const n = new DataView(u8.buffer, u8.byteOffset, u8.byteLength).getUint32(0);
    if (n + 4 > u8.length) throw new Error("bad padding");
    return u8.subarray(4, 4 + n);
  };
  async function seal(plain, aad) {
    const u8 = frame(plain), raw = crypto.getRandomValues(new Uint8Array(32)), iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt"]);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(aad) }, key, u8));
    const blob = new Uint8Array(12 + ct.length);
    blob.set(iv);
    blob.set(ct, 12);
    return { blob, key: raw };
  }
  async function open(blob, raw, aad) {
    const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
    return unframe(new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: blob.subarray(0, 12), additionalData: enc.encode(aad) }, key, blob.subarray(12))));
  }
  function put(server, body, hash, sk, onProg, signal) {
    return new Promise(async (res, rej) => {
      let x;
      try {
        const a = await auth("upload", hash, sk);
        x = new XMLHttpRequest();
        x.open("PUT", route(server) + "/upload");
        x.timeout = 12e4;
        x.setRequestHeader("Authorization", a);
        x.setRequestHeader("Content-Type", "application/octet-stream");
        x.setRequestHeader("X-SHA-256", hash);
        x.upload.onprogress = (e) => e.lengthComputable && onProg && onProg(e.loaded / e.total);
        x.onload = () => {
          if (x.status >= 200 && x.status < 300) {
            onProg && onProg(1);
            res(server);
          } else rej(new Error(server + " " + x.status + " " + (x.getResponseHeader("X-Reason") || "")));
        };
        x.onerror = () => rej(new Error(server + " network"));
        x.ontimeout = () => rej(new Error(server + " timeout"));
        signal && signal.addEventListener("abort", () => {
          try {
            x.abort();
          } catch {
          }
          rej(new Error("aborted"));
        });
        x.send(body);
      } catch (e) {
        rej(e);
      }
    });
  }
  async function upload(servers, plain, aad, { onProgress, parallel = 2 } = {}) {
    const { blob, key } = await seal(plain, aad);
    const hash = hex(await sha(blob)), sk = crypto.getRandomValues(new Uint8Array(32));
    const ok = [], list = servers.slice(), errs = [], prog = /* @__PURE__ */ new Map();
    const report = () => onProgress && onProgress(Math.max(0, ...prog.values()));
    let firstDone, firstFail;
    const first = new Promise((r2, j) => {
      firstDone = r2;
      firstFail = j;
    });
    let running = 0, settledAll;
    const all = new Promise((r2) => settledAll = r2);
    const next = () => {
      while (running < parallel && list.length) {
        const s = list.shift();
        running++;
        put(s, blob, hash, sk, (p) => {
          prog.set(s, p);
          report();
        }).then(() => {
          ok.push(s);
          firstDone({ hash, key, servers: ok, sk });
        }).catch((e) => {
          errs.push(e.message);
        }).finally(() => {
          running--;
          if (!list.length && !running) {
            settledAll(ok);
            if (!ok.length) firstFail(new Error(errs[0] || "upload failed"));
          } else next();
        });
      }
    };
    next();
    const r = await first;
    return { ...r, all };
  }
  async function download(servers, hash, raw, aad, onProgress) {
    let lastErr;
    for (const s of servers) {
      try {
        const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 2e4);
        const r = await fetch(`${route(s)}/${hash}`, { signal: ctl.signal, credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store", mode: "cors" });
        if (!r.ok) {
          clearTimeout(t);
          throw new Error(s + " " + r.status);
        }
        const total = +r.headers.get("content-length") || 0, chunks = [];
        let got = 0;
        if (r.body && r.body.getReader) {
          const rd = r.body.getReader();
          for (; ; ) {
            const { done, value } = await rd.read();
            if (done) break;
            chunks.push(value);
            got += value.length;
            clearTimeout(t);
            onProgress && total && onProgress(Math.min(1, got / total));
          }
        } else {
          const u = new Uint8Array(await r.arrayBuffer());
          chunks.push(u);
          got = u.length;
        }
        clearTimeout(t);
        const all = new Uint8Array(got);
        let o = 0;
        for (const c of chunks) {
          all.set(c, o);
          o += c.length;
        }
        if (hex(await sha(all)) !== hash) throw new Error("hash mismatch");
        onProgress && onProgress(1);
        return await open(all, raw, aad);
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr || new Error("no server");
  }
  async function remove(servers, hash, sk) {
    for (const s of servers) {
      try {
        fetch(`${route(s)}/${hash}`, { method: "DELETE", headers: { Authorization: await auth("delete", hash, sk, 300) }, credentials: "omit", referrerPolicy: "no-referrer", keepalive: true }).catch(() => {
        });
      } catch {
      }
    }
  }
  window.NeshBlossom = { upload, download, remove, setRoute, hex, _padme: padme };
})();
