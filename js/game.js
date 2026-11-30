'use strict';
/* =========================================================================
   Modo JUEGO: simulador completo con sabot real, apuestas y entrenador.
   El contador sólo "ve" las cartas boca arriba (la carta oculta del
   crupier se cuenta cuando se descubre).
   ========================================================================= */
(function (BJ) {
  const { U } = BJ;
  const S = BJ.Strategy;

  let handSeq = 0;
  const newHand = bet => ({
    id: 'h' + (++handSeq), cards: [], bet, done: false, doubled: false,
    busted: false, surrendered: false, fromSplit: false, splitAces: false, outcome: null
  });

  class Game {
    constructor(app) {
      this.app = app;
      this.state = 'betting'; // betting | dealing | insurance | player | dealer | over
      this.hands = [];
      this.dealer = [];
      this.active = 0;
      this.busy = false;
      this.insurance = 0;
      this.result = null;
      this.roundLog = [];
      this.autoDeal = false;
      this.lastBet = 25;
      this.chipIndex = U.clamp(app.profile.chipIndex ?? 2, 0, BJ.cfg.CHIPS.length - 1);
      this.counter = new BJ.Counter(this.s.system, this.s.decks);
      this.shoe = new BJ.Shoe(this.s.decks, this.s.penetration);
      this.pendingShoe = false;
    }
    get s() { return this.app.settings; }
    get p() { return this.app.profile; }
    get hand() { return this.hands[this.active]; }
    get up() { return this.dealer[0]; }
    get chipValue() { return BJ.cfg.CHIPS[this.chipIndex].v; }

    emit() { this.app.render(); }
    delay() { return ({ fast: 170, normal: 330, slow: 520 })[this.s.speed] || 330; }

    resetShoe(announce = true) {
      this.shoe = new BJ.Shoe(this.s.decks, this.s.penetration);
      this.counter.decks = this.s.decks;
      this.counter.reset();
      this.pendingShoe = false;
      if (announce) this.app.toast('Sabot barajado · el conteo vuelve a 0');
      this.app.audio.shuffle();
    }

    setChip(i) {
      const n = BJ.cfg.CHIPS.length;
      this.chipIndex = ((i % n) + n) % n;
      this.p.chipIndex = this.chipIndex;
      this.app.audio.tick();
      this.emit();
    }

    suggestedBet() {
      const units = this.counter.betUnits(this.s.spread);
      return { units, amount: units * this.s.unit };
    }

    async draw(arr, faceUp = true) {
      if (this.shoe.empty) this.resetShoe(true);
      const c = this.shoe.draw();
      c.faceUp = faceUp;
      if (faceUp) this.counter.observe(c);
      arr.push(c);
      this.app.audio.card();
      this.emit();
      await U.sleep(this.delay());
      return c;
    }

    /* ----------------------------- Ronda ----------------------------- */
    async deal(amount) {
      if (this.busy) return;
      if (this.state === 'over') this.clearTable(false);
      if (this.state !== 'betting') return;
      amount = amount ?? this.chipValue;
      if (amount > this.p.bankroll) { this.app.toast('Saldo insuficiente para esa ficha'); this.autoDeal = false; return; }
      this.busy = true;
      try {
        if (this.pendingShoe || this.shoe.needsShuffle) {
          this.resetShoe(true);
          this.emit();
          await U.sleep(450);
        }
        this.lastBet = amount;
        this.p.bankroll -= amount;
        this.hands = [newHand(amount)];
        this.active = 0;
        this.dealer = [];
        this.insurance = 0;
        this.result = null;
        this.roundLog = [];
        this.state = 'dealing';
        this.app.audio.chip();
        this.emit();
        await U.sleep(220);
        const h = this.hands[0];
        await this.draw(h.cards);
        await this.draw(this.dealer);
        await this.draw(h.cards);
        await this.draw(this.dealer, false);
        if (this.up.v === 11) {
          this.state = 'insurance';
          return;
        }
        await this.afterInsurance();
      } finally {
        this.busy = false;
        this.emit();
      }
    }

    async resolveInsurance(take) {
      if (this.state !== 'insurance' || this.busy) return;
      this.busy = true;
      try {
        const rec = this.insuranceRec();
        this.logDecision(take ? 'insurance' : 'no-insurance', rec.take ? 'insurance' : 'no-insurance', rec.reason, 'Seguro vs A');
        if (take) {
          const cost = this.hands[0].bet / 2;
          if (cost <= this.p.bankroll) { this.p.bankroll -= cost; this.insurance = cost; this.app.audio.chip(); }
        }
        await this.afterInsurance();
      } finally {
        this.busy = false;
        this.emit();
      }
    }

    async afterInsurance() {
      const up = this.up.v, hole = this.dealer[1];
      const dealerBJ = (up === 11 && hole.v === 10) || (up === 10 && hole.v === 11);
      if ((up === 11 || up === 10) && dealerBJ) {
        await U.sleep(this.delay());
        await this.revealHole();
        return this.settle();
      }
      if (this.insurance) this.app.toast('El crupier no tiene Blackjack · pierdes el seguro');
      const h = this.hands[0];
      if (this.isNatural(h)) { h.done = true; return this.dealerTurn(); }
      this.state = 'player';
      this.emit();
    }

    async revealHole() {
      const hole = this.dealer[1];
      if (hole && !hole.faceUp) {
        hole.faceUp = true;
        this.counter.observe(hole);
        this.app.audio.card();
        this.emit();
        await U.sleep(this.delay() + 120);
      }
    }

    isNatural(h) {
      return h.cards.length === 2 && !h.fromSplit && this.hands.length === 1 && U.handValue(h.cards).total === 21;
    }

    available(h = this.hand) {
      if (!h || this.state !== 'player') return {};
      const n = h.cards.length, bank = this.p.bankroll;
      return {
        hit: true,
        stand: true,
        double: n === 2 && !h.splitAces && (!h.fromSplit || this.s.das) && bank >= h.bet,
        split: n === 2 && h.cards[0].v === h.cards[1].v && this.hands.length < 4 && bank >= h.bet && !h.splitAces,
        surrender: this.s.surrender && n === 2 && this.hands.length === 1 && !h.fromSplit
      };
    }

    ctx() {
      return { tc: this.counter.tc, scale: this.counter.sys.scale, sys: this.counter.sys.short, rules: this.app.rules };
    }

    recommend() {
      const h = this.hand;
      if (!h || this.state !== 'player' || !this.up) return null;
      const a = this.available(h);
      return S.recommend({
        cards: h.cards, up: this.up.v, fromSplit: h.fromSplit,
        canDouble: a.double, canSplit: a.split, canSurrender: a.surrender
      }, this.ctx());
    }

    analyze() {
      const h = this.hand;
      if (!h || this.state !== 'player' || !this.up) return null;
      return S.analyze({ cards: h.cards, up: this.up.v, avail: this.available(h), p: this.counter.probs(), rules: this.app.rules });
    }

    insuranceRec() {
      return S.insurance(this.counter, this.counter.sys.scale, this.counter.sys.short);
    }

    logDecision(got, expected, reason, desc) {
      const ok = got === expected;
      const entry = { ok, got, expected, reason, desc, tc: this.counter.tc };
      this.roundLog.push(entry);
      const st = this.p.stats;
      st.decisions++;
      if (ok) st.correct++;
      this.p.log.unshift(entry);
      this.p.log.length = Math.min(this.p.log.length, 40);
      if (!ok && this.s.coach) {
        this.app.toast(`Lo óptimo era <b>${S.NAMES[expected]}</b> · ${reason}`, 3200);
      }
    }

    async act(action) {
      if (this.state !== 'player' || this.busy) return;
      const h = this.hand;
      const avail = this.available(h);
      if (!avail[action]) return;
      this.busy = true;
      try {
        const rec = this.recommend();
        if (rec) this.logDecision(action, rec.action, rec.reason, rec.desc);

        if (action === 'hit') {
          await this.draw(h.cards);
          const t = U.handValue(h.cards).total;
          if (t >= 21) { h.busted = t > 21; h.done = true; }
        } else if (action === 'stand') {
          h.done = true;
        } else if (action === 'double') {
          this.p.bankroll -= h.bet;
          h.bet *= 2;
          h.doubled = true;
          this.app.audio.chip();
          await this.draw(h.cards);
          h.busted = U.handValue(h.cards).total > 21;
          h.done = true;
        } else if (action === 'split') {
          this.p.bankroll -= h.bet;
          const c2 = h.cards.pop();
          const nh = newHand(h.bet);
          nh.cards = [c2];
          nh.fromSplit = h.fromSplit = true;
          nh.splitAces = h.splitAces = c2.v === 11;
          this.hands.splice(this.active + 1, 0, nh);
          this.app.audio.chip();
          this.emit();
          await U.sleep(this.delay());
          await this.draw(h.cards);
          if (h.splitAces || U.handValue(h.cards).total === 21) h.done = true;
        } else if (action === 'surrender') {
          h.surrendered = true;
          h.done = true;
          this.p.bankroll += h.bet / 2;
        }
        if (h.done) await this.advance();
      } finally {
        this.busy = false;
        this.emit();
      }
    }

    async advance() {
      for (;;) {
        const i = this.hands.findIndex(x => !x.done);
        if (i < 0) return this.dealerTurn();
        this.active = i;
        const h = this.hands[i];
        if (h.cards.length === 1) {
          this.emit();
          await U.sleep(this.delay() * 0.6);
          await this.draw(h.cards);
          if (h.splitAces || U.handValue(h.cards).total === 21) { h.done = true; continue; }
        }
        this.state = 'player';
        this.emit();
        return;
      }
    }

    dealerShouldHit() {
      const { total, soft } = U.handValue(this.dealer);
      return total < 17 || (total === 17 && soft && this.s.h17);
    }

    async dealerTurn() {
      this.state = 'dealer';
      this.emit();
      await U.sleep(this.delay() * 0.6);
      await this.revealHole();
      const live = this.hands.some(h => !h.busted && !h.surrendered && !this.isNatural(h));
      if (live) while (this.dealerShouldHit()) await this.draw(this.dealer);
      this.settle();
    }

    settle() {
      const d = U.handValue(this.dealer);
      const dBJ = this.dealer.length === 2 && d.total === 21;
      let net = 0, ret = 0;
      const st = this.p.stats;
      if (this.insurance) {
        if (dBJ) { ret += this.insurance * 3; net += this.insurance * 2; } else net -= this.insurance;
      }
      for (const h of this.hands) {
        const pv = U.handValue(h.cards);
        let o;
        if (h.surrendered) o = { kind: 'surrender', net: -h.bet / 2 };
        else if (pv.total > 21) o = { kind: 'bust', net: -h.bet };
        else if (this.isNatural(h)) o = dBJ ? { kind: 'push', net: 0 } : { kind: 'bj', net: h.bet * this.s.bjPays };
        else if (dBJ) o = { kind: 'lose', net: -h.bet };
        else if (d.total > 21 || pv.total > d.total) o = { kind: 'win', net: h.bet };
        else if (pv.total < d.total) o = { kind: 'lose', net: -h.bet };
        else o = { kind: 'push', net: 0 };
        h.outcome = o;
        if (!h.surrendered && o.net >= 0) ret += h.bet + o.net;
        net += o.net;
        st.hands++;
        if (o.net > 0) st.wins++; else if (o.net < 0) st.losses++; else st.pushes++;
        if (o.kind === 'bj') st.blackjacks++;
      }
      this.p.bankroll += ret;
      st.net += net;
      st.rounds++;
      if (net > 0) { this.p.streak++; this.p.bestStreak = Math.max(this.p.bestStreak, this.p.streak); }
      else if (net < 0) this.p.streak = 0;

      let title;
      if (this.hands.length === 1) {
        const k = this.hands[0].outcome.kind;
        title = {
          bj: '¡Blackjack!',
          win: d.total > 21 ? '¡El crupier se pasa!' : '¡Ganas!',
          lose: dBJ ? 'Blackjack del crupier' : 'Pierdes',
          bust: 'Te pasaste',
          push: 'Empate',
          surrender: 'Te rendiste'
        }[k];
      } else title = net > 0 ? '¡Ganas!' : net < 0 ? 'Pierdes' : 'Empate';
      if (this.insurance && dBJ && net >= 0 && this.hands[0].outcome.kind !== 'push') title = 'El seguro paga';

      const ok = this.roundLog.filter(x => x.ok).length;
      this.result = { bj: this.hands.length === 1 && this.hands[0].outcome.kind === 'bj', title, net, ok, total: this.roundLog.length, positive: net > 0, negative: net < 0 };
      this.state = 'over';
      if (net > 0) this.app.audio.win();
      this.app.saveProfile();
      this.emit();

      clearTimeout(this.overTimer);
      this.overTimer = setTimeout(() => {
        if (this.state !== 'over') return;
        if (this.autoDeal) this.deal(this.lastBet);
        else this.clearTable(true);
      }, this.autoDeal ? 1500 : 2600);
    }

    clearTable(emit) {
      clearTimeout(this.overTimer);
      this.state = 'betting';
      this.hands = [];
      this.dealer = [];
      this.result = null;
      if (emit) this.emit();
    }

    toggleAutoDeal() {
      this.autoDeal = !this.autoDeal;
      this.app.toast(this.autoDeal ? 'Reparto automático activado · pulsa cualquier ficha para detenerlo' : 'Reparto automático desactivado');
      if (this.autoDeal && (this.state === 'betting' || this.state === 'over')) this.deal(this.chipValue);
      this.emit();
    }

    /* ----------------------------- Vista ----------------------------- */
    view() {
      const st = this.state;
      const dealerVisible = this.dealer.filter(c => c.faceUp);
      const multi = this.hands.length > 1;
      const hands = this.hands.map((h, i) => ({
        id: h.id, cards: h.cards, total: U.totalText(h.cards), bet: h.bet, doubled: h.doubled, bj: this.isNatural(h),
        active: multi && st === 'player' && i === this.active,
        dim: multi && st === 'player' && i !== this.active,
        tag: st === 'over' && multi && h.outcome ? outcomeTag(h.outcome) : (h.surrendered ? { text: 'Rendida', kind: 'muted' } : null)
      }));

      const rec = st === 'player' ? this.recommend() : null;
      const ana = st === 'player' ? this.analyze() : null;
      const ins = st === 'insurance' ? this.insuranceRec() : null;

      let middle, controls;
      if (st === 'betting') {
        middle = { kind: 'prompt', streak: this.p.streak, broke: this.p.bankroll < BJ.cfg.CHIPS[0].v, suggest: this.suggestedBet() };
        controls = { kind: 'chips' };
      } else if (st === 'over') {
        middle = Object.assign({ kind: 'result' }, this.result);
        controls = { kind: 'actions', avail: {}, list: ['stand', 'hit'], rec: null };
      } else if (st === 'insurance') {
        middle = { kind: 'insurance', rec: ins };
        controls = { kind: 'insurance', rec: ins.take ? 'yes' : 'no' };
      } else {
        const avail = this.available();
        const list = ['stand', 'hit'];
        if (avail.double) list.push('double');
        if (avail.split) list.push('split');
        if (avail.surrender) list.push('surrender');
        if (st !== 'player') { if (this.hands[0] && this.hands[0].cards.length === 2 && list.length === 2) list.push('double'); }
        middle = { kind: 'bets', rec: this.s.hints ? rec : null };
        controls = { kind: 'actions', avail, list, rec: this.s.hints && rec ? rec.action : null };
      }

      return {
        mode: 'game',
        counter: this.counter,
        progress: Math.min(1, this.shoe.pos / this.shoe.cut),
        top: U.fmt(this.p.bankroll),
        dealer: { cards: this.dealer, total: this.dealer.length ? U.totalText(dealerVisible) : '' },
        hands, middle, controls, rec, ana, ins
      };
    }
  }

  function outcomeTag(o) {
    const map = {
      bj: ['Blackjack ' + U.signed(o.net, 0), 'win'], win: ['Gana ' + U.signed(o.net, 0), 'win'],
      lose: ['Pierde ' + U.signed(o.net, 0), 'lose'], bust: ['Se pasa ' + U.signed(o.net, 0), 'lose'],
      push: ['Empate', 'muted'], surrender: ['Rendida ' + U.signed(o.net, 0), 'lose']
    };
    const [text, kind] = map[o.kind];
    return { text, kind };
  }

  BJ.Game = Game;
})(window.BJ);
