(() => {
  "use strict";
  const MAXDIM = 1920;
  const str = (u8, p, n) => String.fromCharCode.apply(null, u8.subarray(p, p + n));
  const tag = () => {
    const a = "abcdefghjkmnpqrstuvwxyz23456789", r = crypto.getRandomValues(new Uint8Array(5));
    return [...r].map((b) => a[b % a.length]).join("");
  };
  const extOf = (n) => (String(n).match(/\.([A-Za-z0-9]{1,5})$/) || [, ""])[1].toLowerCase();
  const toBlob = (c, type, q) => new Promise((res) => c.toBlob((b) => res(b), type, q));
  async function bitmapOf(blob) {
    try {
      return await createImageBitmap(blob, { imageOrientation: "from-image" });
    } catch {
      return await new Promise((res, rej) => {
        const u = URL.createObjectURL(blob), im = new Image();
        im.onload = () => {
          URL.revokeObjectURL(u);
          res(im);
        };
        im.onerror = () => {
          URL.revokeObjectURL(u);
          rej(new Error("decode"));
        };
        im.src = u;
      });
    }
  }
  const dims = (b) => ({ w: b.naturalWidth || b.width, h: b.naturalHeight || b.height });
  function tiny(bmp, w, h) {
    const k = 24 / Math.max(w, h), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * k));
    c.height = Math.max(1, Math.round(h * k));
    const x = c.getContext("2d");
    x.fillStyle = "#888";
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(bmp, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.5);
  }
  function hasAlpha(bmp) {
    try {
      const c = document.createElement("canvas");
      c.width = c.height = 48;
      const x = c.getContext("2d", { willReadFrequently: true });
      x.drawImage(bmp, 0, 0, 48, 48);
      const d = x.getImageData(0, 0, 48, 48).data;
      for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
    } catch {
    }
    return false;
  }
  async function image(file) {
    let bmp;
    try {
      bmp = await bitmapOf(file);
    } catch {
      return null;
    }
    const { w, h } = dims(bmp), k = Math.min(1, MAXDIM / Math.max(w, h));
    const cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
    const c = document.createElement("canvas");
    c.width = cw;
    c.height = ch;
    const x = c.getContext("2d"), alpha = file.type !== "image/jpeg" && hasAlpha(bmp);
    if (!alpha) {
      x.fillStyle = "#fff";
      x.fillRect(0, 0, cw, ch);
    }
    x.drawImage(bmp, 0, 0, cw, ch);
    let blob = await toBlob(c, alpha ? "image/webp" : "image/jpeg", 0.84);
    if (alpha && (!blob || blob.type !== "image/webp")) blob = await toBlob(c, "image/png");
    if (!blob) return null;
    const ext = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
    const out = { blob, mime: blob.type, name: `photo-${tag()}.${ext}`, w: cw, h: ch, thumb: tiny(bmp, w, h), clean: true };
    try {
      bmp.close && bmp.close();
    } catch {
    }
    return out;
  }
  async function gif(file) {
    const u8 = new Uint8Array(await file.arrayBuffer());
    if (u8.length < 14 || str(u8, 0, 3) !== "GIF") return null;
    const out = [];
    let p = 13;
    const fl = u8[10];
    if (fl & 128) p += 3 * (1 << (fl & 7) + 1);
    out.push(u8.subarray(0, p));
    while (p < u8.length) {
      const b = u8[p];
      if (b === 59) {
        out.push(u8.subarray(p, p + 1));
        break;
      }
      if (b === 33) {
        const label = u8[p + 1];
        let q = p + 2;
        while (q < u8.length && u8[q] !== 0) q += u8[q] + 1;
        q++;
        let keep = label === 249;
        if (label === 255) keep = /^(NETSCAPE2\.0|ANIMEXTS1\.0)$/.test(str(u8, p + 3, 11));
        if (keep) out.push(u8.subarray(p, q));
        p = q;
        continue;
      }
      if (b === 44) {
        let q = p + 10;
        const lf = u8[p + 9];
        if (lf & 128) q += 3 * (1 << (lf & 7) + 1);
        q++;
        while (q < u8.length && u8[q] !== 0) q += u8[q] + 1;
        q++;
        out.push(u8.subarray(p, q));
        p = q;
        continue;
      }
      return null;
    }
    const blob = new Blob(out, { type: "image/gif" });
    const w = u8[6] | u8[7] << 8, h = u8[8] | u8[9] << 8;
    let thumb = "";
    try {
      const bmp = await bitmapOf(blob);
      thumb = tiny(bmp, w || 1, h || 1);
    } catch {
    }
    return { blob, mime: "image/gif", name: `anim-${tag()}.gif`, w, h, thumb, clean: true };
  }
  function mp3(u8) {
    let s = 0, e = u8.length;
    if (str(u8, 0, 3) === "ID3") {
      const z = (u8[6] & 127) << 21 | (u8[7] & 127) << 14 | (u8[8] & 127) << 7 | u8[9] & 127;
      s = 10 + z + (u8[5] & 16 ? 10 : 0);
    }
    if (e - 128 >= s && str(u8, e - 128, 3) === "TAG") e -= 128;
    return u8.subarray(s, e);
  }
  function wav(u8) {
    if (u8.length < 12 || str(u8, 0, 4) !== "RIFF" || str(u8, 8, 4) !== "WAVE") return null;
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), keep = [];
    let p = 12, tot = 4;
    while (p + 8 <= u8.length) {
      const id = str(u8, p, 4), sz = dv.getUint32(p + 4, true), end = Math.min(u8.length, p + 8 + sz + (sz & 1));
      if (id === "fmt " || id === "data" || id === "fact") {
        keep.push(u8.subarray(p, end));
        tot += end - p;
      }
      p = end;
    }
    const head = new Uint8Array(12);
    head.set(u8.subarray(0, 4));
    new DataView(head.buffer).setUint32(4, tot, true);
    head.set(u8.subarray(8, 12), 8);
    return new Blob([head, ...keep]);
  }
  function mp4(buf) {
    const u8 = new Uint8Array(buf), dv = new DataView(buf);
    const wipe = (p, hdr, size) => {
      u8.set([102, 114, 101, 101], p + 4);
      u8.fill(0, p + hdr, p + size);
    };
    const times = (q) => {
      const v = u8[q];
      u8.fill(0, q + 4, q + (v === 1 ? 20 : 12));
    };
    const walk = (s, e, depth) => {
      let p = s;
      while (p + 8 <= e) {
        let size = dv.getUint32(p), hdr = 8;
        const type = str(u8, p + 4, 4);
        if (size === 1) {
          if (p + 16 > e) break;
          size = Number(dv.getBigUint64(p + 8));
          hdr = 16;
        } else if (size === 0) size = e - p;
        if (size < hdr || p + size > e) break;
        if (type === "udta" || type === "meta" || type === "XMP_") wipe(p, hdr, size);
        else if (type === "moov" || type === "trak" || type === "mdia") walk(p + hdr, p + size, depth + 1);
        else if (type === "mvhd" || type === "tkhd" || type === "mdhd") times(p + hdr);
        p += size;
      }
    };
    walk(0, u8.length, 0);
    return u8;
  }
  async function mp4Fast(blob, mime) {
    const size = blob.size, parts = [];
    let p = 0, moov = false;
    while (p < size) {
      if (p + 8 > size) return null;
      const head = new DataView(await blob.slice(p, Math.min(size, p + 16)).arrayBuffer());
      let len = head.getUint32(0), hdr = 8;
      const t = String.fromCharCode(head.getUint8(4), head.getUint8(5), head.getUint8(6), head.getUint8(7));
      if (len === 1) {
        if (head.byteLength < 16) return null;
        len = Number(head.getBigUint64(8));
        hdr = 16;
      } else if (len === 0) len = size - p;
      if (len < hdr || p + len > size) return null;
      if (t === "mdat") parts.push(blob.slice(p, p + len));
      else {
        if (len > 64 * 1048576) return null;
        const seg = await blob.slice(p, p + len).arrayBuffer();
        if (t === "moov") moov = true;
        parts.push(mp4(seg));
      }
      p += len;
    }
    return moov ? new Blob(parts, { type: mime }) : null;
  }
  const lim = (pr, ms) => Promise.race([pr, new Promise((res) => setTimeout(() => res(null), ms))]);
  async function decodeInfo(blob) {
    try {
      if (blob.size > 12 * 1048576) return {};
      const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!Off) return {};
      const ab = await lim(blob.arrayBuffer(), 6e3);
      if (!ab) return {};
      const buf = await lim(new Off(1, 1, 44100).decodeAudioData(ab), 7e3);
      if (!buf) return {};
      const d = buf.getChannelData(0), N = 40, step = Math.max(1, Math.floor(d.length / N)), wf = [];
      for (let i = 0; i < N; i++) {
        let m = 0;
        for (let j = i * step, e = Math.min(d.length, j + step), k = 0; j < e; j += 8, k++) {
          const v = Math.abs(d[j]);
          if (v > m) m = v;
        }
        wf.push(m);
      }
      const mx = Math.max(...wf, 1e-4);
      return { dur: buf.duration, wf: wf.map((v) => Math.max(2, Math.round(v / mx * 31))) };
    } catch {
      return {};
    }
  }
  async function prepare(file, opts = {}) {
    const type = (file.type || "").toLowerCase(), base = type.split(";")[0], ext = extOf(file.name);
    const plain = { blob: file, mime: file.type || "application/octet-stream", name: file.name || "file", clean: false };
    try {
      if (base.startsWith("image/") && base !== "image/svg+xml") {
        if (base === "image/gif") {
          const g = await gif(file);
          if (g) return g;
        }
        const r = await image(file);
        if (r) return r;
        return { ...plain, warn: "This photo format can’t be cleaned here, so it was sent as a plain file." };
      }
      const isMp4 = /^(video|audio)\/(mp4|quicktime|x-m4a|m4a|x-m4v|3gpp2?)$/.test(base) || ["mp4", "m4a", "mov", "m4v", "3gp"].includes(ext);
      if (isMp4) {
        const mt = file.type || (base.startsWith("audio") ? "audio/mp4" : "video/mp4");
        let out = null;
        try {
          out = await mp4Fast(file, mt);
        } catch (e) {
          out = null;
        }
        if (!out) out = new Blob([mp4(await file.arrayBuffer())], { type: mt });
        const o = { ...plain, blob: out, clean: true };
        if (out.type.startsWith("audio")) Object.assign(o, await decodeInfo(out));
        if (opts.voice) o.name = `voice-${tag()}.${ext || "m4a"}`;
        return o;
      }
      if (base === "audio/mpeg" || base === "audio/mp3" || ext === "mp3") {
        const out = new Blob([mp3(new Uint8Array(await file.arrayBuffer()))], { type: "audio/mpeg" });
        return { ...plain, blob: out, mime: "audio/mpeg", clean: true, ...await decodeInfo(out) };
      }
      if (/^audio\/(wav|x-wav|wave|vnd\.wave)$/.test(base) || ext === "wav") {
        const out = wav(new Uint8Array(await file.arrayBuffer()));
        if (out) {
          const b = new Blob([out], { type: "audio/wav" });
          return { ...plain, blob: b, mime: "audio/wav", clean: true, ...await decodeInfo(b) };
        }
      }
      if (opts.voice && base.startsWith("video/")) {
        const o = { ...plain, mime: "audio/" + base.slice(6), ...await decodeInfo(file) };
        o.name = `voice-${tag()}.${ext || "webm"}`;
        o.clean = true;
        return o;
      }
      if (base.startsWith("audio/")) {
        const o = { ...plain, ...await decodeInfo(file) };
        if (opts.voice) {
          o.name = `voice-${tag()}.${ext || (base.includes("ogg") ? "ogg" : "webm")}`;
          o.mime = base;
          o.clean = true;
        }
        return o;
      }
    } catch (e) {
      console.warn("strip", e);
    }
    return plain;
  }
  window.NeshStrip = { prepare };
})();
