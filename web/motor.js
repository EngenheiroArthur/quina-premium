var Motor = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // motor-entry.ts
  var motor_entry_exports = {};
  __export(motor_entry_exports, {
    Cnk: () => Cnk,
    contarAcertos: () => contarAcertos,
    dezenasDinamicas: () => dezenasDinamicas,
    gerar: () => gerar,
    indexar: () => indexar,
    maxPorTamanho: () => maxPorTamanho,
    parseClg: () => parseClg,
    preparar: () => preparar,
    valueOf: () => valueOf
  });

  // ../server/src/engine/bits.ts
  var DEZENAS = 80;
  var POR_JOGO = 5;
  function pc(x) {
    x -= x >>> 1 & 1431655765;
    x = (x & 858993459) + (x >>> 2 & 858993459);
    return (x + (x >>> 4) & 252645135) * 16843009 >>> 24;
  }
  var bitLo = (n) => n <= 30 ? 1 << n - 1 >>> 0 : 0;
  var bitMi = (n) => n > 30 && n <= 60 ? 1 << n - 31 >>> 0 : 0;
  var bitHi = (n) => n > 60 ? 1 << n - 61 >>> 0 : 0;
  function toMask(nums) {
    let lo = 0, mi = 0, hi = 0;
    for (const n of nums) {
      lo |= bitLo(n);
      mi |= bitMi(n);
      hi |= bitHi(n);
    }
    return { lo: lo >>> 0, mi: mi >>> 0, hi: hi >>> 0 };
  }
  var inter = (a, b) => pc(a.lo & b.lo) + pc(a.mi & b.mi) + pc(a.hi & b.hi);
  var CT = [];
  for (let n = 0; n <= DEZENAS; n++) {
    CT[n] = [];
    for (let k = 0; k <= DEZENAS; k++) CT[n][k] = k === 0 ? 1 : n === 0 ? 0 : CT[n - 1][k - 1] + CT[n - 1][k];
  }
  var Cnk = (n, k) => k < 0 || k > n ? 0 : CT[n][k];
  function csnOf(nums) {
    let r = 0, prev = 0;
    const k = nums.length;
    for (let i = 0; i < k; i++) {
      const n = nums[i];
      for (let v = prev + 1; v < n; v++) r += Cnk(DEZENAS - v, k - 1 - i);
      prev = n;
    }
    return r + 1;
  }
  function stats(nums) {
    let s = 0, run2 = 1, best = nums.length ? 1 : 0, pairs = 0;
    for (let i = 0; i < nums.length; i++) {
      s += nums[i];
      if (i && nums[i] === nums[i - 1] + 1) {
        run2++;
        pairs++;
        if (run2 > best) best = run2;
      } else run2 = 1;
    }
    return { s, best, pairs, amp: nums.length ? nums[nums.length - 1] - nums[0] : 0 };
  }

  // ../server/src/engine/generate.ts
  function indexar(hist) {
    const n = hist.length, words = Math.ceil(n / 32) || 1;
    const porDezena = [];
    for (let d = 0; d <= DEZENAS; d++) porDezena.push(new Uint32Array(words));
    hist.forEach((s, j) => {
      for (const d of s) porDezena[d][j >>> 5] |= 1 << (j & 31);
    });
    const resto = n & 31;
    return { n, words, porDezena, ultimaPalavra: resto ? (1 << resto) - 1 >>> 0 : 4294967295 };
  }
  function contarAcertos(nums, H, out = new Int32Array(POR_JOGO + 1)) {
    out.fill(0);
    const P = nums.map((d) => H.porDezena[d]);
    for (let w = 0; w < H.words; w++) {
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < P.length; i++) {
        const x = P[i][w], c0 = b0 & x;
        b0 ^= x;
        const c1 = b1 & c0;
        b1 ^= c0;
        b2 |= c1;
      }
      const v = w === H.words - 1 ? H.ultimaPalavra : 4294967295;
      const n0 = ~b0, n1 = ~b1, n2 = ~b2;
      out[0] += pc(n0 & n1 & n2 & v);
      out[1] += pc(b0 & n1 & n2 & v);
      out[2] += pc(n0 & b1 & n2 & v);
      out[3] += pc(b0 & b1 & n2 & v);
      out[4] += pc(n0 & n1 & b2 & v);
      out[5] += pc(b0 & n1 & b2 & v);
    }
    return out;
  }
  function falhas(F, nums, lo, mi, hi, tol, cnt = new Int32Array(POR_JOGO + 1)) {
    let fail = 0;
    const g = F.grp;
    for (let i = 0; i < g.length; i++) {
      const c = pc(lo & g[i].lo) + pc(mi & g[i].mi) + pc(hi & g[i].hi);
      if (c < g[i].min || c > g[i].max) {
        if (++fail > tol) return fail;
      }
    }
    if (F.csn) {
      const c = csnOf(nums);
      if (c < F.csn[0] || c > F.csn[1]) {
        if (++fail > tol) return fail;
      }
    }
    if (F.soma || F.seq || F.amp) {
      const st = stats(nums);
      if (F.soma && (st.s < F.soma[0] || st.s > F.soma[1])) {
        if (++fail > tol) return fail;
      }
      if (F.seq) {
        const q = F.seqP === false ? st.best : st.pairs;
        if (q < F.seq[0] || q > F.seq[1]) {
          if (++fail > tol) return fail;
        }
      }
      if (F.amp && (st.amp < F.amp[0] || st.amp > F.amp[1])) {
        if (++fail > tol) return fail;
      }
    }
    if (F.ac.length && F.hist) {
      contarAcertos(nums, F.hist, cnt);
      for (const [k, a, b] of F.ac) if (cnt[k] < a || cnt[k] > b) {
        fail++;
        break;
      }
    }
    return fail;
  }
  function run(F, tol, fixas, variaveis, opt = {}) {
    const w = opt.w ?? 0, W = opt.W ?? 1, limite = opt.limite ?? Infinity;
    const fx = [...fixas].sort((a, b) => a - b), vb = [...variaveis].sort((a, b) => a - b);
    const k = POR_JOGO - fx.length, nv = vb.length;
    const jogos = [];
    if (k < 0 || k > nv) return { jogos, total: 0, avaliados: 0 };
    let fLo = 0, fMi = 0, fHi = 0;
    for (const d of fx) {
      fLo |= bitLo(d);
      fMi |= bitMi(d);
      fHi |= bitHi(d);
    }
    const vLo = vb.map(bitLo), vMi = vb.map(bitMi), vHi = vb.map(bitHi);
    const tot = Cnk(nv, k), cnt = new Int32Array(POR_JOGO + 1);
    const idx = Array.from({ length: k }, (_, i) => i);
    const nums = new Array(POR_JOGO);
    const rest = { ...F, grp: [] };
    let leaf = 0, total = 0;
    while (true) {
      if (leaf % W === w) {
        let lo = fLo, mi = fMi, hi = fHi;
        for (let i2 = 0; i2 < k; i2++) {
          lo |= vLo[idx[i2]];
          mi |= vMi[idx[i2]];
          hi |= vHi[idx[i2]];
        }
        let fail = 0;
        const g = F.grp;
        for (let i2 = 0; i2 < g.length; i2++) {
          const c = pc(lo & g[i2].lo) + pc(mi & g[i2].mi) + pc(hi & g[i2].hi);
          if (c < g[i2].min || c > g[i2].max) {
            if (++fail > tol) break;
          }
        }
        if (fail <= tol) {
          let a = 0, b = 0, o = 0;
          while (a < fx.length || b < k) nums[o++] = b >= k || a < fx.length && fx[a] < vb[idx[b]] ? fx[a++] : vb[idx[b++]];
          if (fail + falhas(rest, nums, lo >>> 0, mi >>> 0, hi >>> 0, tol - fail, cnt) <= tol) {
            total++;
            if (jogos.length < limite) jogos.push(nums.slice());
          }
        }
      }
      leaf++;
      if (opt.onProg && (leaf & 1048575) === 0) opt.onProg(leaf / tot, total);
      let i = k - 1;
      while (i >= 0 && idx[i] === nv - k + i) i--;
      if (i < 0) break;
      idx[i]++;
      for (let j = i + 1; j < k; j++) idx[j] = idx[j - 1] + 1;
    }
    return { jogos, total, avaliados: tot };
  }

  // ../server/src/engine/fechamento.ts
  function rankColex(a, k) {
    let r = 0;
    for (let j = 0; j < k; j++) r += Cnk(a[j], j + 1);
    return r;
  }
  function unrankColex(r, k, v, out = new Int32Array(k)) {
    let x = v - 1;
    for (let j = k; j >= 1; j--) {
      while (Cnk(x, j) > r) x--;
      out[j - 1] = x;
      r -= Cnk(x, j);
      x--;
    }
    return out;
  }
  function vizinhos(a, k, v, d, cb, tmp = new Int32Array(k), fora = new Int32Array(v)) {
    cb(rankColex(a, k));
    if (d < 1) return;
    let nf = 0;
    for (let x = 0, j = 0; x < v; x++) {
      if (j < k && a[j] === x) j++;
      else fora[nf++] = x;
    }
    const montar = (sem1, sem2, com1, com2) => {
      let o = 0, i = 0;
      const add = [com1, com2].filter((x) => x >= 0).sort((p, q) => p - q);
      let ia = 0;
      for (; i < k; i++) {
        if (i === sem1 || i === sem2) continue;
        while (ia < add.length && add[ia] < a[i]) tmp[o++] = add[ia++];
        tmp[o++] = a[i];
      }
      while (ia < add.length) tmp[o++] = add[ia++];
      cb(rankColex(tmp, k));
    };
    for (let i = 0; i < k; i++) for (let f = 0; f < nf; f++) montar(i, -1, fora[f], -1);
    if (d < 2) return;
    for (let i = 0; i < k; i++) for (let i2 = i + 1; i2 < k; i2++)
      for (let f = 0; f < nf; f++) for (let f2 = f + 1; f2 < nf; f2++) montar(i, i2, fora[f], fora[f2]);
  }
  function matrizCobertura(v, k, t, onProg) {
    const N = Cnk(v, k);
    if (k <= 0 || N === 0) return new Int32Array(0);
    const d = Math.max(0, k - Math.max(t, 0));
    if (d === 0) return Int32Array.from({ length: N }, (_, i) => i);
    if (t <= 0) return new Int32Array([0]);
    if (d > 2) throw new Error("garantia muito baixa para este fechamento");
    const cov = new Uint8Array(N), a = new Int32Array(k), tmp = new Int32Array(k), fora = new Int32Array(v);
    let sc = 0;
    const conta = (r) => {
      if (!cov[r]) sc++;
    };
    const pontos = (i) => {
      sc = 0;
      unrankColex(i, k, v, a);
      vizinhos(a, k, v, d, conta, tmp, fora);
      return sc;
    };
    const top = pontos(0);
    const bk = Array.from({ length: top + 1 }, () => []);
    for (let i = N - 1; i >= 0; i--) bk[top].push(i);
    const out = [];
    let cobertos = 0;
    const marca = (r) => {
      if (!cov[r]) {
        cov[r] = 1;
        cobertos++;
      }
    };
    for (let b = top; b > 0 && cobertos < N; b--) {
      const q = bk[b];
      while (q.length && cobertos < N) {
        const i = q.pop();
        const s = pontos(i);
        if (!s) continue;
        if (s >= b) {
          out.push(i);
          unrankColex(i, k, v, a);
          vizinhos(a, k, v, d, marca, tmp, fora);
          if (onProg && (out.length & 1023) === 0) onProg(cobertos / N);
        } else bk[s].push(i);
      }
    }
    return Int32Array.from(out);
  }
  function matrizRapida(v, k, t, opt = {}) {
    const N = Cnk(v, k);
    if (k <= 0 || N === 0) return new Int32Array(0);
    const d = Math.max(0, k - Math.max(t, 0));
    if (d === 0) return Int32Array.from({ length: N }, (_, i) => i);
    if (t <= 0) return new Int32Array([0]);
    if (d > 2) throw new Error("garantia muito baixa para este fechamento");
    const cand = opt.candidatos ?? 8;
    let seed = opt.semente ?? 1;
    const rnd = () => {
      seed = Math.imul(seed, 1103515245) + 12345 >>> 0;
      return seed / 4294967296;
    };
    const cnt = new Uint16Array(N), a = new Int32Array(k), b = new Int32Array(k), tmp = new Int32Array(k), fora = new Int32Array(v);
    const out = [];
    let sc = 0;
    const conta = (r) => {
      if (!cnt[r]) sc++;
    };
    const pontos = (i) => {
      sc = 0;
      unrankColex(i, k, v, b);
      vizinhos(b, k, v, d, conta, tmp, fora);
      return sc;
    };
    const marca = (r) => {
      if (cnt[r] < 65535) cnt[r]++;
    };
    for (let i = 0; i < N; i++) {
      if (cnt[i]) continue;
      let melhor = i, mp = pontos(i);
      unrankColex(i, k, v, a);
      for (let c = 0; c < cand; c++) {
        let nf = 0;
        for (let x = 0, j = 0; x < v; x++) {
          if (j < k && a[j] === x) j++;
          else fora[nf++] = x;
        }
        const trocas = 1 + Math.floor(rnd() * d);
        const novo = Array.from(a);
        const pos = /* @__PURE__ */ new Set();
        while (pos.size < trocas) pos.add(Math.floor(rnd() * k));
        const ent = /* @__PURE__ */ new Set();
        while (ent.size < trocas) ent.add(fora[Math.floor(rnd() * nf)]);
        const ps = [...pos], es = [...ent];
        ps.forEach((p, q) => {
          novo[p] = es[q];
        });
        novo.sort((x, y) => x - y);
        const r = rankColex(novo, k), s2 = pontos(r);
        if (s2 > mp) {
          mp = s2;
          melhor = r;
        }
      }
      out.push(melhor);
      unrankColex(melhor, k, v, a);
      vizinhos(a, k, v, d, marca, tmp, fora);
      if (opt.onProg && (out.length & 255) === 0) opt.onProg(i / N);
    }
    const fica = [];
    for (let j = out.length - 1; j >= 0; j--) {
      unrankColex(out[j], k, v, a);
      let redundante = true;
      vizinhos(a, k, v, d, (r) => {
        if (cnt[r] < 2) redundante = false;
      }, tmp, fora);
      if (redundante) vizinhos(a, k, v, d, (r) => {
        cnt[r]--;
      }, tmp, fora);
      else fica.push(out[j]);
    }
    return Int32Array.from(fica.reverse());
  }
  var GARANTIA = { quina: 5, quadra: 4, terno: 3 };
  function fechar(tipo, fixas, variaveis, obterMatriz = matrizCobertura) {
    const fx = [...fixas].sort((p, q) => p - q), vb = [...variaveis].sort((p, q) => p - q);
    const k = POR_JOGO - fx.length, t = GARANTIA[tipo] - fx.length, v = vb.length;
    if (k < 0) throw new Error("no m\xE1ximo 5 fixas");
    if (k > v) throw new Error("dezenas insuficientes");
    if (k === 0) return [fx];
    const M = obterMatriz(v, k, t);
    const a = new Int32Array(k);
    return [...M].map((r) => {
      unrankColex(r, k, v, a);
      return [...fx, ...[...a].map((i) => vb[i])].sort((p, q) => p - q);
    });
  }

  // ../server/src/filters/clg.ts
  function dinamicoDe(name) {
    const n = name.toUpperCase().replace(/\s+/g, " ").trim();
    if (/^L0?0$/.test(n)) return "L0";
    const l = n.match(/^L0?([1-4])$/);
    if (l) return "L" + l[1];
    if (/^M[ÉE]DIA ZERO/.test(n)) return "MEDIA0";
    if (/^CICLO/.test(n)) return "CICLO";
    if (/^TOP ?60/.test(n)) return "TOP60";
    if (/^DOW ?60/.test(n)) return "DOW60";
    return void 0;
  }
  function parseClg(txt) {
    const out = [];
    for (const raw of txt.split(/\r?\n/)) {
      if (!raw.trim()) continue;
      const parts = raw.split("|"), t = parts.map((x) => x.trim()), name = t[0];
      const f = { name, kind: "other", min: 0, max: 0, parts, iMin: 1, iMax: 2 };
      if (t[3] === "01" && t[4] != null) {
        f.kind = /^[ÚU]LTIMO CONCURSO/i.test(name) ? "ult" : "grp";
        f.nums = t[4].split(/\s+/).filter(Boolean).map(Number).filter((n) => n >= 1 && n <= DEZENAS);
        if (f.kind === "grp") f.din = dinamicoDe(name);
      } else if (t[3] === "20") {
        f.kind = "ac";
        f.k = +t[4];
      } else if (t[3] === "19") f.kind = "csn";
      else if (t[3] === "17") f.kind = "amp";
      else if (/^SOMA/i.test(name)) {
        f.kind = "soma";
        f.iMin = 4;
        f.iMax = 6;
      } else if (/^SEQ/i.test(name)) {
        f.kind = "seq";
        f.iMin = 4;
        f.iMax = 6;
      }
      if (f.kind !== "other") {
        f.min = +t[f.iMin];
        f.max = +t[f.iMax];
      }
      out.push(f);
    }
    return out;
  }
  var ALL = Array.from({ length: DEZENAS }, (_, i) => i + 1);
  var MEDIA_100 = Math.floor(100 * POR_JOGO / DEZENAS);
  function freq(hist, janela) {
    const f = new Array(DEZENAS + 1).fill(0);
    for (let j = Math.max(0, hist.length - janela); j < hist.length; j++) for (const d of hist[j]) f[d]++;
    return f;
  }
  function atraso(hist) {
    const a = new Array(DEZENAS + 1).fill(hist.length);
    for (let j = hist.length - 1; j >= 0; j--) for (const d of hist[j]) if (a[d] === hist.length) a[d] = hist.length - 1 - j;
    return a;
  }
  function faltamNoCiclo(hist) {
    let vistos = /* @__PURE__ */ new Set();
    for (const s of hist) {
      for (const d of s) vistos.add(d);
      if (vistos.size === DEZENAS) vistos = /* @__PURE__ */ new Set();
    }
    return ALL.filter((d) => !vistos.has(d));
  }
  function dezenasDinamicas(din, hist) {
    switch (din) {
      case "L0": {
        const f = freq(hist, 10);
        return ALL.filter((d) => f[d] >= 4);
      }
      case "L1": {
        const f = freq(hist, 10);
        return ALL.filter((d) => f[d] === 3);
      }
      case "L2": {
        const f = freq(hist, 10);
        return ALL.filter((d) => f[d] === 2);
      }
      case "L3": {
        const f = freq(hist, 10);
        return ALL.filter((d) => f[d] === 1);
      }
      case "L4": {
        const f = freq(hist, 10);
        return ALL.filter((d) => f[d] === 0);
      }
      case "MEDIA0": {
        const f = freq(hist, 100);
        return ALL.filter((d) => f[d] === MEDIA_100);
      }
      case "CICLO":
        return faltamNoCiclo(hist);
      case "TOP60":
      case "DOW60": {
        const f = freq(hist, 60), f100 = freq(hist, 100), a = atraso(hist);
        const ord = [...ALL].sort((x, y) => f[y] - f[x] || f100[y] - f100[x] || a[x] - a[y] || x - y);
        return (din === "TOP60" ? ord.slice(0, 10) : ord.slice(-10)).sort((x, y) => x - y);
      }
    }
  }
  var chanceNoGrupo = (n, k) => Cnk(n, k) * Cnk(DEZENAS - n, POR_JOGO - k) / Cnk(DEZENAS, POR_JOGO);
  function maxPorTamanho(n, alvo) {
    let s = 0;
    for (let m = 0; m <= POR_JOGO; m++) {
      s += chanceNoGrupo(n, m);
      if (s >= alvo - 1e-12) return m;
    }
    return POR_JOGO;
  }
  function autoUpdate(filters, hist, base, opt = {}) {
    const alvo = hist.length + 1;
    for (const f of filters) {
      if (f.kind === "ult") f.nums = [...hist[hist.length - 1]];
      if (f.kind === "grp" && f.din) f.nums = dezenasDinamicas(f.din, hist);
      if (opt.linhasAuto && f.kind === "grp" && f.din && /^(L[1-4]|CICLO)$/.test(f.din)) {
        f.min = 0;
        f.max = maxPorTamanho(f.nums.length, opt.linhasAuto);
      }
      if (f.kind === "ac") {
        const b = base.rows.find((x) => x[0] === f.k);
        if (b) {
          f.min = Math.round(b[1] / base.ref * alvo);
          f.max = Math.round(b[2] / base.ref * alvo);
        }
      }
    }
  }
  function valueOf(f, nums, prev, seqPairs = true) {
    switch (f.kind) {
      case "grp":
        return inter(toMask(nums), toMask(f.nums ?? []));
      case "ult": {
        if (!prev) return null;
        return inter(toMask(nums), toMask(prev));
      }
      case "soma":
        return stats(nums).s;
      case "seq":
        return seqPairs ? stats(nums).pairs : stats(nums).best;
      case "amp":
        return stats(nums).amp;
      case "csn":
        return csnOf(nums);
      default:
        return null;
    }
  }
  function compile(filters, hist, opt = {}) {
    const off = new Set(opt.off ?? []);
    const C = { grp: [], ac: [], hist: null, seqP: opt.seqPairs ?? true };
    for (const f of filters) {
      if (f.kind === "other" || off.has(f.name)) continue;
      if (f.kind === "grp" || f.kind === "ult") {
        const m = toMask(f.kind === "ult" ? hist[hist.length - 1] ?? [] : f.nums ?? []);
        C.grp.push({ lo: m.lo, mi: m.mi, hi: m.hi, min: f.min, max: f.max });
      } else if (f.kind === "ac") C.ac.push([f.k ?? 0, f.min, f.max]);
      else C[f.kind] = [f.min, f.max];
    }
    if (C.ac.length) C.hist = opt.histIdx ?? indexar(hist);
    const largura = (g) => g.max - g.min;
    C.grp.sort((a, b) => largura(a) - largura(b));
    return C;
  }

  // ../server/src/engine/matrizes-custo.ts
  var LIMITE_GULOSO = 3e7;
  function custo(v, k, t) {
    const d = k - t, N = Cnk(v, k);
    const viz = d <= 0 ? 1 : d === 1 ? 1 + k * (v - k) : 1 + k * (v - k) + Cnk(k, 2) * Cnk(v - k, 2);
    return N * viz;
  }

  // motor-entry.ts
  var memo = /* @__PURE__ */ new Map();
  function matriz(v, k, t) {
    const ch = `${v}-${k}-${t}`;
    let m = memo.get(ch);
    if (!m) {
      m = k - t <= 0 || t <= 0 || custo(v, k, t) <= LIMITE_GULOSO ? matrizCobertura(v, k, t) : matrizRapida(v, k, t, { candidatos: 16 });
      memo.set(ch, m);
    }
    return m;
  }
  function preparar(clg, hist, base, linhasAuto) {
    const f = parseClg(clg);
    autoUpdate(f, hist, base, linhasAuto ? { linhasAuto: 0.975 } : {});
    return f;
  }
  function gerar(clg, hist, base, p) {
    const f = preparar(clg, hist, base, p.linhasAuto);
    const F = p.usarFiltros ? compile(f, hist, { off: p.desligados }) : { grp: [], ac: [], hist: null };
    const k = POR_JOGO - p.fixas.length;
    if (p.tipo === "quina") {
      const r = run(F, p.tolerancia, p.fixas, p.variaveis, { limite: p.limite });
      return { fechamento: Cnk(p.variaveis.length, k), total: r.total, jogos: r.jogos, garantia: POR_JOGO };
    }
    const jogos = fechar(p.tipo, p.fixas, p.variaveis, matriz);
    const cnt = new Int32Array(POR_JOGO + 1), ok = [];
    let total = 0;
    for (const j of jogos) {
      const m = toMask(j);
      if (falhas(F, j, m.lo, m.mi, m.hi, p.tolerancia, cnt) <= p.tolerancia) {
        total++;
        if (ok.length < p.limite) ok.push(j);
      }
    }
    return { fechamento: jogos.length, total, jogos: ok, garantia: GARANTIA[p.tipo] };
  }
  return __toCommonJS(motor_entry_exports);
})();
