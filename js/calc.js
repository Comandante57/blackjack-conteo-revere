'use strict';
/* =========================================================================
   Modo CALCULADORA: para una mesa real/online. Introduces las cartas que
   ves (crupier, tu mano y las de otros jugadores) y el sistema cuenta,
   recomienda la jugada con desviaciones y calcula el EV de cada acción.
   El conteo persiste entre rondas (y entre recargas) hasta que barajes.
   ========================================================================= */
(function (BJ) {
  const { U } = BJ;
  const S = BJ.Strategy;
  let seq = 0;
  const newHand = () => ({ id: 'k' + (++seq) + '_' + Date.now().toString(36), cards: [], done: false, doubled: false, surrendered: false, fromSplit: false, splitAces: false });

  class Calc {
    constructor(app) {
      this.app = app;
      const saved = U.store.get('bj.calc', null);
      this.counter = new BJ.Counter(app.settings.system, app.settings.decks);
      if (saved) this.counter.load(saved.counter);
      this.rounds = (saved && saved.rounds) || 0;
      this.history = [];
      this.newRoundState();
      this.shuffleArmed = 0;
    }
    get s() { return this.app.settings; }
    emit() { this.app.render(); }
    save() { U.store.set('bj.calc', { counter: this.counter.toJSON(), rounds: this.rounds }); }

    newRoundState() {
      this.dealer = [];
      this.hands = [newHand()];
      this.active = 0;
      this.others = [];
      this.target = 'player';
      this.history = [];
      this.holeId = 'hole_' + (++seq) + '_' + Date.now().toString(36);
      this.upId = 'up_' + (++seq) + '_' + Date.now().toString(36);
    }

    /* Primera carta del crupier: sale boca abajo tras tu primera carta y se voltea
       cuando ya tienes tus dos cartas. */
    get upPending() {
      return this.dealer.length === 0 && this.hands[0].cards.length >= 1;
    }

    /* La carta oculta del crupier existe (boca abajo) desde que termina el reparto inicial
       (tú, crupier, tú) hasta que la introduces: entonces se voltea y se cuenta. */
    get holePending() {
      return this.dealer.length === 1 && this.hands.some(h => h.cards.length >= 2 || h.fromSplit);
    }

    snapshot(op, card) {
      this.history.push({
        op, card,
        dealer: this.dealer.slice(),
        others: this.others.slice(),
        hands: this.hands.map(h => Object.assign({}, h, { cards: h.cards.slice() })),
        active: this.active, target: this.target
      });
      if (this.history.length > 300) this.history.shift();
    }

    get hand() { return this.hands[this.active]; }

    setTarget(t) { this.target = t; this.app.audio.tick(); this.emit(); }
    cycleTarget() {
      const order = ['player', 'dealer', 'table'];
      this.setTarget(order[(order.indexOf(this.target) + 1) % order.length]);
    }

    add(rank) {
      const suits = BJ.cfg.SUITS;
      const card = BJ.makeCard(rank, suits[U.rand(4)], true);
      if (this.counter.remainingOf(card.v) <= 0) {
        this.app.toast(`Ya no quedan cartas de valor ${rank === 'A' ? 'As' : card.v} en el sabot`);
        return;
      }
      this.snapshot('add', card);
      this.counter.observe(card);
      const where = this.target;
      if (where === 'dealer') {
        if (this.upPending) card.id = this.upId;          // misma carta: se voltea con animación
        else if (this.holePending) card.id = this.holeId;
        this.dealer.push(card);
      }
      else if (where === 'table') this.others.push(card);
      else { const h = this.hand; h.cards.push(card); h.done = false; }
      this.afterAdd(where);
      this.save();
      this.app.audio.card();
      this.emit();
    }

    /* Blackjack natural: As + carta de 10 en tus dos primeras cartas (sin separar) */
    isNatural(h = this.hands[0]) {
      return !!h && this.hands.length === 1 && !h.fromSplit && h.cards.length === 2 && U.handValue(h.cards).total === 21;
    }

    afterAdd(where) {
      const h0 = this.hands[0];
      if (where === 'player' && this.isNatural(h0) && !h0.done) {
        h0.done = true;
        this.app.audio.win();
        if (this.s.autoFlow) this.target = 'dealer'; // falta voltear / revelar al crupier
        return;
      }
      if (!this.s.autoFlow) return;
      if (this.hands.length === 1) {
        if (where === 'player' && h0.cards.length === 1 && this.dealer.length === 0) { this.target = 'player'; return; }
        if (where === 'player' && h0.cards.length === 2 && this.dealer.length === 0) { this.target = 'dealer'; return; }
        if (where === 'dealer' && this.dealer.length === 1 && !h0.done) { this.target = 'player'; return; }
      }
      if (where === 'player') {
        const h = this.hand;
        const t = U.handValue(h.cards).total;
        if (t >= 21 || (h.doubled && h.cards.length >= 3) || (h.splitAces && h.cards.length >= 2)) {
          h.done = true;
          this.advance();
        }
      }
    }

    advance() {
      const i = this.hands.findIndex(h => !h.done);
      if (i < 0) this.target = 'dealer';
      else { this.active = i; this.target = 'player'; }
    }

    available(h = this.hand) {
      if (!h) return {};
      const n = h.cards.length;
      return {
        hit: n >= 2 && !h.done,
        stand: n >= 2 && !h.done,
        double: n === 2 && !h.done && !h.splitAces && (!h.fromSplit || this.s.das),
        split: n === 2 && !h.done && h.cards[0].v === h.cards[1].v && this.hands.length < 4 && !h.splitAces,
        surrender: this.s.surrender && n === 2 && !h.done && this.hands.length === 1 && !h.fromSplit,
        insurance: n === 2 && (!h.done || this.isNatural(h)) && this.hands.length === 1 && this.dealer.length === 1 && this.dealer[0].v === 11
      };
    }

    act(action) {
      const h = this.hand;
      const a = this.available(h);
      if (!h || !a[action]) return;
      this.snapshot(action);
      if (action === 'hit') {
        this.target = 'player';
      } else if (action === 'stand') {
        h.done = true;
        this.advance();
      } else if (action === 'double') {
        h.doubled = true;
        this.target = 'player';
      } else if (action === 'split') {
        const c2 = h.cards.pop();
        const nh = newHand();
        nh.cards = [c2];
        nh.fromSplit = h.fromSplit = true;
        nh.splitAces = h.splitAces = c2.v === 11;
        this.hands.splice(this.active + 1, 0, nh);
        this.target = 'player';
      } else if (action === 'insurance') {
        h.insured = !h.insured;
        this.app.toast(h.insured ? 'Seguro tomado (paga 2:1 si el crupier tiene Blackjack)' : 'Seguro quitado');
      } else if (action === 'surrender') {
        h.surrendered = true;
        h.done = true;
        this.advance();
      }
      this.app.audio.tick();
      this.emit();
    }

    selectHand(i) {
      if (!this.hands[i]) return;
      this.active = i;
      this.target = 'player';
      this.emit();
    }

    removeCard(id) {
      if ((id === this.holeId && this.dealer.length < 2) || (id === this.upId && !this.dealer.length)) { this.setTarget('dealer'); return; }
      const find = arr => arr.findIndex(c => c.id === id);
      let card = null;
      const take = arr => { const i = find(arr); if (i >= 0) { card = arr[i]; return i; } return -1; };
      this.snapshot('remove');
      let i;
      if ((i = take(this.dealer)) >= 0) this.dealer.splice(i, 1);
      else if ((i = take(this.others)) >= 0) this.others.splice(i, 1);
      else for (const h of this.hands) if ((i = take(h.cards)) >= 0) { h.cards.splice(i, 1); h.done = false; break; }
      if (!card) { this.history.pop(); return; }
      this.history[this.history.length - 1].card = card;
      this.counter.unobserve(card);
      this.save();
      this.emit();
    }

    undo() {
      const s = this.history.pop();
      if (!s) { this.app.toast('Nada que deshacer'); return; }
      if (s.op === 'add' && s.card) this.counter.unobserve(s.card);
      if (s.op === 'remove' && s.card) this.counter.observe(s.card);
      this.dealer = s.dealer; this.others = s.others; this.hands = s.hands;
      this.active = s.active; this.target = s.target;
      this.save();
      this.emit();
    }

    newRound() {
      const seen = this.dealer.length + this.others.length + this.hands.reduce((a, h) => a + h.cards.length, 0);
      if (seen) this.rounds++;
      this.newRoundState();
      this.save();
      this.app.toast('Nueva ronda · el conteo continúa');
      this.emit();
    }

    shuffle(force) {
      const now = Date.now();
      if (!force && now - this.shuffleArmed > 2500) {
        this.shuffleArmed = now;
        this.app.toast('Pulsa <b>Barajar</b> otra vez para poner el conteo a 0');
        return;
      }
      this.shuffleArmed = 0;
      this.counter.reset();
      this.rounds = 0;
      this.newRoundState();
      this.save();
      this.app.audio.shuffle();
      this.app.toast('Sabot nuevo · conteo a 0');
      this.emit();
    }

    ctx() {
      return { tc: this.counter.tc, scale: this.counter.sys.scale, sys: this.counter.sys.short, rules: this.app.rules };
    }

    bjInfo() {
      if (!this.isNatural()) return null;
      const up = this.dealer[0];
      const two = this.dealer.slice(0, 2);
      const dealerBJ = two.length === 2 && U.handValue(two).total === 21;
      const ins = up && up.v === 11 && this.dealer.length === 1 ? BJ.Strategy.insurance(this.counter, this.counter.sys.scale, this.counter.sys.short) : null;
      return {
        pays: this.s.bjPays, up: up ? up.v : null, dealerBJ,
        resolved: this.dealer.length >= 2 || (up && up.v < 10),
        evenMoney: ins, insured: !!this.hands[0].insured
      };
    }

    view() {
      const up = this.dealer[0];
      const h = this.hand;
      const avail = this.available(h);
      const ready = up && h && h.cards.length >= 2 && !h.done && U.handValue(h.cards).total < 21;
      const rec = up && h && h.cards.length >= 2 && !h.done ? S.recommend({
        cards: h.cards, up: up.v, fromSplit: h.fromSplit,
        canDouble: avail.double, canSplit: avail.split, canSurrender: avail.surrender
      }, this.ctx()) : null;
      const ana = ready ? S.analyze({ cards: h.cards, up: up.v, avail, p: this.counter.probs(), rules: this.app.rules }) : null;
      const ins = up && up.v === 11 && this.dealer.length === 1 && this.hands.length === 1 && this.hands[0].cards.length === 2
        ? S.insurance(this.counter, this.counter.sys.scale, this.counter.sys.short) : null;

      const multi = this.hands.length > 1;
      const hands = this.hands.map((x, i) => ({
        id: x.id, cards: x.cards, total: U.totalText(x.cards), bet: null,
        active: multi && i === this.active,
        dim: multi && i !== this.active,
        targeted: this.target === 'player' && i === this.active,
        bj: this.isNatural(x),
        tag: this.isNatural(x) ? { text: 'Blackjack', kind: 'win' } : x.surrendered ? { text: 'Rendida', kind: 'muted' } : x.insured && !x.done ? { text: 'Asegurada', kind: 'muted' } : x.doubled ? { text: 'Doblada', kind: 'muted' } : x.done ? { text: 'Plantada', kind: 'muted' } : null,
        index: i
      }));
      const dTotal = U.handValue(this.dealer).total;

      return {
        mode: 'calc',
        counter: this.counter,
        progress: this.counter.progress,
        top: 'Calculadora',
        sub: `Ronda ${this.rounds + 1}`,
        dealer: {
          cards: this.upPending ? [{ id: this.upId, rank: '?', suit: 's', v: 0, faceUp: false, tilt: '-0.6', placeholder: true }]
            : this.holePending ? this.dealer.concat([{ id: this.holeId, rank: '?', suit: 's', v: 0, faceUp: false, tilt: '0.6', placeholder: true }]) : this.dealer,
          total: U.totalText(this.dealer), targeted: this.target === 'dealer', bust: dTotal > 21
        },
        hands,
        others: this.others,
        target: this.target,
        middle: { kind: 'calc', bj: this.bjInfo(), rec, ana, ins, others: this.others, target: this.target, hole: this.holePending, upHidden: this.upPending, empty: !this.dealer.length && !h.cards.length },
        controls: { kind: 'calc', avail, rec: this.s.hints && rec ? rec.action : null, target: this.target,
          insRec: this.s.hints && ins && ins.take && !h.insured, insured: !!(h && h.insured) },
        rec, ana, ins
      };
    }
  }

  BJ.Calc = Calc;
})(window.BJ);
