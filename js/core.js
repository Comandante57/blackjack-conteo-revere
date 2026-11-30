'use strict';
/* =========================================================================
   Utilidades, Sabot (shoe) y Contador de cartas.
   ========================================================================= */
(function (BJ) {
  const { VALUES, SYSTEMS, rankValue } = BJ.cfg;

  /* ---------------------------- Utilidades ---------------------------- */
  const U = {};
  U.$ = (s, r = document) => r.querySelector(s);
  U.h = (tag, cls, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  };
  U.sleep = ms => new Promise(r => setTimeout(r, ms));
  U.clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  U.rand = n => {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return Math.floor((a[0] / 4294967296) * n);
  };
  U.fmt = n => Number(n).toLocaleString('es-MX', { maximumFractionDigits: 1 });
  U.signed = (n, d = 1) => {
    const v = Number(n.toFixed(d));
    return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
  };
  U.pct = (n, d = 2) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n * 100).toFixed(d) + '%';
  U.store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } }
  };

  /* Valor de una mano: total óptimo y si es blanda */
  U.handValue = cards => {
    let t = 0, aces = 0;
    for (const c of cards) { if (c.v === 11) { aces++; t += 1; } else t += c.v; }
    let soft = false;
    if (aces && t + 10 <= 21) { t += 10; soft = true; }
    return { total: t, soft };
  };
  U.totalText = cards => {
    if (!cards.length) return '';
    const { total, soft } = U.handValue(cards);
    return soft && total < 21 ? `${total - 10}/${total}` : String(total);
  };

  let seq = 0;
  BJ.makeCard = (rank, suit, faceUp = true) => ({
    id: 'c' + (++seq) + '_' + Date.now().toString(36),
    rank, suit, v: rankValue(rank), faceUp,
    tilt: ((U.rand(1000) / 1000) * 3.2 - 1.6).toFixed(2)
  });

  /* ------------------------------ Sabot ------------------------------ */
  class Shoe {
    constructor(decks, penetration) {
      this.decks = decks;
      this.penetration = penetration;
      this.build();
    }
    build() {
      const cards = [];
      for (let d = 0; d < this.decks; d++)
        for (const s of BJ.cfg.SUITS)
          for (const r of BJ.cfg.RANKS) cards.push([r, s]);
      // Fisher–Yates con aleatoriedad criptográfica
      for (let i = cards.length - 1; i > 0; i--) {
        const j = U.rand(i + 1);
        [cards[i], cards[j]] = [cards[j], cards[i]];
      }
      this.cards = cards;
      this.pos = 0;
      this.cut = Math.floor(cards.length * this.penetration);
    }
    get empty() { return this.pos >= this.cards.length; }
    get needsShuffle() { return this.pos >= this.cut; }
    get progress() { return this.pos / this.cut; }
    draw() {
      const [r, s] = this.cards[this.pos++];
      return BJ.makeCard(r, s, true);
    }
  }

  /* ----------------------------- Contador ----------------------------- */
  class Counter {
    constructor(systemKey, decks) {
      this.decks = decks;
      this.setSystem(systemKey);
      this.reset();
    }
    setSystem(k) {
      this.sysKey = SYSTEMS[k] ? k : 'rapc';
      this.sys = SYSTEMS[this.sysKey];
      if (this.seen) this.recompute();
    }
    reset() {
      this.seen = {};
      VALUES.forEach(v => (this.seen[v] = 0));
      this.n = 0;
      this.rc = 0;
    }
    recompute() {
      this.n = 0; this.rc = 0;
      VALUES.forEach(v => { this.n += this.seen[v]; this.rc += this.seen[v] * this.sys.values[v]; });
    }
    fullOf(v) { return (v === 10 ? 16 : 4) * this.decks; }
    remainingOf(v) { return Math.max(0, this.fullOf(v) - this.seen[v]); }
    observe(card) { this.seen[card.v]++; this.n++; this.rc += this.sys.values[card.v]; }
    unobserve(card) {
      if (this.seen[card.v] <= 0) return;
      this.seen[card.v]--; this.n--; this.rc -= this.sys.values[card.v];
    }
    get total() { return this.decks * 52; }
    get remaining() { return Math.max(0, this.total - this.n); }
    get decksLeft() { return Math.max(this.remaining / 52, 0.25); }
    get tc() { return this.rc / this.decksLeft; }
    get tcEq() { return this.tc / this.sys.scale; } // equivalente Hi-Lo
    get hiloRc() { return VALUES.reduce((a, v) => a + this.seen[v] * BJ.cfg.HILO[v], 0); }
    get progress() { return this.n / this.total; }

    probs() {
      const p = {};
      let tot = 0;
      VALUES.forEach(v => { p[v] = this.remainingOf(v); tot += p[v]; });
      VALUES.forEach(v => { p[v] = tot ? p[v] / tot : (v === 10 ? 4 / 13 : 1 / 13); });
      return p;
    }
    tenDensity() {
      const r = this.remaining;
      return r ? this.remainingOf(10) / r : 4 / 13;
    }

    /* Ventaja base aproximada de la casa según reglas (fuente: tablas de efecto de reglas) */
    static baseEdge(rules) {
      let e = -0.0043; // 8 mazos, S17, DAS, 3:2, sin rendición
      e += ({ 1: 0.0048, 2: 0.0019, 4: 0.0006, 6: 0.0003, 8: 0 })[rules.decks] || 0;
      if (rules.h17) e -= 0.0022;
      if (!rules.das) e -= 0.0014;
      if (rules.surrender) e += rules.h17 ? 0.0009 : 0.0007;
      if (rules.bjPays < 1.5) e -= 0.0139;
      return e;
    }
    edge(rules) { return Counter.baseEdge(rules) + 0.005 * this.tcEq; }
    betUnits(spread) {
      const t = Math.floor(this.tcEq);
      if (t < 2) return 1;
      return U.clamp(1 + 2 * (t - 1), 1, spread);
    }
    kelly(bankroll, rules) {
      const e = this.edge(rules);
      return e > 0 ? bankroll * e / 1.33 : 0;
    }
    toJSON() { return { seen: this.seen, decks: this.decks }; }
    load(o) {
      if (!o || !o.seen) return;
      VALUES.forEach(v => (this.seen[v] = Math.max(0, o.seen[v] | 0)));
      this.recompute();
    }
  }

  BJ.U = U;
  BJ.Shoe = Shoe;
  BJ.Counter = Counter;
})(window.BJ);
