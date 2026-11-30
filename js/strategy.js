'use strict';
/* =========================================================================
   Estrategia básica multi-mazo + desviaciones (Illustrious 18 / Fab 4)
   escaladas al sistema de conteo elegido, y motor de valor esperado (EV)
   dependiente de la composición restante del sabot.
   ========================================================================= */
(function (BJ) {
  const { U } = BJ;
  const VALS = BJ.cfg.VALUES;

  const NAMES = {
    hit: 'Pedir', stand: 'Plantarse', double: 'Doblar', split: 'Separar',
    surrender: 'Rendirse', insurance: 'Seguro', 'no-insurance': 'Sin seguro'
  };
  const upName = up => (up === 11 ? 'A' : String(up));

  /* ------------------------- Tablas básicas ------------------------- */
  function hardCode(t, up, r) {
    if (t <= 8) return 'H';
    if (t === 9) return up >= 3 && up <= 6 ? 'D' : 'H';
    if (t === 10) return up <= 9 ? 'D' : 'H';
    if (t === 11) return up <= 10 || r.h17 ? 'D' : 'H';
    if (t === 12) return up >= 4 && up <= 6 ? 'S' : 'H';
    if (t <= 16) return up <= 6 ? 'S' : 'H';
    return 'S';
  }
  function softCode(t, up, r) {
    if (t >= 20) return 'S';
    if (t === 19) return r.h17 && up === 6 ? 'Ds' : 'S';
    if (t === 18) {
      if (up >= 3 && up <= 6) return 'Ds';
      if (up === 2) return r.h17 ? 'Ds' : 'S';
      if (up <= 8) return 'S';
      return 'H';
    }
    if (t === 17) return up >= 3 && up <= 6 ? 'D' : 'H';
    if (t >= 15) return up >= 4 && up <= 6 ? 'D' : 'H';
    if (t >= 13) return up >= 5 && up <= 6 ? 'D' : 'H';
    return 'H';
  }
  function pairSplits(v, up, r) {
    switch (v) {
      case 11: return true;
      case 10: return false;
      case 9: return [2, 3, 4, 5, 6, 8, 9].includes(up);
      case 8: return true;
      case 7: return up <= 7;
      case 6: return r.das ? up <= 6 : up >= 3 && up <= 6;
      case 5: return false;
      case 4: return r.das && (up === 5 || up === 6);
      case 3:
      case 2: return r.das ? up <= 7 : up >= 4 && up <= 7;
    }
    return false;
  }
  function resolve(code, h) {
    if (code === 'H') return 'hit';
    if (code === 'S') return 'stand';
    if (code === 'D') return h.canDouble ? 'double' : 'hit';
    if (code === 'Ds') return h.canDouble ? 'double' : 'stand';
    return 'hit';
  }

  function describe(cards, up) {
    const { total, soft } = U.handValue(cards);
    const pair = cards.length === 2 && cards[0].v === cards[1].v;
    const r = cards[0].v === 11 ? 'Ases' : cards[0].v === 10 ? 'dieces' : cards[0].rank + 's';
    const left = pair ? `Par de ${r}` : `${soft ? 'Blanda' : 'Dura'} ${total}`;
    return `${left} vs ${upName(up)}`;
  }

  /**
   * h: { cards, up, fromSplit, canDouble, canSplit, canSurrender }
   * ctx: { tc, scale, sys, rules }
   */
  function recommend(h, ctx) {
    const { cards, up } = h;
    if (!cards || cards.length < 2 || !up) return null;
    const r = ctx.rules;
    const { total: t, soft } = U.handValue(cards);
    if (t > 21) return null;
    const desc = describe(cards, up);
    const mk = (action, reason, dev) => ({ action, label: NAMES[action], reason, dev: dev || null, desc });

    if (cards.length === 2 && t === 21 && !h.fromSplit) return mk('stand', 'Blackjack natural');
    if (t === 21) return mk('stand', 'Tienes 21');

    const I = i => Math.round(i * ctx.scale) + 0;
    const ge = i => ctx.tc >= I(i);
    const lt = i => ctx.tc < I(i);
    const dev = (action, i, dir, basic) =>
      mk(action, `Desviación: ${NAMES[action].toLowerCase()} con ${ctx.sys} ${dir} ${U.signed(I(i), 0)}`,
        { idx: I(i), dir, basic, basicLabel: NAMES[basic] });

    const pairV = cards.length === 2 && cards[0].v === cards[1].v ? cards[0].v : 0;

    /* 1) Rendición (Fab 4 + básica) */
    if (h.canSurrender && r.surrender && !soft) {
      let basicR = (t === 16 && pairV !== 8 && up >= 9) || (t === 15 && up === 10) ||
        (r.h17 && up === 11 && (t === 15 || t === 17));
      if (t === 14 && up === 10 && ge(3)) return dev('surrender', 3, '≥', 'hit');
      if (t === 15 && up === 9 && ge(2)) return dev('surrender', 2, '≥', 'hit');
      if (t === 15 && up === 11 && !r.h17 && ge(1)) return dev('surrender', 1, '≥', 'hit');
      if (t === 15 && up === 10 && lt(0)) return dev('hit', 0, '<', 'surrender');
      if (basicR) return mk('surrender', 'Estrategia básica: rendirse');
    }

    /* 2) Pares */
    if (pairV && h.canSplit) {
      if (pairV === 10) {
        if (up === 5 && ge(5)) return dev('split', 5, '≥', 'stand');
        if (up === 6 && ge(4)) return dev('split', 4, '≥', 'stand');
      } else if (pairSplits(pairV, up, r)) {
        return mk('split', 'Estrategia básica: separar');
      }
    }

    /* 3) Manos blandas */
    if (soft) {
      const a = resolve(softCode(t, up, r), h);
      return mk(a, `Estrategia básica: ${NAMES[a].toLowerCase()}`);
    }

    /* 4) Manos duras con desviaciones */
    const basic = resolve(hardCode(t, up, r), h);
    const n2 = cards.length === 2;
    if (h.canDouble && n2) {
      if (t === 10 && up === 10 && ge(4)) return dev('double', 4, '≥', basic);
      if (t === 10 && up === 11 && ge(r.h17 ? 3 : 4)) return dev('double', r.h17 ? 3 : 4, '≥', basic);
      if (t === 11 && up === 11 && !r.h17 && ge(1)) return dev('double', 1, '≥', basic);
      if (t === 9 && up === 2 && ge(1)) return dev('double', 1, '≥', basic);
      if (t === 9 && up === 7 && ge(3)) return dev('double', 3, '≥', basic);
    }
    if (t === 16 && up === 10 && ge(0)) return dev('stand', 0, '≥', basic);
    if (t === 16 && up === 9 && ge(5)) return dev('stand', 5, '≥', basic);
    if (t === 15 && up === 10 && ge(4)) return dev('stand', 4, '≥', basic);
    if (t === 12 && up === 3 && ge(2)) return dev('stand', 2, '≥', basic);
    if (t === 12 && up === 2 && ge(3)) return dev('stand', 3, '≥', basic);
    if (t === 13 && up === 2 && lt(-1)) return dev('hit', -1, '<', basic);
    if (t === 13 && up === 3 && lt(-2)) return dev('hit', -2, '<', basic);
    if (t === 12 && up === 4 && lt(0)) return dev('hit', 0, '<', basic);
    if (t === 12 && up === 5 && lt(-2)) return dev('hit', -2, '<', basic);
    if (t === 12 && up === 6 && lt(-1)) return dev('hit', -1, '<', basic);

    return mk(basic, `Estrategia básica: ${NAMES[basic].toLowerCase()}`);
  }

  /* Seguro: exacto por composición (densidad de dieces > 1/3) */
  function insurance(counter, scale, sys) {
    const d = counter.tenDensity();
    const take = d > 1 / 3;
    return {
      take, density: d, idx: Math.round(3 * scale),
      ev: 0.5 * (3 * d - 1),
      reason: `Densidad de dieces ${(d * 100).toFixed(1)}% ${take ? '>' : '≤'} 33,3% · índice ${sys} ≥ ${Math.round(3 * scale)}`
    };
  }

  /* ------------------------------ EV ------------------------------ */
  function add(t, s, v) {
    if (v === 11) { if (t + 11 <= 21) return [t + 11, true]; t += 1; } else t += v;
    if (t > 21 && s) { t -= 10; s = false; }
    return [t, s];
  }

  /* Distribución final del crupier [17,18,19,20,21,bust] condicionada a que no tenga BJ (peek) */
  function dealerDist(up, p, h17) {
    const memo = new Map();
    const rec = (t, s) => {
      if (t > 21) return [0, 0, 0, 0, 0, 1];
      if (t >= 18 || (t === 17 && !(s && h17))) { const o = [0, 0, 0, 0, 0, 0]; o[t - 17] = 1; return o; }
      const key = t * 2 + (s ? 1 : 0);
      if (memo.has(key)) return memo.get(key);
      const out = [0, 0, 0, 0, 0, 0];
      for (const v of VALS) {
        if (!p[v]) continue;
        const [nt, ns] = add(t, s, v);
        const r = rec(nt, ns);
        for (let i = 0; i < 6; i++) out[i] += p[v] * r[i];
      }
      memo.set(key, out);
      return out;
    };
    const q = Object.assign({}, p);
    if (up === 11) q[10] = 0;
    if (up === 10) q[11] = 0;
    const z = VALS.reduce((a, v) => a + q[v], 0) || 1;
    const [t0, s0] = up === 11 ? [11, true] : [up, false];
    const out = [0, 0, 0, 0, 0, 0];
    for (const v of VALS) {
      const pv = q[v] / z;
      if (!pv) continue;
      const [t, s] = add(t0, s0, v);
      const r = rec(t, s);
      for (let i = 0; i < 6; i++) out[i] += pv * r[i];
    }
    return out;
  }

  /**
   * Analiza el EV (por unidad de apuesta original) de cada acción disponible.
   * Aproximación de composición fija (sin quitar cartas durante la mano).
   */
  function analyze({ cards, up, avail, p, rules }) {
    if (!cards || cards.length < 2 || !up) return null;
    const { total, soft } = U.handValue(cards);
    if (total > 21) return null;
    const dd = dealerDist(up, p, rules.h17);
    const standEV = t => {
      if (t > 21) return -1;
      let ev = dd[5];
      for (let d = 17; d <= 21; d++) { const pd = dd[d - 17]; if (t > d) ev += pd; else if (t < d) ev -= pd; }
      return ev;
    };
    const memo = new Map();
    const hitEV = (t, s) => {
      const key = t * 2 + (s ? 1 : 0);
      if (memo.has(key)) return memo.get(key);
      let ev = 0;
      for (const v of VALS) {
        if (!p[v]) continue;
        const [nt, ns] = add(t, s, v);
        ev += p[v] * (nt > 21 ? -1 : Math.max(standEV(nt), hitEV(nt, ns)));
      }
      memo.set(key, ev);
      return ev;
    };
    const dblEV = (t, s) => {
      let ev = 0;
      for (const v of VALS) { if (!p[v]) continue; const [nt] = add(t, s, v); ev += p[v] * (nt > 21 ? -2 : 2 * standEV(nt)); }
      return ev;
    };

    const ev = { stand: standEV(total) };
    if (total < 21) ev.hit = hitEV(total, soft);
    if (avail.double) ev.double = dblEV(total, soft);
    if (avail.surrender) ev.surrender = -0.5;
    if (avail.split) {
      const v = cards[0].v;
      const [t0, s0] = v === 11 ? [11, true] : [v, false];
      let e = 0;
      for (const w of VALS) {
        if (!p[w]) continue;
        const [t, s] = add(t0, s0, w);
        let best;
        if (v === 11) best = standEV(t);
        else {
          best = standEV(t);
          if (t < 21) best = Math.max(best, hitEV(t, s));
          if (rules.das) best = Math.max(best, dblEV(t, s));
        }
        e += p[w] * best;
      }
      ev.split = 2 * e;
    }
    let best = null;
    for (const k in ev) if (best === null || ev[k] > ev[best]) best = k;
    return { ev, best, dealer: dd };
  }

  BJ.Strategy = { recommend, insurance, analyze, dealerDist, NAMES, describe };
})(window.BJ);
