var qrcode = (function() {
  var t = function(t2, r2) {
    var e2 = t2, n2 = g[r2], o2 = null, i2 = 0, a2 = null, u2 = [], f2 = {}, c2 = function(t3, r3) {
      o2 = (function(t4) {
        for (var r4 = new Array(t4), e3 = 0; e3 < t4; e3 += 1) {
          r4[e3] = new Array(t4);
          for (var n3 = 0; n3 < t4; n3 += 1) r4[e3][n3] = null;
        }
        return r4;
      })(i2 = 4 * e2 + 17), l2(0, 0), l2(i2 - 7, 0), l2(0, i2 - 7), s2(), h2(), d2(t3, r3), e2 >= 7 && v2(t3), null == a2 && (a2 = p2(e2, n2, u2)), w2(a2, r3);
    }, l2 = function(t3, r3) {
      for (var e3 = -1; e3 <= 7; e3 += 1) if (!(t3 + e3 <= -1 || i2 <= t3 + e3)) for (var n3 = -1; n3 <= 7; n3 += 1) r3 + n3 <= -1 || i2 <= r3 + n3 || (o2[t3 + e3][r3 + n3] = 0 <= e3 && e3 <= 6 && (0 == n3 || 6 == n3) || 0 <= n3 && n3 <= 6 && (0 == e3 || 6 == e3) || 2 <= e3 && e3 <= 4 && 2 <= n3 && n3 <= 4);
    }, h2 = function() {
      for (var t3 = 8; t3 < i2 - 8; t3 += 1) null == o2[t3][6] && (o2[t3][6] = t3 % 2 == 0);
      for (var r3 = 8; r3 < i2 - 8; r3 += 1) null == o2[6][r3] && (o2[6][r3] = r3 % 2 == 0);
    }, s2 = function() {
      for (var t3 = B.getPatternPosition(e2), r3 = 0; r3 < t3.length; r3 += 1) for (var n3 = 0; n3 < t3.length; n3 += 1) {
        var i3 = t3[r3], a3 = t3[n3];
        if (null == o2[i3][a3]) for (var u3 = -2; u3 <= 2; u3 += 1) for (var f3 = -2; f3 <= 2; f3 += 1) o2[i3 + u3][a3 + f3] = -2 == u3 || 2 == u3 || -2 == f3 || 2 == f3 || 0 == u3 && 0 == f3;
      }
    }, v2 = function(t3) {
      for (var r3 = B.getBCHTypeNumber(e2), n3 = 0; n3 < 18; n3 += 1) {
        var a3 = !t3 && 1 == (r3 >> n3 & 1);
        o2[Math.floor(n3 / 3)][n3 % 3 + i2 - 8 - 3] = a3;
      }
      for (n3 = 0; n3 < 18; n3 += 1) {
        a3 = !t3 && 1 == (r3 >> n3 & 1);
        o2[n3 % 3 + i2 - 8 - 3][Math.floor(n3 / 3)] = a3;
      }
    }, d2 = function(t3, r3) {
      for (var e3 = n2 << 3 | r3, a3 = B.getBCHTypeInfo(e3), u3 = 0; u3 < 15; u3 += 1) {
        var f3 = !t3 && 1 == (a3 >> u3 & 1);
        u3 < 6 ? o2[u3][8] = f3 : u3 < 8 ? o2[u3 + 1][8] = f3 : o2[i2 - 15 + u3][8] = f3;
      }
      for (u3 = 0; u3 < 15; u3 += 1) {
        f3 = !t3 && 1 == (a3 >> u3 & 1);
        u3 < 8 ? o2[8][i2 - u3 - 1] = f3 : u3 < 9 ? o2[8][15 - u3 - 1 + 1] = f3 : o2[8][15 - u3 - 1] = f3;
      }
      o2[i2 - 8][8] = !t3;
    }, w2 = function(t3, r3) {
      for (var e3 = -1, n3 = i2 - 1, a3 = 7, u3 = 0, f3 = B.getMaskFunction(r3), c3 = i2 - 1; c3 > 0; c3 -= 2) for (6 == c3 && (c3 -= 1); ; ) {
        for (var g2 = 0; g2 < 2; g2 += 1) if (null == o2[n3][c3 - g2]) {
          var l3 = false;
          u3 < t3.length && (l3 = 1 == (t3[u3] >>> a3 & 1)), f3(n3, c3 - g2) && (l3 = !l3), o2[n3][c3 - g2] = l3, -1 == (a3 -= 1) && (u3 += 1, a3 = 7);
        }
        if ((n3 += e3) < 0 || i2 <= n3) {
          n3 -= e3, e3 = -e3;
          break;
        }
      }
    }, p2 = function(t3, r3, e3) {
      for (var n3 = A.getRSBlocks(t3, r3), o3 = b(), i3 = 0; i3 < e3.length; i3 += 1) {
        var a3 = e3[i3];
        o3.put(a3.getMode(), 4), o3.put(a3.getLength(), B.getLengthInBits(a3.getMode(), t3)), a3.write(o3);
      }
      var u3 = 0;
      for (i3 = 0; i3 < n3.length; i3 += 1) u3 += n3[i3].dataCount;
      if (o3.getLengthInBits() > 8 * u3) throw "code length overflow. (" + o3.getLengthInBits() + ">" + 8 * u3 + ")";
      for (o3.getLengthInBits() + 4 <= 8 * u3 && o3.put(0, 4); o3.getLengthInBits() % 8 != 0; ) o3.putBit(false);
      for (; !(o3.getLengthInBits() >= 8 * u3 || (o3.put(236, 8), o3.getLengthInBits() >= 8 * u3)); ) o3.put(17, 8);
      return (function(t4, r4) {
        for (var e4 = 0, n4 = 0, o4 = 0, i4 = new Array(r4.length), a4 = new Array(r4.length), u4 = 0; u4 < r4.length; u4 += 1) {
          var f3 = r4[u4].dataCount, c3 = r4[u4].totalCount - f3;
          n4 = Math.max(n4, f3), o4 = Math.max(o4, c3), i4[u4] = new Array(f3);
          for (var g2 = 0; g2 < i4[u4].length; g2 += 1) i4[u4][g2] = 255 & t4.getBuffer()[g2 + e4];
          e4 += f3;
          var l3 = B.getErrorCorrectPolynomial(c3), h3 = k(i4[u4], l3.getLength() - 1).mod(l3);
          for (a4[u4] = new Array(l3.getLength() - 1), g2 = 0; g2 < a4[u4].length; g2 += 1) {
            var s3 = g2 + h3.getLength() - a4[u4].length;
            a4[u4][g2] = s3 >= 0 ? h3.getAt(s3) : 0;
          }
        }
        var v3 = 0;
        for (g2 = 0; g2 < r4.length; g2 += 1) v3 += r4[g2].totalCount;
        var d3 = new Array(v3), w3 = 0;
        for (g2 = 0; g2 < n4; g2 += 1) for (u4 = 0; u4 < r4.length; u4 += 1) g2 < i4[u4].length && (d3[w3] = i4[u4][g2], w3 += 1);
        for (g2 = 0; g2 < o4; g2 += 1) for (u4 = 0; u4 < r4.length; u4 += 1) g2 < a4[u4].length && (d3[w3] = a4[u4][g2], w3 += 1);
        return d3;
      })(o3, n3);
    };
    f2.addData = function(t3, r3) {
      var e3 = null;
      switch (r3 = r3 || "Byte") {
        case "Numeric":
          e3 = M(t3);
          break;
        case "Alphanumeric":
          e3 = x(t3);
          break;
        case "Byte":
          e3 = m(t3);
          break;
        case "Kanji":
          e3 = L(t3);
          break;
        default:
          throw "mode:" + r3;
      }
      u2.push(e3), a2 = null;
    }, f2.isDark = function(t3, r3) {
      if (t3 < 0 || i2 <= t3 || r3 < 0 || i2 <= r3) throw t3 + "," + r3;
      return o2[t3][r3];
    }, f2.getModuleCount = function() {
      return i2;
    }, f2.make = function() {
      if (e2 < 1) {
        for (var t3 = 1; t3 < 40; t3++) {
          for (var r3 = A.getRSBlocks(t3, n2), o3 = b(), i3 = 0; i3 < u2.length; i3++) {
            var a3 = u2[i3];
            o3.put(a3.getMode(), 4), o3.put(a3.getLength(), B.getLengthInBits(a3.getMode(), t3)), a3.write(o3);
          }
          var g2 = 0;
          for (i3 = 0; i3 < r3.length; i3++) g2 += r3[i3].dataCount;
          if (o3.getLengthInBits() <= 8 * g2) break;
        }
        e2 = t3;
      }
      c2(false, (function() {
        for (var t4 = 0, r4 = 0, e3 = 0; e3 < 8; e3 += 1) {
          c2(true, e3);
          var n3 = B.getLostPoint(f2);
          (0 == e3 || t4 > n3) && (t4 = n3, r4 = e3);
        }
        return r4;
      })());
    }, f2.createTableTag = function(t3, r3) {
      t3 = t3 || 2;
      var e3 = "";
      e3 += '<table style="', e3 += " border-width: 0px; border-style: none;", e3 += " border-collapse: collapse;", e3 += " padding: 0px; margin: " + (r3 = void 0 === r3 ? 4 * t3 : r3) + "px;", e3 += '">', e3 += "<tbody>";
      for (var n3 = 0; n3 < f2.getModuleCount(); n3 += 1) {
        e3 += "<tr>";
        for (var o3 = 0; o3 < f2.getModuleCount(); o3 += 1) e3 += '<td style="', e3 += " border-width: 0px; border-style: none;", e3 += " border-collapse: collapse;", e3 += " padding: 0px; margin: 0px;", e3 += " width: " + t3 + "px;", e3 += " height: " + t3 + "px;", e3 += " background-color: ", e3 += f2.isDark(n3, o3) ? "#000000" : "#ffffff", e3 += ";", e3 += '"/>';
        e3 += "</tr>";
      }
      return e3 += "</tbody>", e3 += "</table>";
    }, f2.createSvgTag = function(t3, r3, e3, n3) {
      var o3 = {};
      "object" == typeof arguments[0] && (t3 = (o3 = arguments[0]).cellSize, r3 = o3.margin, e3 = o3.alt, n3 = o3.title), t3 = t3 || 2, r3 = void 0 === r3 ? 4 * t3 : r3, (e3 = "string" == typeof e3 ? { text: e3 } : e3 || {}).text = e3.text || null, e3.id = e3.text ? e3.id || "qrcode-description" : null, (n3 = "string" == typeof n3 ? { text: n3 } : n3 || {}).text = n3.text || null, n3.id = n3.text ? n3.id || "qrcode-title" : null;
      var i3, a3, u3, c3, g2 = f2.getModuleCount() * t3 + 2 * r3, l3 = "";
      for (c3 = "l" + t3 + ",0 0," + t3 + " -" + t3 + ",0 0,-" + t3 + "z ", l3 += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"', l3 += o3.scalable ? "" : ' width="' + g2 + 'px" height="' + g2 + 'px"', l3 += ' viewBox="0 0 ' + g2 + " " + g2 + '" ', l3 += ' preserveAspectRatio="xMinYMin meet"', l3 += n3.text || e3.text ? ' role="img" aria-labelledby="' + y2([n3.id, e3.id].join(" ").trim()) + '"' : "", l3 += ">", l3 += n3.text ? '<title id="' + y2(n3.id) + '">' + y2(n3.text) + "</title>" : "", l3 += e3.text ? '<description id="' + y2(e3.id) + '">' + y2(e3.text) + "</description>" : "", l3 += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>', l3 += '<path d="', a3 = 0; a3 < f2.getModuleCount(); a3 += 1) for (u3 = a3 * t3 + r3, i3 = 0; i3 < f2.getModuleCount(); i3 += 1) f2.isDark(a3, i3) && (l3 += "M" + (i3 * t3 + r3) + "," + u3 + c3);
      return l3 += '" stroke="transparent" fill="black"/>', l3 += "</svg>";
    }, f2.createDataURL = function(t3, r3) {
      t3 = t3 || 2, r3 = void 0 === r3 ? 4 * t3 : r3;
      var e3 = f2.getModuleCount() * t3 + 2 * r3, n3 = r3, o3 = e3 - r3;
      return I(e3, e3, function(r4, e4) {
        if (n3 <= r4 && r4 < o3 && n3 <= e4 && e4 < o3) {
          var i3 = Math.floor((r4 - n3) / t3), a3 = Math.floor((e4 - n3) / t3);
          return f2.isDark(a3, i3) ? 0 : 1;
        }
        return 1;
      });
    }, f2.createImgTag = function(t3, r3, e3) {
      t3 = t3 || 2, r3 = void 0 === r3 ? 4 * t3 : r3;
      var n3 = f2.getModuleCount() * t3 + 2 * r3, o3 = "";
      return o3 += "<img", o3 += ' src="', o3 += f2.createDataURL(t3, r3), o3 += '"', o3 += ' width="', o3 += n3, o3 += '"', o3 += ' height="', o3 += n3, o3 += '"', e3 && (o3 += ' alt="', o3 += y2(e3), o3 += '"'), o3 += "/>";
    };
    var y2 = function(t3) {
      for (var r3 = "", e3 = 0; e3 < t3.length; e3 += 1) {
        var n3 = t3.charAt(e3);
        switch (n3) {
          case "<":
            r3 += "&lt;";
            break;
          case ">":
            r3 += "&gt;";
            break;
          case "&":
            r3 += "&amp;";
            break;
          case '"':
            r3 += "&quot;";
            break;
          default:
            r3 += n3;
        }
      }
      return r3;
    };
    return f2.createASCII = function(t3, r3) {
      if ((t3 = t3 || 1) < 2) return (function(t4) {
        t4 = void 0 === t4 ? 2 : t4;
        var r4, e4, n4, o4, i4, a4 = 1 * f2.getModuleCount() + 2 * t4, u4 = t4, c4 = a4 - t4, g3 = { "\u2588\u2588": "\u2588", "\u2588 ": "\u2580", " \u2588": "\u2584", "  ": " " }, l4 = { "\u2588\u2588": "\u2580", "\u2588 ": "\u2580", " \u2588": " ", "  ": " " }, h4 = "";
        for (r4 = 0; r4 < a4; r4 += 2) {
          for (n4 = Math.floor((r4 - u4) / 1), o4 = Math.floor((r4 + 1 - u4) / 1), e4 = 0; e4 < a4; e4 += 1) i4 = "\u2588", u4 <= e4 && e4 < c4 && u4 <= r4 && r4 < c4 && f2.isDark(n4, Math.floor((e4 - u4) / 1)) && (i4 = " "), u4 <= e4 && e4 < c4 && u4 <= r4 + 1 && r4 + 1 < c4 && f2.isDark(o4, Math.floor((e4 - u4) / 1)) ? i4 += " " : i4 += "\u2588", h4 += t4 < 1 && r4 + 1 >= c4 ? l4[i4] : g3[i4];
          h4 += "\n";
        }
        return a4 % 2 && t4 > 0 ? h4.substring(0, h4.length - a4 - 1) + Array(a4 + 1).join("\u2580") : h4.substring(0, h4.length - 1);
      })(r3);
      t3 -= 1, r3 = void 0 === r3 ? 2 * t3 : r3;
      var e3, n3, o3, i3, a3 = f2.getModuleCount() * t3 + 2 * r3, u3 = r3, c3 = a3 - r3, g2 = Array(t3 + 1).join("\u2588\u2588"), l3 = Array(t3 + 1).join("  "), h3 = "", s3 = "";
      for (e3 = 0; e3 < a3; e3 += 1) {
        for (o3 = Math.floor((e3 - u3) / t3), s3 = "", n3 = 0; n3 < a3; n3 += 1) i3 = 1, u3 <= n3 && n3 < c3 && u3 <= e3 && e3 < c3 && f2.isDark(o3, Math.floor((n3 - u3) / t3)) && (i3 = 0), s3 += i3 ? g2 : l3;
        for (o3 = 0; o3 < t3; o3 += 1) h3 += s3 + "\n";
      }
      return h3.substring(0, h3.length - 1);
    }, f2.renderTo2dContext = function(t3, r3) {
      r3 = r3 || 2;
      for (var e3 = f2.getModuleCount(), n3 = 0; n3 < e3; n3++) for (var o3 = 0; o3 < e3; o3++) t3.fillStyle = f2.isDark(n3, o3) ? "black" : "white", t3.fillRect(o3 * r3, n3 * r3, r3, r3);
    }, f2;
  };
  t.stringToBytes = (t.stringToBytesFuncs = { default: function(t2) {
    for (var r2 = [], e2 = 0; e2 < t2.length; e2 += 1) {
      var n2 = t2.charCodeAt(e2);
      r2.push(255 & n2);
    }
    return r2;
  } }).default, t.createStringToBytes = function(t2, r2) {
    var e2 = (function() {
      for (var e3 = S(t2), n3 = function() {
        var t3 = e3.read();
        if (-1 == t3) throw "eof";
        return t3;
      }, o2 = 0, i2 = {}; ; ) {
        var a2 = e3.read();
        if (-1 == a2) break;
        var u2 = n3(), f2 = n3() << 8 | n3();
        i2[String.fromCharCode(a2 << 8 | u2)] = f2, o2 += 1;
      }
      if (o2 != r2) throw o2 + " != " + r2;
      return i2;
    })(), n2 = "?".charCodeAt(0);
    return function(t3) {
      for (var r3 = [], o2 = 0; o2 < t3.length; o2 += 1) {
        var i2 = t3.charCodeAt(o2);
        if (i2 < 128) r3.push(i2);
        else {
          var a2 = e2[t3.charAt(o2)];
          "number" == typeof a2 ? (255 & a2) == a2 ? r3.push(a2) : (r3.push(a2 >>> 8), r3.push(255 & a2)) : r3.push(n2);
        }
      }
      return r3;
    };
  };
  var r, e, n, o, i, a = 1, u = 2, f = 4, c = 8, g = { L: 1, M: 0, Q: 3, H: 2 }, l = 0, h = 1, s = 2, v = 3, d = 4, w = 5, p = 6, y = 7, B = (r = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70], [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82], [6, 30, 58, 86], [6, 34, 62, 90], [6, 28, 50, 72, 94], [6, 26, 50, 74, 98], [6, 30, 54, 78, 102], [6, 28, 54, 80, 106], [6, 32, 58, 84, 110], [6, 30, 58, 86, 114], [6, 34, 62, 90, 118], [6, 26, 50, 74, 98, 122], [6, 30, 54, 78, 102, 126], [6, 26, 52, 78, 104, 130], [6, 30, 56, 82, 108, 134], [6, 34, 60, 86, 112, 138], [6, 30, 58, 86, 114, 142], [6, 34, 62, 90, 118, 146], [6, 30, 54, 78, 102, 126, 150], [6, 24, 50, 76, 102, 128, 154], [6, 28, 54, 80, 106, 132, 158], [6, 32, 58, 84, 110, 136, 162], [6, 26, 54, 82, 110, 138, 166], [6, 30, 58, 86, 114, 142, 170]], e = 1335, n = 7973, i = function(t2) {
    for (var r2 = 0; 0 != t2; ) r2 += 1, t2 >>>= 1;
    return r2;
  }, (o = {}).getBCHTypeInfo = function(t2) {
    for (var r2 = t2 << 10; i(r2) - i(e) >= 0; ) r2 ^= e << i(r2) - i(e);
    return 21522 ^ (t2 << 10 | r2);
  }, o.getBCHTypeNumber = function(t2) {
    for (var r2 = t2 << 12; i(r2) - i(n) >= 0; ) r2 ^= n << i(r2) - i(n);
    return t2 << 12 | r2;
  }, o.getPatternPosition = function(t2) {
    return r[t2 - 1];
  }, o.getMaskFunction = function(t2) {
    switch (t2) {
      case l:
        return function(t3, r2) {
          return (t3 + r2) % 2 == 0;
        };
      case h:
        return function(t3, r2) {
          return t3 % 2 == 0;
        };
      case s:
        return function(t3, r2) {
          return r2 % 3 == 0;
        };
      case v:
        return function(t3, r2) {
          return (t3 + r2) % 3 == 0;
        };
      case d:
        return function(t3, r2) {
          return (Math.floor(t3 / 2) + Math.floor(r2 / 3)) % 2 == 0;
        };
      case w:
        return function(t3, r2) {
          return t3 * r2 % 2 + t3 * r2 % 3 == 0;
        };
      case p:
        return function(t3, r2) {
          return (t3 * r2 % 2 + t3 * r2 % 3) % 2 == 0;
        };
      case y:
        return function(t3, r2) {
          return (t3 * r2 % 3 + (t3 + r2) % 2) % 2 == 0;
        };
      default:
        throw "bad maskPattern:" + t2;
    }
  }, o.getErrorCorrectPolynomial = function(t2) {
    for (var r2 = k([1], 0), e2 = 0; e2 < t2; e2 += 1) r2 = r2.multiply(k([1, C.gexp(e2)], 0));
    return r2;
  }, o.getLengthInBits = function(t2, r2) {
    if (1 <= r2 && r2 < 10) switch (t2) {
      case a:
        return 10;
      case u:
        return 9;
      case f:
      case c:
        return 8;
      default:
        throw "mode:" + t2;
    }
    else if (r2 < 27) switch (t2) {
      case a:
        return 12;
      case u:
        return 11;
      case f:
        return 16;
      case c:
        return 10;
      default:
        throw "mode:" + t2;
    }
    else {
      if (!(r2 < 41)) throw "type:" + r2;
      switch (t2) {
        case a:
          return 14;
        case u:
          return 13;
        case f:
          return 16;
        case c:
          return 12;
        default:
          throw "mode:" + t2;
      }
    }
  }, o.getLostPoint = function(t2) {
    for (var r2 = t2.getModuleCount(), e2 = 0, n2 = 0; n2 < r2; n2 += 1) for (var o2 = 0; o2 < r2; o2 += 1) {
      for (var i2 = 0, a2 = t2.isDark(n2, o2), u2 = -1; u2 <= 1; u2 += 1) if (!(n2 + u2 < 0 || r2 <= n2 + u2)) for (var f2 = -1; f2 <= 1; f2 += 1) o2 + f2 < 0 || r2 <= o2 + f2 || 0 == u2 && 0 == f2 || a2 == t2.isDark(n2 + u2, o2 + f2) && (i2 += 1);
      i2 > 5 && (e2 += 3 + i2 - 5);
    }
    for (n2 = 0; n2 < r2 - 1; n2 += 1) for (o2 = 0; o2 < r2 - 1; o2 += 1) {
      var c2 = 0;
      t2.isDark(n2, o2) && (c2 += 1), t2.isDark(n2 + 1, o2) && (c2 += 1), t2.isDark(n2, o2 + 1) && (c2 += 1), t2.isDark(n2 + 1, o2 + 1) && (c2 += 1), 0 != c2 && 4 != c2 || (e2 += 3);
    }
    for (n2 = 0; n2 < r2; n2 += 1) for (o2 = 0; o2 < r2 - 6; o2 += 1) t2.isDark(n2, o2) && !t2.isDark(n2, o2 + 1) && t2.isDark(n2, o2 + 2) && t2.isDark(n2, o2 + 3) && t2.isDark(n2, o2 + 4) && !t2.isDark(n2, o2 + 5) && t2.isDark(n2, o2 + 6) && (e2 += 40);
    for (o2 = 0; o2 < r2; o2 += 1) for (n2 = 0; n2 < r2 - 6; n2 += 1) t2.isDark(n2, o2) && !t2.isDark(n2 + 1, o2) && t2.isDark(n2 + 2, o2) && t2.isDark(n2 + 3, o2) && t2.isDark(n2 + 4, o2) && !t2.isDark(n2 + 5, o2) && t2.isDark(n2 + 6, o2) && (e2 += 40);
    var g2 = 0;
    for (o2 = 0; o2 < r2; o2 += 1) for (n2 = 0; n2 < r2; n2 += 1) t2.isDark(n2, o2) && (g2 += 1);
    return e2 += Math.abs(100 * g2 / r2 / r2 - 50) / 5 * 10;
  }, o), C = (function() {
    for (var t2 = new Array(256), r2 = new Array(256), e2 = 0; e2 < 8; e2 += 1) t2[e2] = 1 << e2;
    for (e2 = 8; e2 < 256; e2 += 1) t2[e2] = t2[e2 - 4] ^ t2[e2 - 5] ^ t2[e2 - 6] ^ t2[e2 - 8];
    for (e2 = 0; e2 < 255; e2 += 1) r2[t2[e2]] = e2;
    var n2 = { glog: function(t3) {
      if (t3 < 1) throw "glog(" + t3 + ")";
      return r2[t3];
    }, gexp: function(r3) {
      for (; r3 < 0; ) r3 += 255;
      for (; r3 >= 256; ) r3 -= 255;
      return t2[r3];
    } };
    return n2;
  })();
  function k(t2, r2) {
    if (void 0 === t2.length) throw t2.length + "/" + r2;
    var e2 = (function() {
      for (var e3 = 0; e3 < t2.length && 0 == t2[e3]; ) e3 += 1;
      for (var n3 = new Array(t2.length - e3 + r2), o2 = 0; o2 < t2.length - e3; o2 += 1) n3[o2] = t2[o2 + e3];
      return n3;
    })(), n2 = { getAt: function(t3) {
      return e2[t3];
    }, getLength: function() {
      return e2.length;
    }, multiply: function(t3) {
      for (var r3 = new Array(n2.getLength() + t3.getLength() - 1), e3 = 0; e3 < n2.getLength(); e3 += 1) for (var o2 = 0; o2 < t3.getLength(); o2 += 1) r3[e3 + o2] ^= C.gexp(C.glog(n2.getAt(e3)) + C.glog(t3.getAt(o2)));
      return k(r3, 0);
    }, mod: function(t3) {
      if (n2.getLength() - t3.getLength() < 0) return n2;
      for (var r3 = C.glog(n2.getAt(0)) - C.glog(t3.getAt(0)), e3 = new Array(n2.getLength()), o2 = 0; o2 < n2.getLength(); o2 += 1) e3[o2] = n2.getAt(o2);
      for (o2 = 0; o2 < t3.getLength(); o2 += 1) e3[o2] ^= C.gexp(C.glog(t3.getAt(o2)) + r3);
      return k(e3, 0).mod(t3);
    } };
    return n2;
  }
  var A = (function() {
    var t2 = [[1, 26, 19], [1, 26, 16], [1, 26, 13], [1, 26, 9], [1, 44, 34], [1, 44, 28], [1, 44, 22], [1, 44, 16], [1, 70, 55], [1, 70, 44], [2, 35, 17], [2, 35, 13], [1, 100, 80], [2, 50, 32], [2, 50, 24], [4, 25, 9], [1, 134, 108], [2, 67, 43], [2, 33, 15, 2, 34, 16], [2, 33, 11, 2, 34, 12], [2, 86, 68], [4, 43, 27], [4, 43, 19], [4, 43, 15], [2, 98, 78], [4, 49, 31], [2, 32, 14, 4, 33, 15], [4, 39, 13, 1, 40, 14], [2, 121, 97], [2, 60, 38, 2, 61, 39], [4, 40, 18, 2, 41, 19], [4, 40, 14, 2, 41, 15], [2, 146, 116], [3, 58, 36, 2, 59, 37], [4, 36, 16, 4, 37, 17], [4, 36, 12, 4, 37, 13], [2, 86, 68, 2, 87, 69], [4, 69, 43, 1, 70, 44], [6, 43, 19, 2, 44, 20], [6, 43, 15, 2, 44, 16], [4, 101, 81], [1, 80, 50, 4, 81, 51], [4, 50, 22, 4, 51, 23], [3, 36, 12, 8, 37, 13], [2, 116, 92, 2, 117, 93], [6, 58, 36, 2, 59, 37], [4, 46, 20, 6, 47, 21], [7, 42, 14, 4, 43, 15], [4, 133, 107], [8, 59, 37, 1, 60, 38], [8, 44, 20, 4, 45, 21], [12, 33, 11, 4, 34, 12], [3, 145, 115, 1, 146, 116], [4, 64, 40, 5, 65, 41], [11, 36, 16, 5, 37, 17], [11, 36, 12, 5, 37, 13], [5, 109, 87, 1, 110, 88], [5, 65, 41, 5, 66, 42], [5, 54, 24, 7, 55, 25], [11, 36, 12, 7, 37, 13], [5, 122, 98, 1, 123, 99], [7, 73, 45, 3, 74, 46], [15, 43, 19, 2, 44, 20], [3, 45, 15, 13, 46, 16], [1, 135, 107, 5, 136, 108], [10, 74, 46, 1, 75, 47], [1, 50, 22, 15, 51, 23], [2, 42, 14, 17, 43, 15], [5, 150, 120, 1, 151, 121], [9, 69, 43, 4, 70, 44], [17, 50, 22, 1, 51, 23], [2, 42, 14, 19, 43, 15], [3, 141, 113, 4, 142, 114], [3, 70, 44, 11, 71, 45], [17, 47, 21, 4, 48, 22], [9, 39, 13, 16, 40, 14], [3, 135, 107, 5, 136, 108], [3, 67, 41, 13, 68, 42], [15, 54, 24, 5, 55, 25], [15, 43, 15, 10, 44, 16], [4, 144, 116, 4, 145, 117], [17, 68, 42], [17, 50, 22, 6, 51, 23], [19, 46, 16, 6, 47, 17], [2, 139, 111, 7, 140, 112], [17, 74, 46], [7, 54, 24, 16, 55, 25], [34, 37, 13], [4, 151, 121, 5, 152, 122], [4, 75, 47, 14, 76, 48], [11, 54, 24, 14, 55, 25], [16, 45, 15, 14, 46, 16], [6, 147, 117, 4, 148, 118], [6, 73, 45, 14, 74, 46], [11, 54, 24, 16, 55, 25], [30, 46, 16, 2, 47, 17], [8, 132, 106, 4, 133, 107], [8, 75, 47, 13, 76, 48], [7, 54, 24, 22, 55, 25], [22, 45, 15, 13, 46, 16], [10, 142, 114, 2, 143, 115], [19, 74, 46, 4, 75, 47], [28, 50, 22, 6, 51, 23], [33, 46, 16, 4, 47, 17], [8, 152, 122, 4, 153, 123], [22, 73, 45, 3, 74, 46], [8, 53, 23, 26, 54, 24], [12, 45, 15, 28, 46, 16], [3, 147, 117, 10, 148, 118], [3, 73, 45, 23, 74, 46], [4, 54, 24, 31, 55, 25], [11, 45, 15, 31, 46, 16], [7, 146, 116, 7, 147, 117], [21, 73, 45, 7, 74, 46], [1, 53, 23, 37, 54, 24], [19, 45, 15, 26, 46, 16], [5, 145, 115, 10, 146, 116], [19, 75, 47, 10, 76, 48], [15, 54, 24, 25, 55, 25], [23, 45, 15, 25, 46, 16], [13, 145, 115, 3, 146, 116], [2, 74, 46, 29, 75, 47], [42, 54, 24, 1, 55, 25], [23, 45, 15, 28, 46, 16], [17, 145, 115], [10, 74, 46, 23, 75, 47], [10, 54, 24, 35, 55, 25], [19, 45, 15, 35, 46, 16], [17, 145, 115, 1, 146, 116], [14, 74, 46, 21, 75, 47], [29, 54, 24, 19, 55, 25], [11, 45, 15, 46, 46, 16], [13, 145, 115, 6, 146, 116], [14, 74, 46, 23, 75, 47], [44, 54, 24, 7, 55, 25], [59, 46, 16, 1, 47, 17], [12, 151, 121, 7, 152, 122], [12, 75, 47, 26, 76, 48], [39, 54, 24, 14, 55, 25], [22, 45, 15, 41, 46, 16], [6, 151, 121, 14, 152, 122], [6, 75, 47, 34, 76, 48], [46, 54, 24, 10, 55, 25], [2, 45, 15, 64, 46, 16], [17, 152, 122, 4, 153, 123], [29, 74, 46, 14, 75, 47], [49, 54, 24, 10, 55, 25], [24, 45, 15, 46, 46, 16], [4, 152, 122, 18, 153, 123], [13, 74, 46, 32, 75, 47], [48, 54, 24, 14, 55, 25], [42, 45, 15, 32, 46, 16], [20, 147, 117, 4, 148, 118], [40, 75, 47, 7, 76, 48], [43, 54, 24, 22, 55, 25], [10, 45, 15, 67, 46, 16], [19, 148, 118, 6, 149, 119], [18, 75, 47, 31, 76, 48], [34, 54, 24, 34, 55, 25], [20, 45, 15, 61, 46, 16]], r2 = function(t3, r3) {
      var e3 = {};
      return e3.totalCount = t3, e3.dataCount = r3, e3;
    }, e2 = {};
    return e2.getRSBlocks = function(e3, n2) {
      var o2 = (function(r3, e4) {
        switch (e4) {
          case g.L:
            return t2[4 * (r3 - 1) + 0];
          case g.M:
            return t2[4 * (r3 - 1) + 1];
          case g.Q:
            return t2[4 * (r3 - 1) + 2];
          case g.H:
            return t2[4 * (r3 - 1) + 3];
          default:
            return;
        }
      })(e3, n2);
      if (void 0 === o2) throw "bad rs block @ typeNumber:" + e3 + "/errorCorrectionLevel:" + n2;
      for (var i2 = o2.length / 3, a2 = [], u2 = 0; u2 < i2; u2 += 1) for (var f2 = o2[3 * u2 + 0], c2 = o2[3 * u2 + 1], l2 = o2[3 * u2 + 2], h2 = 0; h2 < f2; h2 += 1) a2.push(r2(c2, l2));
      return a2;
    }, e2;
  })(), b = function() {
    var t2 = [], r2 = 0, e2 = { getBuffer: function() {
      return t2;
    }, getAt: function(r3) {
      var e3 = Math.floor(r3 / 8);
      return 1 == (t2[e3] >>> 7 - r3 % 8 & 1);
    }, put: function(t3, r3) {
      for (var n2 = 0; n2 < r3; n2 += 1) e2.putBit(1 == (t3 >>> r3 - n2 - 1 & 1));
    }, getLengthInBits: function() {
      return r2;
    }, putBit: function(e3) {
      var n2 = Math.floor(r2 / 8);
      t2.length <= n2 && t2.push(0), e3 && (t2[n2] |= 128 >>> r2 % 8), r2 += 1;
    } };
    return e2;
  }, M = function(t2) {
    var r2 = a, e2 = t2, n2 = { getMode: function() {
      return r2;
    }, getLength: function(t3) {
      return e2.length;
    }, write: function(t3) {
      for (var r3 = e2, n3 = 0; n3 + 2 < r3.length; ) t3.put(o2(r3.substring(n3, n3 + 3)), 10), n3 += 3;
      n3 < r3.length && (r3.length - n3 == 1 ? t3.put(o2(r3.substring(n3, n3 + 1)), 4) : r3.length - n3 == 2 && t3.put(o2(r3.substring(n3, n3 + 2)), 7));
    } }, o2 = function(t3) {
      for (var r3 = 0, e3 = 0; e3 < t3.length; e3 += 1) r3 = 10 * r3 + i2(t3.charAt(e3));
      return r3;
    }, i2 = function(t3) {
      if ("0" <= t3 && t3 <= "9") return t3.charCodeAt(0) - "0".charCodeAt(0);
      throw "illegal char :" + t3;
    };
    return n2;
  }, x = function(t2) {
    var r2 = u, e2 = t2, n2 = { getMode: function() {
      return r2;
    }, getLength: function(t3) {
      return e2.length;
    }, write: function(t3) {
      for (var r3 = e2, n3 = 0; n3 + 1 < r3.length; ) t3.put(45 * o2(r3.charAt(n3)) + o2(r3.charAt(n3 + 1)), 11), n3 += 2;
      n3 < r3.length && t3.put(o2(r3.charAt(n3)), 6);
    } }, o2 = function(t3) {
      if ("0" <= t3 && t3 <= "9") return t3.charCodeAt(0) - "0".charCodeAt(0);
      if ("A" <= t3 && t3 <= "Z") return t3.charCodeAt(0) - "A".charCodeAt(0) + 10;
      switch (t3) {
        case " ":
          return 36;
        case "$":
          return 37;
        case "%":
          return 38;
        case "*":
          return 39;
        case "+":
          return 40;
        case "-":
          return 41;
        case ".":
          return 42;
        case "/":
          return 43;
        case ":":
          return 44;
        default:
          throw "illegal char :" + t3;
      }
    };
    return n2;
  }, m = function(r2) {
    var e2 = f, n2 = t.stringToBytes(r2), o2 = { getMode: function() {
      return e2;
    }, getLength: function(t2) {
      return n2.length;
    }, write: function(t2) {
      for (var r3 = 0; r3 < n2.length; r3 += 1) t2.put(n2[r3], 8);
    } };
    return o2;
  }, L = function(r2) {
    var e2 = c, n2 = t.stringToBytesFuncs.SJIS;
    if (!n2) throw "sjis not supported.";
    !(function() {
      var t2 = n2("\u53CB");
      if (2 != t2.length || 38726 != (t2[0] << 8 | t2[1])) throw "sjis not supported.";
    })();
    var o2 = n2(r2), i2 = { getMode: function() {
      return e2;
    }, getLength: function(t2) {
      return ~~(o2.length / 2);
    }, write: function(t2) {
      for (var r3 = o2, e3 = 0; e3 + 1 < r3.length; ) {
        var n3 = (255 & r3[e3]) << 8 | 255 & r3[e3 + 1];
        if (33088 <= n3 && n3 <= 40956) n3 -= 33088;
        else {
          if (!(57408 <= n3 && n3 <= 60351)) throw "illegal char at " + (e3 + 1) + "/" + n3;
          n3 -= 49472;
        }
        n3 = 192 * (n3 >>> 8 & 255) + (255 & n3), t2.put(n3, 13), e3 += 2;
      }
      if (e3 < r3.length) throw "illegal char at " + (e3 + 1);
    } };
    return i2;
  }, D = function() {
    var t2 = [], r2 = { writeByte: function(r3) {
      t2.push(255 & r3);
    }, writeShort: function(t3) {
      r2.writeByte(t3), r2.writeByte(t3 >>> 8);
    }, writeBytes: function(t3, e2, n2) {
      e2 = e2 || 0, n2 = n2 || t3.length;
      for (var o2 = 0; o2 < n2; o2 += 1) r2.writeByte(t3[o2 + e2]);
    }, writeString: function(t3) {
      for (var e2 = 0; e2 < t3.length; e2 += 1) r2.writeByte(t3.charCodeAt(e2));
    }, toByteArray: function() {
      return t2;
    }, toString: function() {
      var r3 = "";
      r3 += "[";
      for (var e2 = 0; e2 < t2.length; e2 += 1) e2 > 0 && (r3 += ","), r3 += t2[e2];
      return r3 += "]";
    } };
    return r2;
  }, S = function(t2) {
    var r2 = t2, e2 = 0, n2 = 0, o2 = 0, i2 = { read: function() {
      for (; o2 < 8; ) {
        if (e2 >= r2.length) {
          if (0 == o2) return -1;
          throw "unexpected end of file./" + o2;
        }
        var t3 = r2.charAt(e2);
        if (e2 += 1, "=" == t3) return o2 = 0, -1;
        t3.match(/^\s$/) || (n2 = n2 << 6 | a2(t3.charCodeAt(0)), o2 += 6);
      }
      var i3 = n2 >>> o2 - 8 & 255;
      return o2 -= 8, i3;
    } }, a2 = function(t3) {
      if (65 <= t3 && t3 <= 90) return t3 - 65;
      if (97 <= t3 && t3 <= 122) return t3 - 97 + 26;
      if (48 <= t3 && t3 <= 57) return t3 - 48 + 52;
      if (43 == t3) return 62;
      if (47 == t3) return 63;
      throw "c:" + t3;
    };
    return i2;
  }, I = function(t2, r2, e2) {
    for (var n2 = (function(t3, r3) {
      var e3 = t3, n3 = r3, o3 = new Array(t3 * r3), i3 = { setPixel: function(t4, r4, n4) {
        o3[r4 * e3 + t4] = n4;
      }, write: function(t4) {
        t4.writeString("GIF87a"), t4.writeShort(e3), t4.writeShort(n3), t4.writeByte(128), t4.writeByte(0), t4.writeByte(0), t4.writeByte(0), t4.writeByte(0), t4.writeByte(0), t4.writeByte(255), t4.writeByte(255), t4.writeByte(255), t4.writeString(","), t4.writeShort(0), t4.writeShort(0), t4.writeShort(e3), t4.writeShort(n3), t4.writeByte(0);
        var r4 = a3(2);
        t4.writeByte(2);
        for (var o4 = 0; r4.length - o4 > 255; ) t4.writeByte(255), t4.writeBytes(r4, o4, 255), o4 += 255;
        t4.writeByte(r4.length - o4), t4.writeBytes(r4, o4, r4.length - o4), t4.writeByte(0), t4.writeString(";");
      } }, a3 = function(t4) {
        for (var r4 = 1 << t4, e4 = 1 + (1 << t4), n4 = t4 + 1, i4 = u3(), a4 = 0; a4 < r4; a4 += 1) i4.add(String.fromCharCode(a4));
        i4.add(String.fromCharCode(r4)), i4.add(String.fromCharCode(e4));
        var f3, c3, g2, l2 = D(), h2 = (f3 = l2, c3 = 0, g2 = 0, { write: function(t5, r5) {
          if (t5 >>> r5 != 0) throw "length over";
          for (; c3 + r5 >= 8; ) f3.writeByte(255 & (t5 << c3 | g2)), r5 -= 8 - c3, t5 >>>= 8 - c3, g2 = 0, c3 = 0;
          g2 |= t5 << c3, c3 += r5;
        }, flush: function() {
          c3 > 0 && f3.writeByte(g2);
        } });
        h2.write(r4, n4);
        var s2 = 0, v2 = String.fromCharCode(o3[s2]);
        for (s2 += 1; s2 < o3.length; ) {
          var d2 = String.fromCharCode(o3[s2]);
          s2 += 1, i4.contains(v2 + d2) ? v2 += d2 : (h2.write(i4.indexOf(v2), n4), i4.size() < 4095 && (i4.size() == 1 << n4 && (n4 += 1), i4.add(v2 + d2)), v2 = d2);
        }
        return h2.write(i4.indexOf(v2), n4), h2.write(e4, n4), h2.flush(), l2.toByteArray();
      }, u3 = function() {
        var t4 = {}, r4 = 0, e4 = { add: function(n4) {
          if (e4.contains(n4)) throw "dup key:" + n4;
          t4[n4] = r4, r4 += 1;
        }, size: function() {
          return r4;
        }, indexOf: function(r5) {
          return t4[r5];
        }, contains: function(r5) {
          return void 0 !== t4[r5];
        } };
        return e4;
      };
      return i3;
    })(t2, r2), o2 = 0; o2 < r2; o2 += 1) for (var i2 = 0; i2 < t2; i2 += 1) n2.setPixel(i2, o2, e2(i2, o2));
    var a2 = D();
    n2.write(a2);
    for (var u2 = (function() {
      var t3 = 0, r3 = 0, e3 = 0, n3 = "", o3 = {}, i3 = function(t4) {
        n3 += String.fromCharCode(a3(63 & t4));
      }, a3 = function(t4) {
        if (t4 < 0) ;
        else {
          if (t4 < 26) return 65 + t4;
          if (t4 < 52) return t4 - 26 + 97;
          if (t4 < 62) return t4 - 52 + 48;
          if (62 == t4) return 43;
          if (63 == t4) return 47;
        }
        throw "n:" + t4;
      };
      return o3.writeByte = function(n4) {
        for (t3 = t3 << 8 | 255 & n4, r3 += 8, e3 += 1; r3 >= 6; ) i3(t3 >>> r3 - 6), r3 -= 6;
      }, o3.flush = function() {
        if (r3 > 0 && (i3(t3 << 6 - r3), t3 = 0, r3 = 0), e3 % 3 != 0) for (var o4 = 3 - e3 % 3, a4 = 0; a4 < o4; a4 += 1) n3 += "=";
      }, o3.toString = function() {
        return n3;
      }, o3;
    })(), f2 = a2.toByteArray(), c2 = 0; c2 < f2.length; c2 += 1) u2.writeByte(f2[c2]);
    return u2.flush(), "data:image/gif;base64," + u2;
  };
  return t;
})();
qrcode.stringToBytesFuncs["UTF-8"] = function(t) {
  return (function(t2) {
    for (var r = [], e = 0; e < t2.length; e++) {
      var n = t2.charCodeAt(e);
      n < 128 ? r.push(n) : n < 2048 ? r.push(192 | n >> 6, 128 | 63 & n) : n < 55296 || n >= 57344 ? r.push(224 | n >> 12, 128 | n >> 6 & 63, 128 | 63 & n) : (e++, n = 65536 + ((1023 & n) << 10 | 1023 & t2.charCodeAt(e)), r.push(240 | n >> 18, 128 | n >> 12 & 63, 128 | n >> 6 & 63, 128 | 63 & n));
    }
    return r;
  })(t);
}, (function(t) {
  "function" == typeof define && define.amd ? define([], t) : "object" == typeof exports && (module.exports = t());
})(function() {
  return qrcode;
});
