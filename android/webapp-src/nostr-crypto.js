(() => {
  var fn = Object.defineProperty;
  var an = (e, t, r) => t in e ? fn(e, t, { enumerable: true, configurable: true, writable: true, value: r }) : e[t] = r;
  var p = (e, t, r) => an(e, typeof t != "symbol" ? t + "" : t, r);
  var dn = (e) => e / 2 ** 32 | 0, un = (e) => e >>> 0;
  function de(e, t, r, n) {
    let o = dn(r), s = un(r);
    e.setUint32(t, n ? s : o, n), e.setUint32(t + 4, n ? o : s, n);
  }
  function bt(e) {
    return e instanceof Uint8Array || ArrayBuffer.isView(e) && e.constructor.name === "Uint8Array" && "BYTES_PER_ELEMENT" in e && e.BYTES_PER_ELEMENT === 1;
  }
  var Ct = (e) => e ? `"${e}" ` : "";
  function dt(e, t = "") {
    if (typeof e != "number") throw new TypeError(Ct(t) + "expected number, got " + typeof e);
    if (!Number.isSafeInteger(e) || e < 0) throw new RangeError(Ct(t) + "expected integer >= 0, got " + e);
    return e;
  }
  function P(e, t, r = "") {
    if (bt(e) && (t === void 0 || e.length === t)) return e;
    t !== void 0 && dt(t, "length");
    let n = bt(e), o = t !== void 0 ? ` of length ${t}` : "", s = n ? `length=${e.length}` : `type=${typeof e}`, i = Ct(r) + "expected Uint8Array" + o + ", got " + s;
    throw n ? new RangeError(i) : new TypeError(i);
  }
  var ln = (e, t) => {
    if (e === null || typeof e != "object" || Array.isArray(e)) throw new TypeError((t === "object" ? "" : `"${t}" `) + "expected object, got type=" + typeof e);
  }, ue = (e, t) => {
    ln(e, t);
    let r = Object.getPrototypeOf(e);
    if (r !== Object.prototype && r !== null) throw new TypeError(`"${t}" expected plain object`);
    if (Object.hasOwn(e, "__proto__")) throw new TypeError(`"${t}.__proto__" is not allowed`);
  };
  function Mt(e, t = true) {
    if (e.destroyed) throw new Error("hash was destroyed");
    if (t && e.finished) throw new Error("digest() was already called");
  }
  function he(e, t) {
    P(e, void 0, "output");
    let r = t.outputLen;
    if (!(e.length >= r)) throw new RangeError('"output" expected length >= ' + r);
  }
  function Zt(...e) {
    for (let t = 0; t < e.length; t++) e[t].fill(0);
  }
  function xt(e) {
    return new DataView(e.buffer, e.byteOffset, e.byteLength);
  }
  function k(e, t) {
    return e << 32 - t | e >>> t;
  }
  var pe = typeof Uint8Array.from([]).toHex == "function" && typeof Uint8Array.fromHex == "function", hn = Array.from({ length: 256 }, (e, t) => t.toString(16).padStart(2, "0"));
  function gt(e) {
    if (P(e), pe) return e.toHex();
    let t = "";
    for (let r = 0; r < e.length; r++) t += hn[e[r]];
    return t;
  }
  function le(e) {
    return e >= 48 && e <= 57 ? e - 48 : e >= 65 && e <= 70 ? e - 55 : e >= 97 && e <= 102 ? e - 87 : void 0;
  }
  function Pt(e) {
    if (typeof e != "string") throw new TypeError("hex string expected, got " + typeof e);
    if (pe) try {
      return Uint8Array.fromHex(e);
    } catch (o) {
      throw o instanceof SyntaxError ? new RangeError(o.message) : o;
    }
    let t = e.length, r = t / 2;
    if (t % 2) throw new RangeError("hex string expected, got unpadded hex of length " + t);
    let n = new Uint8Array(r);
    for (let o = 0, s = 0; o < r; o++, s += 2) {
      let i = le(e.charCodeAt(s)), c = le(e.charCodeAt(s + 1));
      if (i === void 0 || c === void 0) {
        let a = e[s] + e[s + 1];
        throw new RangeError('hex string expected, got non-hex character "' + a + '" at index ' + s);
      }
      n[o] = i * 16 + c;
    }
    return n;
  }
  function be(...e) {
    let t = 0;
    for (let n = 0; n < e.length; n++) {
      let o = e[n];
      P(o), t += o.length;
    }
    let r = new Uint8Array(t);
    for (let n = 0, o = 0; n < e.length; n++) {
      let s = e[n];
      r.set(s, o), o += s.length;
    }
    return r;
  }
  function pn(e, t, r = "opts") {
    return ue(e, "defaults"), t !== void 0 && ue(t, r), Object.assign(/* @__PURE__ */ Object.create(null), e, t);
  }
  function xe(e, t = {}) {
    if (typeof e != "function") throw new TypeError('"hashCons" expected function, got type=' + typeof e);
    t = pn({}, t, "info");
    let r = (o, s) => e(s).update(o).digest(), n = e(void 0);
    return r.outputLen = n.outputLen, r.blockLen = n.blockLen, r.canXOF = n.canXOF, r.create = (o) => e(o), Object.assign(r, t), Object.freeze(r);
  }
  function ut(e = 32) {
    dt(e, "bytesLength");
    let t = typeof globalThis == "object" ? globalThis.crypto : null;
    if (typeof t?.getRandomValues != "function") throw new Error("crypto.getRandomValues must be defined");
    if (e > 65536) throw new RangeError(`"bytesLength" expected <= 65536, got ${e}`);
    return t.getRandomValues(new Uint8Array(e));
  }
  var ge = (e) => ({ oid: Uint8Array.from([6, 9, 96, 134, 72, 1, 101, 3, 4, 2, e]) });
  function ye(e, t, r) {
    return e & t ^ ~e & r;
  }
  function we(e, t, r) {
    return e & t ^ e & r ^ t & r;
  }
  var yt = class {
    constructor(t, r, n, o) {
      p(this, "blockLen");
      p(this, "outputLen");
      p(this, "canXOF", false);
      p(this, "padOffset");
      p(this, "isLE");
      p(this, "buffer");
      p(this, "view");
      p(this, "finished", false);
      p(this, "length", 0);
      p(this, "pos", 0);
      p(this, "destroyed", false);
      this.blockLen = t, this.outputLen = r, this.padOffset = n, this.isLE = o, this.buffer = new Uint8Array(t), this.view = xt(this.buffer);
    }
    update(t) {
      Mt(this), P(t);
      let { view: r, buffer: n, blockLen: o } = this, s = t.length, i = false;
      for (let c = 0; c < s; ) {
        let a = Math.min(o - this.pos, s - c);
        if (a === o) {
          let f = xt(t);
          for (; o <= s - c; c += o) this.process(f, c);
          i = true;
          continue;
        }
        n.set(c === 0 && a === s ? t : t.subarray(c, c + a), this.pos), this.pos += a, c += a, this.pos === o && (this.process(r, 0), this.pos = 0, i = true);
      }
      return this.length += t.length, i && this.roundClean(), this;
    }
    digestInto(t) {
      Mt(this), he(t, this), this.finished = true;
      let { buffer: r, view: n, blockLen: o, isLE: s } = this, { pos: i } = this;
      r[i++] = 128, r.fill(0, i), this.padOffset > o - i && (this.process(n, 0), r.fill(0)), de(n, o - 8, this.length * 8, s), this.process(n, 0), this.roundClean();
      let c = t === r ? n : xt(t), a = this.outputLen, f = a / 4, d = this.get();
      if (a % 4 || f > d.length) throw new Error("invalid outputLen");
      for (let b = 0; b < f; b++) c.setUint32(4 * b, d[b], s);
    }
    digest() {
      let { buffer: t, outputLen: r } = this;
      this.digestInto(t);
      let n = t.slice(0, r);
      return this.destroy(), n;
    }
    _cloneIntoMeta(t) {
      let { buffer: r, length: n, finished: o, destroyed: s, pos: i } = this;
      return t.destroyed = s, t.finished = o, t.length = n, t.pos = i, i && t.buffer.set(r), t;
    }
    clone() {
      return this._cloneInto();
    }
  }, me = Uint32Array.from([1779033703, 3144134277, 1013904242, 2773480762, 1359893119, 2600822924, 528734635, 1541459225]);
  var bn = Uint32Array.from([1116352408, 1899447441, 3049323471, 3921009573, 961987163, 1508970993, 2453635748, 2870763221, 3624381080, 310598401, 607225278, 1426881987, 1925078388, 2162078206, 2614888103, 3248222580, 3835390401, 4022224774, 264347078, 604807628, 770255983, 1249150122, 1555081692, 1996064986, 2554220882, 2821834349, 2952996808, 3210313671, 3336571891, 3584528711, 113926993, 338241895, 666307205, 773529912, 1294757372, 1396182291, 1695183700, 1986661051, 2177026350, 2456956037, 2730485921, 2820302411, 3259730800, 3345764771, 3516065817, 3600352804, 4094571909, 275423344, 430227734, 506948616, 659060556, 883997877, 958139571, 1322822218, 1537002063, 1747873779, 1955562222, 2024104815, 2227730452, 2361852424, 2428436474, 2756734187, 3204031479, 3329325298]), $ = new Uint32Array(64), $t = class extends yt {
    constructor(r, n) {
      super(64, r, 8, false);
      p(this, "A", 0);
      p(this, "B", 0);
      p(this, "C", 0);
      p(this, "D", 0);
      p(this, "E", 0);
      p(this, "F", 0);
      p(this, "G", 0);
      p(this, "H", 0);
      this.A = n[0] | 0, this.B = n[1] | 0, this.C = n[2] | 0, this.D = n[3] | 0, this.E = n[4] | 0, this.F = n[5] | 0, this.G = n[6] | 0, this.H = n[7] | 0;
    }
    get() {
      let { A: r, B: n, C: o, D: s, E: i, F: c, G: a, H: f } = this;
      return [r, n, o, s, i, c, a, f];
    }
    set(r, n, o, s, i, c, a, f) {
      this.A = r | 0, this.B = n | 0, this.C = o | 0, this.D = s | 0, this.E = i | 0, this.F = c | 0, this.G = a | 0, this.H = f | 0;
    }
    _cloneInto(r) {
      return (r || (r = new this.constructor())).set(...this.get()), this._cloneIntoMeta(r);
    }
    process(r, n) {
      for (let x = 0; x < 16; x++, n += 4) $[x] = r.getUint32(n, false);
      for (let x = 16; x < 64; x++) {
        let y = $[x - 15], S = $[x - 2], O = k(y, 7) ^ k(y, 18) ^ y >>> 3, A = k(S, 17) ^ k(S, 19) ^ S >>> 10;
        $[x] = A + $[x - 7] + O + $[x - 16] | 0;
      }
      let { A: o, B: s, C: i, D: c, E: a, F: f, G: d, H: b } = this;
      for (let x = 0; x < 64; x++) {
        let y = k(a, 6) ^ k(a, 11) ^ k(a, 25), S = b + y + ye(a, f, d) + bn[x] + $[x] | 0, A = (k(o, 2) ^ k(o, 13) ^ k(o, 22)) + we(o, s, i) | 0;
        b = d, d = f, f = a, a = c + S | 0, c = i, i = s, s = o, o = S + A | 0;
      }
      o = o + this.A | 0, s = s + this.B | 0, i = i + this.C | 0, c = c + this.D | 0, a = a + this.E | 0, f = f + this.F | 0, d = d + this.G | 0, b = b + this.H | 0, this.set(o, s, i, c, a, f, d, b);
    }
    roundClean() {
      Zt($);
    }
    destroy() {
      this.destroyed = true, this.set(0, 0, 0, 0, 0, 0, 0, 0), Zt(this.buffer);
    }
  }, Yt = class extends $t {
    constructor() {
      super(32, me);
    }
  };
  var zt = xe(() => new Yt(), ge(1));
  function mt(e, t, r = () => {
  }) {
    if (!Array.isArray(e)) throw new TypeError(`"${t}" expected array, got type=${typeof e}`);
    for (let n = 0; n < e.length; n++) r(e[n], `${t}[${n}]`);
    return e;
  }
  var D = (e, t, r) => P(e, t, r), Kt = dt;
  function Y(e, t = "object") {
    if (e === null || typeof e != "object" || Array.isArray(e)) throw new TypeError(t === "object" ? "expected valid options object" : `"${t}" expected object, got type=${typeof e}`);
    return e;
  }
  function G(e, t) {
    if (typeof e != "function") throw new TypeError(`"${t}" is invalid: expected function, got ${typeof e}`);
    return e;
  }
  var Be = gt, nt = (...e) => be(...e), Se = (e) => Pt(e), Et = bt, ve = (e) => ut(e), wt = BigInt(0), Ee = BigInt(1), xn = (e) => e ? `"${e}" ` : "";
  function K(e, t = "") {
    if (typeof e != "boolean") throw new TypeError(xn(t) + "expected boolean, got type=" + typeof e);
    return e;
  }
  function gn(e) {
    if (typeof e == "bigint") {
      if (!z(e)) throw new RangeError("positive bigint expected, got " + e);
    } else Kt(e);
    return e;
  }
  function Bt(e, t = "") {
    if (typeof e != "number") {
      let r = t && `"${t}" `;
      throw new TypeError(r + "expected number, got type=" + typeof e);
    }
    if (!Number.isSafeInteger(e)) {
      let r = t && `"${t}" `;
      throw new RangeError(r + "expected safe integer, got " + e);
    }
  }
  function Re(e) {
    if (typeof e != "string") throw new TypeError("hex string expected, got " + typeof e);
    return e === "" ? wt : BigInt("0x" + e);
  }
  function W(e) {
    return Re(gt(e));
  }
  function Wt(e) {
    return Re(gt(Gt(P(e)).reverse()));
  }
  function St(e, t) {
    if (dt(t), t === 0) throw new Error("zero output length is invalid");
    e = gn(e);
    let r = t * 2, n = e.toString(16);
    if (n.length > r) throw new RangeError("number is too large");
    return Pt(n.padStart(r, "0"));
  }
  function Vt(e, t) {
    return St(e, t).reverse();
  }
  function Gt(e) {
    return Uint8Array.from(D(e));
  }
  function Oe(e) {
    if (typeof e != "string") throw new TypeError("ascii string expected, got " + typeof e);
    return Uint8Array.from(e, (t, r) => {
      let n = t.charCodeAt(0);
      if (t.length !== 1 || n > 127) throw new RangeError(`string contains non-ASCII character "${e[r]}" with code ${n} at position ${r}`);
      return n;
    });
  }
  function z(e) {
    return typeof e == "bigint" && wt <= e;
  }
  function Xt(e, t, r) {
    return z(e) && z(t) && z(r) && t <= e && e < r;
  }
  function Te(e, t, r, n) {
    if (!Xt(t, r, n)) throw new RangeError("expected valid " + e + ": " + r + " <= n < " + n + ", got " + t);
  }
  function rt(e) {
    if (e < wt) throw new Error("expected non-negative bigint, got " + e);
    return e === wt ? 0 : e.toString(2).length;
  }
  var vt = (e) => (Bt(e, "n"), (Ee << BigInt(e)) - Ee);
  function Rt(e, t = {}, r = {}, n = "object") {
    Y(e, n), Y(t, "fields"), Y(r, "optFields");
    function o(i, c, a) {
      let f = n === "object" ? `param "${String(i)}"` : `"${n}.${String(i)}"`, d = e[i];
      if (!Object.hasOwn(e, i) && (a ? d !== void 0 : c !== "function")) throw new TypeError(`${f} is invalid: expected own property`);
      if (a && d === void 0) return;
      let b = typeof d;
      if (b !== c || d === null) throw new TypeError(`${f} is invalid: expected ${c}, got ${b}`);
    }
    let s = (i, c) => Object.entries(i).forEach(([a, f]) => o(a, f, c));
    s(t, false), s(r, true);
  }
  var _ = BigInt(0), T = BigInt(1), X = BigInt(2), _e = BigInt(3), Qt = BigInt(4), He = BigInt(5), yn = BigInt(7), Le = BigInt(8), wn = BigInt(9), mn = BigInt(15), De = BigInt(16), En = BigInt("0x10000000000000000");
  function C(e, t) {
    if (t <= _) throw new Error("mod: expected positive modulus, got " + t);
    let r = e % t;
    return r >= _ ? r : t + r;
  }
  function Bn(e, t, r) {
    if (r <= T) throw new Error("pow: expected modulus > 1, got " + r);
    if (typeof t != "bigint") throw new TypeError("invalid exponent: expected bigint, got " + typeof t);
    if (t < _) throw new Error("invalid exponent, negatives unsupported");
    if (t === _) return T;
    if (t === T) return e;
    let n = e % r;
    if (n < _ && (n += r), t < En) {
      let c = T;
      for (; t > _; ) t & T && (c = c * n % r), n = n * n % r, t >>= T;
      return c;
    }
    let o = [];
    for (; t > _; ) o.push(Number(t & mn)), t >>= Qt;
    let s = new Array(16);
    s[0] = T, s[1] = n;
    for (let c = 2; c < 16; c++) s[c] = s[c - 1] * n % r;
    let i = s[o[o.length - 1]];
    for (let c = o.length - 2; c >= 0; c--) {
      i = i * i % r, i = i * i % r, i = i * i % r, i = i * i % r;
      let a = o[c];
      a !== 0 && (i = i * s[a] % r);
    }
    return i;
  }
  function q(e, t, r) {
    if (r <= T) throw new Error("pow2: expected modulus > 1, got " + r);
    if (t < _) throw new Error("pow2: expected non-negative exponent, got " + t);
    let n = e;
    for (; t-- > _; ) n *= n, n %= r;
    return n;
  }
  function Ae(e, t) {
    if (e === _) throw new Error("invert: expected non-zero number");
    if (t <= T) throw new Error("invert: expected modulus > 1, got " + t);
    let r = C(e, t), n = t, o = _, s = T;
    for (; r !== _; ) {
      let c = n / r, a = n - r * c, f = o - s * c;
      n = r, r = a, o = s, s = f;
    }
    if (n !== T) throw new Error("invert: does not exist");
    return C(o, t);
  }
  function Jt(e, t, r) {
    let n = e;
    if (!n.eql(n.sqr(t), r)) throw new Error("Cannot find square root");
  }
  function te(e, t) {
    if ((e & T) === _) throw new Error(t + ": expected odd modulus, got " + e);
  }
  function Ue(e, t) {
    let r = e, n = (r.ORDER + T) / Qt, o = r.pow(t, n);
    return Jt(r, o, t), o;
  }
  function Sn(e, t) {
    let r = e, n = (r.ORDER - He) / Le, o = r.mul(t, X), s = r.pow(o, n), i = r.mul(t, s), c = r.mul(r.mul(i, X), s), a = r.mul(i, r.sub(c, r.ONE));
    return Jt(r, a, t), a;
  }
  function vn(e) {
    let t = st(e), r = Ne(e), n = r(t, t.neg(t.ONE)), o = r(t, n), s = r(t, t.neg(n)), i = (e + yn) / De;
    return (c, a) => {
      let f = c, d = f.pow(a, i), b = f.mul(d, n), x = f.mul(d, o), y = f.mul(d, s), S = f.eql(f.sqr(b), a), O = f.eql(f.sqr(x), a);
      d = f.cmov(d, b, S), b = f.cmov(y, x, O);
      let A = f.eql(f.sqr(b), a), U = f.cmov(d, b, A);
      return Jt(f, U, a), U;
    };
  }
  function Ne(e) {
    if (e < _e) throw new Error("sqrt is not defined for small field");
    te(e, "tonelliShanks");
    let t = e - T, r = 0;
    for (; t % X === _; ) t /= X, r++;
    let n = X, o = st(e);
    for (; Fe(o, n) === 1; ) if (n++ > 1e3) throw new Error("Cannot find square root: probably non-prime P");
    if (r === 1) return Ue;
    let s = o.pow(n, t), i = (t + T) / X;
    return function(a, f) {
      let d = a;
      if (d.is0(f)) return f;
      if (Fe(d, f) !== 1) throw new Error("Cannot find square root");
      let b = r, x = d.mul(d.ONE, s), y = d.pow(f, t), S = d.pow(f, i);
      for (; !d.eql(y, d.ONE); ) {
        if (d.is0(y)) throw new Error("Cannot find square root: probably non-prime P");
        let O = 1, A = d.sqr(y);
        for (; !d.eql(A, d.ONE); ) if (O++, A = d.sqr(A), O === b) throw new Error("Cannot find square root");
        let U = T << BigInt(b - O - 1), Q = d.pow(x, U);
        b = O, x = d.sqr(Q), y = d.mul(y, x), S = d.mul(S, Q);
      }
      return S;
    };
  }
  function Rn(e) {
    return te(e, "Fp.sqrt"), e % Qt === _e ? Ue : e % Le === He ? Sn : e % De === wn ? vn(e) : Ne(e);
  }
  var On = ["create", "isValid", "is0", "neg", "inv", "sqrt", "sqr", "eql", "add", "sub", "mul", "pow", "div", "addN", "subN", "mulN", "sqrN"];
  function ot(e) {
    if (Y(e, "field"), typeof e.ORDER != "bigint") throw new TypeError('param "ORDER" is invalid: expected bigint, got ' + typeof e.ORDER);
    Bt(e.BYTES, "BYTES"), Bt(e.BITS, "BITS");
    for (let t of On) G(e[t], "field." + t);
    if (e.BYTES < 1 || e.BITS < 1) throw new Error("invalid field: expected BYTES/BITS > 0");
    if (e.ORDER <= T) throw new Error("invalid field: expected ORDER > 1, got " + e.ORDER);
    return e;
  }
  function ee(e, t, r = false) {
    ot(e), mt(t, "nums"), K(r, "passZero");
    let n = e, o = new Array(t.length).fill(r ? n.ZERO : void 0), s = t.reduce((c, a, f) => n.is0(a) ? c : (o[f] = c, n.mul(c, a)), n.ONE), i = n.inv(s);
    return t.reduceRight((c, a, f) => n.is0(a) ? c : (o[f] = n.mul(c, o[f]), n.mul(c, a)), i), o;
  }
  function Fe(e, t) {
    ot(e);
    let r = e;
    te(r.ORDER, "FpLegendre");
    let n = (r.ORDER - T) / X, o = r.pow(t, n), s = r.eql(o, r.ONE), i = r.eql(o, r.ZERO), c = r.eql(o, r.neg(r.ONE));
    if (!s && !i && !c) throw new Error("invalid Legendre symbol result");
    return s ? 1 : i ? 0 : -1;
  }
  function Tn(e, t) {
    if (t !== void 0 && Kt(t), e <= _) throw new Error("invalid n length: expected positive n, got " + e);
    if (t !== void 0 && t < 1) throw new Error("invalid n length: expected positive bit length, got " + t);
    let r = rt(e);
    if (t !== void 0 && t < r) throw new Error(`invalid n length: expected nBitLength (${t}) >= bitLen(n) (${r})`);
    let n = t !== void 0 ? t : r, o = Math.ceil(n / 8);
    return { nBitLength: n, nByteLength: o };
  }
  var Ie = /* @__PURE__ */ new WeakMap(), Ot = class {
    constructor(t, r = {}) {
      p(this, "ORDER");
      p(this, "BITS");
      p(this, "BYTES");
      p(this, "isLE");
      p(this, "ZERO", _);
      p(this, "ONE", T);
      p(this, "_lengths");
      p(this, "_mod");
      if (t <= T) throw new Error("invalid field: expected ORDER > 1, got " + t);
      let n;
      this.isLE = false, r != null && typeof r == "object" && (typeof r.BITS == "number" && (n = r.BITS), typeof r.sqrt == "function" && Object.defineProperty(this, "sqrt", { value: r.sqrt, enumerable: true }), typeof r.isLE == "boolean" && (this.isLE = r.isLE), r.allowedLengths && (this._lengths = Object.freeze(r.allowedLengths.slice())), typeof r.modFromBytes == "boolean" && (this._mod = r.modFromBytes));
      let { nBitLength: o, nByteLength: s } = Tn(t, n);
      if (s > 2048) throw new Error("invalid field: expected ORDER of <= 2048 bytes");
      this.ORDER = t, this.BITS = o, this.BYTES = s, Object.freeze(this);
    }
    create(t) {
      return C(t, this.ORDER);
    }
    isValid(t) {
      if (typeof t != "bigint") throw new TypeError("invalid field element: expected bigint, got " + typeof t);
      return _ <= t && t < this.ORDER;
    }
    is0(t) {
      return t === _;
    }
    isValidNot0(t) {
      return !this.is0(t) && this.isValid(t);
    }
    isOdd(t) {
      return (t & T) === T;
    }
    neg(t) {
      return C(-t, this.ORDER);
    }
    eql(t, r) {
      return t === r;
    }
    sqr(t) {
      return C(t * t, this.ORDER);
    }
    add(t, r) {
      return C(t + r, this.ORDER);
    }
    sub(t, r) {
      return C(t - r, this.ORDER);
    }
    mul(t, r) {
      return C(t * r, this.ORDER);
    }
    pow(t, r) {
      return Bn(t, r, this.ORDER);
    }
    div(t, r) {
      return C(t * Ae(r, this.ORDER), this.ORDER);
    }
    sqrN(t) {
      return t * t;
    }
    addN(t, r) {
      return t + r;
    }
    subN(t, r) {
      return t - r;
    }
    mulN(t, r) {
      return t * r;
    }
    inv(t) {
      return Ae(t, this.ORDER);
    }
    sqrt(t) {
      let r = Ie.get(this);
      return r || Ie.set(this, r = Rn(this.ORDER)), r(this, t);
    }
    toBytes(t) {
      return this.isLE ? Vt(t, this.BYTES) : St(t, this.BYTES);
    }
    fromBytes(t, r = false) {
      D(t);
      let { _lengths: n, BYTES: o, isLE: s, ORDER: i, _mod: c } = this;
      if (n) {
        if (t.length < 1 || !n.includes(t.length) || t.length > o) throw new Error("Field.fromBytes: expected " + n + " bytes, got " + t.length);
        let f = new Uint8Array(o);
        f.set(t, s ? 0 : f.length - t.length), t = f;
      }
      if (t.length !== o) throw new Error("Field.fromBytes: expected " + o + " bytes, got " + t.length);
      let a = s ? Wt(t) : W(t);
      if (c && (a = C(a, i)), !r && !this.isValid(a)) throw new Error("invalid field element: outside of range 0..ORDER");
      return a;
    }
    invertBatch(t) {
      return ee(this, t, true);
    }
    cmov(t, r, n) {
      return K(n, "condition"), n ? r : t;
    }
  };
  function st(e, t = {}) {
    return Object.freeze(Ot.prototype), new Ot(e, t);
  }
  function qe(e) {
    if (typeof e != "bigint") throw new Error("field order must be bigint");
    if (e <= T) throw new Error("field order must be greater than 1");
    let t = rt(e - T);
    return Math.ceil(t / 8);
  }
  function An(e) {
    let t = qe(e);
    return t + Math.ceil(t / 2);
  }
  function je(e, t, r = false) {
    D(e);
    let n = e.length, o = qe(t), s = Math.max(An(t), 16);
    if (n < s || n > 1024) throw new Error("expected " + s + "-1024 bytes of input, got " + n);
    let i = r ? Wt(e) : W(e), c = C(i, t - T) + T;
    return r ? Vt(c, o) : St(c, o);
  }
  var oe = BigInt(0), lt = BigInt(1), Fn = BigInt(4), ne = 16, ke = 128, In = 5, Ce = 2 ** 31;
  function At(e) {
    let t = e;
    if (typeof t != "function") throw new TypeError('"Point" expected constructor, got type=' + typeof e);
    G(t.fromAffine, "Point.fromAffine"), G(t.fromBytes, "Point.fromBytes"), G(t.fromHex, "Point.fromHex"), Y(t.BASE, "Point.BASE"), Y(t.ZERO, "Point.ZERO"), ot(t.Fp), ot(t.Fn);
  }
  function Ze(e, t) {
    At(e), $e(t, e);
    let r = ee(e.Fp, t.map((n) => n.Z));
    return t.map((n, o) => e.fromAffine(n.toAffine(r[o])));
  }
  function _n(e, t, r = 1) {
    if (!Number.isSafeInteger(e) || e < r || e > t) throw new Error("invalid window size, expected [" + r + ".." + t + "], got W=" + e);
  }
  function Hn(e, t) {
    let r = e * (4 * t + 128);
    if (r > Ce) throw new Error("invalid window size: table would need ~" + Math.ceil(r / 2 ** 20) + " MiB, max " + Ce / 2 ** 20 + " MiB");
  }
  function Pe(e, t) {
    if (e !== void 0) {
      G(e, "randomBytes");
      try {
        let r = e(t);
        if (!Et(r) || r.length !== t) return;
      } catch {
        return;
      }
      return e;
    }
  }
  function $e(e, t) {
    mt(e, "points"), e.forEach((r, n) => {
      if (!(r instanceof t)) throw new Error("invalid point at index " + n);
    });
  }
  function Ln(e, t, r) {
    if (!Array.isArray(e)) throw new Error("array of scalars expected");
    e.forEach((n, o) => {
      if (!(r === void 0 ? t.isValid(n) : z(n) && n < r)) throw new Error("invalid scalar at index " + o);
    });
  }
  var Ye = /* @__PURE__ */ new WeakMap();
  function re(e) {
    return Ye.get(e) || 1;
  }
  function Dn(e, t) {
    let r = e.double(), n = [e];
    for (let o = 1; o < t; o++) n.push(n[o - 1].add(r));
    return n;
  }
  function Un(e, t) {
    let r = 2 ** t, n = r / 2, o = BigInt(r - 1), s = [];
    for (; e > oe; ) {
      let i = 0;
      e & lt && (i = Number(e & o), i >= n && (i -= r), e -= BigInt(i)), s.push(i), e >>= lt;
    }
    return s;
  }
  function Nn(e, t, r) {
    let n = 2 ** t, o = n / 2, s = BigInt(n - 1), i = BigInt(t), c = [];
    for (let a = 0; a < r; a++) {
      let f = Number(e & s);
      e >>= i, f > o && (f -= n, e += lt), c.push(f);
    }
    if (e !== oe) throw new Error("invalid wnaf");
    return c;
  }
  function qn(e, t, r) {
    let n = 0;
    for (let s of r) n = Math.max(n, s.length);
    let o = e;
    for (let s = n - 1; s >= 0; s--) {
      s !== n - 1 && (o = o.double());
      for (let i = 0; i < r.length; i++) {
        let c = r[i][s];
        if (c) {
          let a = t[i][Math.abs(c) - 1 >> 1];
          o = o.add(c < 0 ? a.negate() : a);
        }
      }
    }
    return o;
  }
  var Tt = class {
    constructor(t, r) {
      p(this, "Point");
      p(this, "BASE");
      p(this, "ZERO");
      p(this, "randomBytes");
      p(this, "wnafPrecomputes", /* @__PURE__ */ new WeakMap());
      p(this, "baseCanBeBlinded");
      p(this, "bits");
      At(t), this.randomBytes = Pe(r, ne), this.Point = t, this.BASE = t.BASE, this.ZERO = t.ZERO, this.bits = t.Fn.BITS;
    }
    buildWnafTable(t, r, n) {
      let o = Math.ceil(n / r) + 1, s = 2 ** (r - 1), i = [], c = t;
      for (let a = 0; a < o; a++) {
        let f = c;
        for (let d = 0; d < s; d++) i.push(f), f = f.add(c);
        c = i[i.length - 1].double();
      }
      return { W: r, bits: n, windows: o, comp: i };
    }
    wnafCachedCT(t, r) {
      let { W: n, windows: o, comp: s } = t, i = 2 ** (n - 1), c = Nn(r, n, o), a = this.ZERO, f = this.BASE;
      for (let d = 0; d < o; d++) {
        let b = c[d], x = d * i, y = Math.abs(b) - 1, S = s[x];
        for (let A = 1; A < i; A++) S = A === y ? s[x + A] : S;
        let O = S.negate();
        b === 0 ? f = f.add(s[x]) : a = a.add(b < 0 ? O : S);
      }
      return { p: a, f };
    }
    getWnafPrecomputes(t, r, n, o) {
      let s = this.wnafPrecomputes.get(r), i = s?.find((c) => c.W === t && c.bits === n);
      return i || (i = this.buildWnafTable(r, t, n), typeof o == "function" && (i = { ...i, comp: o(i.comp) }), s || (s = [], this.wnafPrecomputes.set(r, s)), s.push(i)), i;
    }
    assertPoint(t) {
      if (!(t instanceof this.Point)) throw new TypeError('"point" expected Point instance, got type=' + typeof t);
    }
    validateMulInput(t, r) {
      if (this.assertPoint(t), !Xt(r, lt, this.Point.Fn.ORDER)) throw new Error("invalid scalar");
    }
    runCT(t, r, n, o) {
      let s = re(t);
      return s === 1 ? this.fixedWindowCT(t, r, n) : this.wnafCachedCT(this.getWnafPrecomputes(s, t, n, o), r);
    }
    mulCT(t, r, n) {
      return this.validateMulInput(t, r), this.runCT(t, r, this.bits, n);
    }
    mulCTBlinded(t, r, n) {
      if (this.validateMulInput(t, r), this.randomBytes === void 0) throw new Error("randomBytes is required for scalar blinding");
      let o = this.Point.Fn.BITS + ke, s = this.randomBytes(ne);
      if (!Et(s) || s.length !== ne) throw new Error("randomBytes returned invalid byte array");
      s[0] = s[0] & 63 | 128;
      let i = r + W(s) * this.Point.Fn.ORDER;
      return this.runCT(t, i, o, n);
    }
    fixedWindowCT(t, r, n) {
      let o = In, s = 1 << o, i = vt(o), c = new Array(s);
      c[0] = this.ZERO;
      for (let d = 1; d < s; d++) c[d] = c[d - 1].add(t);
      let a = Math.ceil(n / o), f = this.ZERO;
      for (let d = a - 1; d >= 0; d--) {
        if (d !== a - 1) for (let y = 0; y < o; y++) f = f.double();
        let b = Number(r >> BigInt(d * o) & i), x = c[0];
        for (let y = 1; y < s; y++) x = y === b ? c[y] : x;
        f = f.add(x);
      }
      return { p: f, f };
    }
    shouldBlind(t, r) {
      return this.randomBytes === void 0 ? false : r === lt ? true : t !== this.BASE ? false : (this.baseCanBeBlinded === void 0 && (this.baseCanBeBlinded = this.mulUnsafe(this.BASE, this.Point.Fn.ORDER).is0()), this.baseCanBeBlinded);
    }
    mulSecret(t, r, n, o) {
      return this.shouldBlind(t, n) ? this.mulCTBlinded(t, r, o) : this.mulCT(t, r, o);
    }
    mulUnsafe(t, r, n) {
      if (this.assertPoint(t), !z(r)) throw new Error("invalid scalar");
      let o = re(t);
      if (o === 1 || r >= this.Point.Fn.ORDER) return Ft(this.Point, [t], [r], true);
      let s = this.getWnafPrecomputes(o, t, this.bits, n);
      return this.wnafCachedCT(s, r).p;
    }
    setWindowSize(t, r) {
      this.assertPoint(t), _n(r, this.bits);
      let n = Math.ceil((this.bits + ke) / r) + 1;
      Hn(n * 2 ** (r - 1), this.Point.Fp.BYTES), Ye.set(t, r), this.wnafPrecomputes.delete(t);
    }
    hasWindowSize(t) {
      return re(t) !== 1;
    }
  };
  function Ft(e, t, r, n = false) {
    if (At(e), $e(t, e), K(n, "allowOversized"), Ln(r, e.Fn, n ? e.Fn.ORDER ** Fn : void 0), t.length !== r.length) throw new Error("arrays of points and scalars must have equal length");
    let o = t.map((i) => Dn(i, 4)), s = r.map((i) => Un(i, 4));
    return qn(e.ZERO, o, s);
  }
  function Me(e, t, r) {
    if (t) {
      if (t.ORDER !== e) throw new Error("Field.ORDER must match order: Fp == p, Fn == n");
      return ot(t), t;
    } else return st(e, { isLE: r });
  }
  function ze(e, t, r = {}, n) {
    if (e !== "weierstrass" && e !== "edwards") throw new Error('expected curve type "weierstrass" or "edwards"');
    if (n === void 0 && (n = e === "edwards"), !t || typeof t != "object") throw new Error(`expected valid ${e} CURVE object`);
    Rt(r);
    for (let a of ["p", "n", "h"]) {
      let f = t[a];
      if (!(z(f) && f !== oe)) throw new Error(`CURVE.${a} must be positive bigint`);
    }
    let o = Me(t.p, r.Fp, n), s = Me(t.n, r.Fn, n), c = ["Gx", "Gy", "a", e === "weierstrass" ? "b" : "d"];
    for (let a of c) if (!o.isValid(t[a])) throw new Error(`CURVE.${a} must be valid field element of CURVE.Fp`);
    return t = Object.freeze(Object.assign({}, t)), { CURVE: t, Fp: o, Fn: s };
  }
  function se(e, t) {
    return function(n) {
      let o = e(n);
      return { secretKey: o, publicKey: t(o) };
    };
  }
  var Ke = (e, t) => (e + (e >= 0 ? t : -t) / kn) / t;
  function jn(e, t, r) {
    Te("scalar", e, it, r);
    let [[n, o], [s, i]] = t, c = Ke(i * e, r), a = Ke(-o * e, r), f = e - c * n - a * s, d = -c * o - a * i, b = f < it, x = d < it;
    b && (f = -f), x && (d = -d);
    let y = vt(Math.ceil(rt(r) / 2)) + ht;
    if (f < it || f >= y || d < it || d >= y) throw new Error("splitScalar (endomorphism): failed for k");
    return { k1neg: b, k1: f, k2neg: x, k2: d };
  }
  var it = BigInt(0), ht = BigInt(1), kn = BigInt(2), ie = BigInt(3), Cn = BigInt(4);
  function We(e, t = {}) {
    let r = ze("weierstrass", e, t), n = r.Fp, o = r.Fn, s = r.CURVE, { h: i, n: c } = s;
    Rt(t, {}, { allowInfinityPoint: "boolean", clearCofactor: "function", isTorsionFree: "function", fromBytes: "function", toBytes: "function", endo: "object", randomBytes: "function" });
    let { endo: a, allowInfinityPoint: f, clearCofactor: d, isTorsionFree: b, fromBytes: x, toBytes: y } = t, S = t.randomBytes === void 0 ? ve : t.randomBytes;
    if (a && (!n.is0(s.a) || typeof a.beta != "bigint" || !Array.isArray(a.basises))) throw new Error('invalid endo: expected "beta": bigint and "basises": array');
    let O = a ? { beta: a.beta, basises: a.basises.map((v) => [...v]) } : void 0, A = Zn(n, o);
    function U() {
      if (!n.isOdd) throw new Error("compression is not supported: Field does not have .isOdd()");
    }
    function Q(v, u, l) {
      if (u.is0()) {
        if (!f) throw new Error("bad point: ZERO");
        return Uint8Array.of(0);
      }
      let { x: h, y: w } = u.toAffine(), m = n.toBytes(h);
      if (K(l, "isCompressed"), l) {
        U();
        let g = !n.isOdd(w);
        return nt(Mn(g), m);
      } else return nt(Uint8Array.of(4), m, n.toBytes(w));
    }
    function Lt(v) {
      D(v, void 0, "Point");
      let { publicKey: u, publicKeyUncompressed: l } = A, h = v.length, w = v[0], m = v.subarray(1);
      if (f && h === 1 && w === 0) return { x: n.ZERO, y: n.ZERO };
      if (h === u && (w === 2 || w === 3)) {
        let g = n.fromBytes(m);
        if (!n.isValid(g)) throw new Error("bad point: is not on curve, wrong x");
        let B = fe(g), E;
        try {
          E = n.sqrt(B);
        } catch (H) {
          let N = H instanceof Error ? ": " + H.message : "";
          throw new Error("bad point: is not on curve, sqrt error" + N);
        }
        U();
        let I = n.isOdd(E);
        return (w & 1) === 1 !== I && (E = n.neg(E)), { x: g, y: E };
      } else if (h === l && w === 4) {
        let g = n.BYTES, B = n.fromBytes(m.subarray(0, g)), E = n.fromBytes(m.subarray(g, g * 2));
        if (!Nt(B, E)) throw new Error("bad point: is not on curve");
        return { x: B, y: E };
      } else throw new Error(`bad point: got length ${h}, expected compressed=${u} or uncompressed=${l}`);
    }
    let Dt = y === void 0 ? Q : y, Ut = x === void 0 ? Lt : x, V = n.mul(s.b, ie), J = n.is0(s.a) ? (v) => n.ZERO : (v) => n.mul(s.a, v);
    function fe(v) {
      let u = n.sqr(v), l = n.mul(u, v);
      return n.add(n.add(l, n.mul(v, s.a)), s.b);
    }
    function Nt(v, u) {
      let l = n.sqr(u), h = fe(v);
      return n.eql(l, h);
    }
    if (!Nt(s.Gx, s.Gy)) throw new Error("bad curve params: generator point");
    let on = n.mul(n.pow(s.a, ie), Cn), sn = n.mul(n.sqr(s.b), BigInt(27));
    if (n.is0(n.add(on, sn))) throw new Error("bad curve params: a or b");
    function qt(v, u, l = false) {
      if (!n.isValid(u) || l && n.is0(u)) throw new Error(`bad point coordinate ${v}`);
      return typeof u == "object" && u !== null ? n.create(u) : u;
    }
    function pt(v) {
      if (!(v instanceof M)) throw new Error("Weierstrass Point expected");
    }
    function cn(v) {
      if (!O || !O.basises) throw new Error("no endo");
      return jn(v, O.basises, o.ORDER);
    }
    function jt(v, u, l, h) {
      if (!o.isValid(h)) throw new RangeError("invalid scalar: out of range");
      if (O) {
        let { k1neg: w, k1: m, k2neg: g, k2: B } = cn(h), E = new M(n.mul(l.X, O.beta), l.Y, l.Z);
        v.push(w ? l.negate() : l, g ? E.negate() : E), u.push(m, B);
      } else v.push(l), u.push(h);
    }
    let ae = /* @__PURE__ */ new WeakSet(), F = class F2 {
      constructor(u, l, h) {
        p(this, "X");
        p(this, "Y");
        p(this, "Z");
        this.X = qt("x", u), this.Y = qt("y", l, true), this.Z = qt("z", h), Object.freeze(this);
      }
      static CURVE() {
        return s;
      }
      static fromAffine(u) {
        let { x: l, y: h } = u || {};
        if (!u || !n.isValid(l) || !n.isValid(h)) throw new Error("invalid affine point");
        if (u instanceof F2) throw new Error("projective point not allowed");
        return n.is0(l) && n.is0(h) ? F2.ZERO : new F2(l, h, n.ONE);
      }
      static fromBytes(u) {
        let l = F2.fromAffine(Ut(D(u, void 0, "point")));
        return l.assertValidity(), l;
      }
      static fromHex(u) {
        return F2.fromBytes(Se(u));
      }
      get x() {
        return this.toAffine().x;
      }
      get y() {
        return this.toAffine().y;
      }
      precompute(u = 6, l = true) {
        return tt.setWindowSize(this, u), l || this.multiply(ie), this;
      }
      assertValidity() {
        let u = this;
        if (u.is0()) {
          if (f && n.is0(u.X) && n.eql(u.Y, n.ONE) && n.is0(u.Z)) return;
          throw new Error("bad point: ZERO");
        }
        if (ae.has(u)) return;
        let { x: l, y: h } = u.toAffine();
        if (!n.isValid(l) || !n.isValid(h)) throw new Error("bad point: x or y not field elements");
        if (!Nt(l, h)) throw new Error("bad point: equation left != right");
        if (!u.isTorsionFree()) throw new Error("bad point: not in prime-order subgroup");
        ae.add(u);
      }
      hasEvenY() {
        let { y: u } = this.toAffine();
        if (!n.isOdd) throw new Error("Field doesn't support isOdd");
        return !n.isOdd(u);
      }
      equals(u) {
        pt(u);
        let { X: l, Y: h, Z: w } = this, { X: m, Y: g, Z: B } = u, E = n.eql(n.mul(l, B), n.mul(m, w)), I = n.eql(n.mul(h, B), n.mul(g, w));
        return E && I;
      }
      negate() {
        return new F2(this.X, n.neg(this.Y), this.Z);
      }
      double() {
        let { X: u, Y: l, Z: h } = this, w = n.ZERO, m = n.ZERO, g = n.ZERO, B = n.mul(u, u), E = n.mul(l, l), I = n.mul(h, h), R = n.mul(u, l);
        return R = n.add(R, R), g = n.mul(u, h), g = n.add(g, g), w = J(g), m = n.mul(V, I), m = n.add(w, m), w = n.sub(E, m), m = n.add(E, m), m = n.mul(w, m), w = n.mul(R, w), g = n.mul(V, g), I = J(I), R = n.sub(B, I), R = J(R), R = n.add(R, g), g = n.add(B, B), B = n.add(g, B), B = n.add(B, I), B = n.mul(B, R), m = n.add(m, B), I = n.mul(l, h), I = n.add(I, I), B = n.mul(I, R), w = n.sub(w, B), g = n.mul(I, E), g = n.add(g, g), g = n.add(g, g), new F2(w, m, g);
      }
      add(u) {
        pt(u);
        let { X: l, Y: h, Z: w } = this, { X: m, Y: g, Z: B } = u, E = n.ZERO, I = n.ZERO, R = n.ZERO, H = n.mul(l, m), N = n.mul(h, g), j = n.mul(w, B), et = n.add(l, h), L = n.add(m, g);
        et = n.mul(et, L), L = n.add(H, N), et = n.sub(et, L), L = n.add(l, w);
        let Z = n.add(m, B);
        return L = n.mul(L, Z), Z = n.add(H, j), L = n.sub(L, Z), Z = n.add(h, w), E = n.add(g, B), Z = n.mul(Z, E), E = n.add(N, j), Z = n.sub(Z, E), R = J(L), E = n.mul(V, j), R = n.add(E, R), E = n.sub(N, R), R = n.add(N, R), I = n.mul(E, R), N = n.add(H, H), N = n.add(N, H), j = J(j), L = n.mul(V, L), N = n.add(N, j), j = n.sub(H, j), j = J(j), L = n.add(L, j), H = n.mul(N, L), I = n.add(I, H), H = n.mul(Z, L), E = n.mul(et, E), E = n.sub(E, H), H = n.mul(et, N), R = n.mul(Z, R), R = n.add(R, H), new F2(E, I, R);
      }
      subtract(u) {
        return pt(u), this.add(u.negate());
      }
      is0() {
        return this.equals(F2.ZERO);
      }
      multiply(u) {
        if (!o.isValidNot0(u)) throw new RangeError("invalid scalar: out of range");
        let { p: l, f: h } = tt.mulSecret(this, u, i, kt);
        return kt([l, h])[0];
      }
      multiplyUnsafe(u) {
        let l = this, h = u;
        if (!o.isValid(h)) throw new RangeError("invalid scalar: out of range");
        if (h === it || l.is0()) return F2.ZERO;
        if (h === ht) return l;
        if (tt.hasWindowSize(this)) return tt.mulUnsafe(l, h, kt);
        let w = [], m = [];
        return jt(w, m, l, h), Ft(F2, w, m);
      }
      mulAddUnsafe(u, l, h) {
        pt(l);
        let w = [], m = [];
        return jt(w, m, this, u), jt(w, m, l, h), Ft(F2, w, m);
      }
      toAffine(u) {
        let l = this, h = u;
        if (h != null && !n.isValid(h)) throw new RangeError('"invertedZ" expected valid field element');
        let { X: w, Y: m, Z: g } = l;
        if (n.eql(g, n.ONE)) return { x: w, y: m };
        let B = l.is0();
        h == null && (h = B ? n.ONE : n.inv(g));
        let E = n.mul(w, h), I = n.mul(m, h), R = n.mul(g, h);
        if (B) return { x: n.ZERO, y: n.ZERO };
        if (!n.eql(R, n.ONE)) throw new Error("invZ was invalid");
        return { x: E, y: I };
      }
      isTorsionFree() {
        return i === ht ? true : b ? b(F2, this) : tt.mulUnsafe(this, c).is0();
      }
      clearCofactor() {
        return i === ht ? this : d ? d(F2, this) : this.multiplyUnsafe(i);
      }
      isSmallOrder() {
        return i === ht ? this.is0() : this.clearCofactor().is0();
      }
      toBytes(u = true) {
        return K(u, "isCompressed"), this.assertValidity(), Dt(F2, this, u);
      }
      toHex(u = true) {
        return Be(this.toBytes(u));
      }
      toString() {
        return `<Point ${this.is0() ? "ZERO" : this.toHex()}>`;
      }
    };
    p(F, "BASE", new F(s.Gx, s.Gy, n.ONE)), p(F, "ZERO", new F(n.ZERO, n.ONE, n.ZERO)), p(F, "Fp", n), p(F, "Fn", o);
    let M = F, kt = (v) => Ze(M, v), tt = new Tt(M, S);
    return tt.bits >= 6 && M.BASE.precompute(6), Object.freeze(M.prototype), Object.freeze(M), M;
  }
  function Mn(e) {
    return Uint8Array.of(e ? 2 : 3);
  }
  function Zn(e, t) {
    return { secretKey: t.BYTES, publicKey: 1 + e.BYTES, publicKeyUncompressed: 1 + 2 * e.BYTES, publicKeyHasPrefix: true, signature: 2 * t.BYTES };
  }
  var _t = { p: BigInt("0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2f"), n: BigInt("0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141"), h: BigInt(1), a: BigInt(0), b: BigInt(7), Gx: BigInt("0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798"), Gy: BigInt("0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8") }, Pn = { beta: BigInt("0x7ae96a2b657c07106e64479eac3434e99cf0497512f58995c1396c28719501ee"), basises: [[BigInt("0x3086d221a7d46bcde86c90e49284eb15"), -BigInt("0xe4437ed6010e88286f547fa90abfe4c3")], [BigInt("0x114ca50f7a8e2f3f657c1108d9d44cfd8"), BigInt("0x3086d221a7d46bcde86c90e49284eb15")]] }, $n = BigInt(0), Ve = BigInt(2);
  function Yn(e) {
    let t = _t.p, r = BigInt(3), n = BigInt(6), o = BigInt(11), s = BigInt(22), i = BigInt(23), c = BigInt(44), a = BigInt(88), f = e * e * e % t, d = f * f * e % t, b = q(d, r, t) * d % t, x = q(b, r, t) * d % t, y = q(x, Ve, t) * f % t, S = q(y, o, t) * y % t, O = q(S, s, t) * S % t, A = q(O, c, t) * O % t, U = q(A, a, t) * A % t, Q = q(U, c, t) * O % t, Lt = q(Q, r, t) * d % t, Dt = q(Lt, i, t) * S % t, Ut = q(Dt, n, t) * f % t, V = q(Ut, Ve, t);
    if (!ft.eql(ft.sqr(V), e)) throw new Error("Cannot find square root");
    return V;
  }
  var ft = st(_t.p, { sqrt: Yn }), at = We(_t, { Fp: ft, endo: Pn });
  var Ge = /* @__PURE__ */ Object.create(null);
  function It(e, ...t) {
    let r = Ge[e];
    if (r === void 0) {
      let n = zt(Oe(e));
      r = nt(n, n), Ge[e] = r;
    }
    return zt(nt(r, ...t));
  }
  var Qe = (e) => e.toBytes(true).slice(1), Je = ({ x: e }) => ft.toBytes(e), Ht = (e) => !ft.isOdd(e);
  function tn(e) {
    let { Fn: t, BASE: r } = at, n = t.fromBytes(D(e, 32, "secretKey")), s = r.multiply(n).toAffine();
    return { scalar: Ht(s.y) ? n : t.neg(n), bytes: Je(s) };
  }
  function en(e) {
    let t = ft;
    if (!t.isValidNot0(e)) throw new Error("invalid x: Fail if x ≥ p");
    let r = t.sqr(e), n = t.add(t.mulN(r, e), BigInt(7)), o = t.sqrt(n);
    Ht(o) || (o = t.neg(o));
    let s = at.fromAffine({ x: e, y: o });
    return s.assertValidity(), s;
  }
  var ct = W;
  function nn(...e) {
    return at.Fn.create(ct(It("BIP0340/challenge", ...e)));
  }
  function Xe(e) {
    return tn(e).bytes;
  }
  function zn(e, t, r = ut(32)) {
    let { Fn: n, BASE: o } = at, s = Gt(D(e, void 0, "message")), { bytes: i, scalar: c } = tn(t), a = D(r, 32, "auxRand"), f = n.toBytes(c ^ ct(It("BIP0340/aux", a))), d = It("BIP0340/nonce", f, i, s), b = n.create(ct(d));
    if (b === $n) throw new Error("sign failed: k is zero");
    let y = o.multiply(b).toAffine(), S = Ht(y.y) ? b : n.neg(b), O = Je(y), A = nn(O, i, s), U = new Uint8Array(64);
    if (U.set(O, 0), U.set(n.toBytes(n.create(S + A * c)), 32), !rn(U, s, i)) throw new Error("sign: Invalid signature produced");
    return U;
  }
  function rn(e, t, r) {
    let { Fp: n, Fn: o, BASE: s } = at, i = D(e, 64, "signature"), c = D(t, void 0, "message"), a = D(r, 32, "publicKey");
    try {
      let f = en(ct(a)), d = i.subarray(0, 32), b = ct(d);
      if (!n.isValidNot0(b)) return false;
      let x = ct(i.subarray(32, 64));
      if (!o.isValidNot0(x)) return false;
      let y = nn(d, Qe(f), c), S = s.mulAddUnsafe(x, f, o.neg(y)), { x: O, y: A } = S.toAffine();
      return !(S.is0() || !Ht(A) || !n.eql(O, b));
    } catch {
      return false;
    }
  }
  var ce = (() => {
    let r = (n) => (n = n === void 0 ? ut(48) : n, je(D(n, 48, "seed"), _t.n));
    return Object.freeze({ keygen: se(r, Xe), getPublicKey: Xe, sign: zn, verify: rn, Point: at, utils: Object.freeze({ randomSecretKey: r, taggedHash: It, lift_x: en, pointToBytes: Qe }), lengths: Object.freeze({ secretKey: 32, publicKey: 32, publicKeyHasPrefix: false, signature: 64, seed: 48 }) });
  })();
  window.NeshSchnorr = { pub: (e) => ce.getPublicKey(e), sign: (e, t) => ce.sign(e, t) };
})();
