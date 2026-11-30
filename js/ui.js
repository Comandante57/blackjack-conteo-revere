'use strict';
/* =========================================================================
   Interfaz: renderiza la "vista" que entregan Game/Calc.
   Reutiliza los nodos de las cartas para que las animaciones de reparto y
   volteo sean suaves.
   ========================================================================= */
(function (BJ) {
  const { U } = BJ;
  const S = BJ.Strategy;

  const SUIT = {
    s: '<path d="M12 2.2C9.6 5.6 3.4 9.2 3.4 14a4.6 4.6 0 0 0 7.7 3.4c-.3 1.9-1.1 3.4-2.7 4.4h7.2c-1.6-1-2.4-2.5-2.7-4.4A4.6 4.6 0 0 0 20.6 14c0-4.8-6.2-8.4-8.6-11.8z"/>',
    h: '<path d="M12 21.2s-8.6-5.3-9.8-10.6C1.4 7 3.6 3.6 7.1 3.6c2.1 0 3.7 1.2 4.9 2.9 1.2-1.7 2.8-2.9 4.9-2.9 3.5 0 5.7 3.4 4.9 7-1.2 5.3-9.8 10.6-9.8 10.6z"/>',
    d: '<path d="M12 1.8c1.9 3 4.6 6.6 7.4 10.2-2.8 3.6-5.5 7.2-7.4 10.2-1.9-3-4.6-6.6-7.4-10.2C7.4 8.4 10.1 4.8 12 1.8z"/>',
    c: '<circle cx="12" cy="7.2" r="4.3"/><circle cx="6.9" cy="13.6" r="4.3"/><circle cx="17.1" cy="13.6" r="4.3"/><path d="M10.6 12.5h2.8c0 4.2.9 6.8 2.9 9.3H7.7c2-2.5 2.9-5.1 2.9-9.3z"/>'
  };

  const ICON = {
    stand: '<path d="M18 11V6a2 2 0 0 0-4 0"/><path d="M14 10V4a2 2 0 0 0-4 0v2"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-6-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
    hit: '<path d="M12 5v14M5 12h14"/>',
    double: '<path d="m17 11-5-5-5 5"/><path d="m17 18-5-5-5 5"/>',
    split: '<path d="M16 3h5v5"/><path d="M8 3H3v5"/><path d="M12 22v-8.3a4 4 0 0 0-1.17-2.87L3 3"/><path d="m15 9 6-6"/>',
    surrender: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/>',
    yes: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    no: '<path d="M18 6 6 18M6 6l12 12"/>',
    undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-15-6.7L3 13"/>',
    round: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
    shuffle: '<path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22"/><path d="m18 2 4 4-4 4"/><path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2"/><path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8"/><path d="m18 14 4 4-4 4"/>',
    insurance: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    flame: '<path d="M12 2c1 3.5 5 5.5 5 11a5 5 0 0 1-10 0c0-2.4 1.2-4 2.4-5 .2 1.6.9 2.6 1.9 3.1C11 8.6 11 5.4 12 2z"/>'
  };
  const svg = (name, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24">${ICON[name]}</svg>`;
  const LABEL = { stand: 'Plantarse', hit: 'Pedir', double: 'Doblar', split: 'Separar', surrender: 'Rendirse', insurance: 'Seguro', yes: 'Seguro', no: 'Sin seguro' };
  const KEYS = { stand: 'S', hit: 'H', double: 'D', split: 'P', surrender: 'R', yes: 'Y', no: 'N' };

  const chipColor = v => {
    const c = BJ.cfg.CHIPS.find(x => x.v === v);
    return c ? c.c : '#555';
  };
  const chipHTML = (v, cls = '') => `<div class="chip ${cls}" style="--c:${chipColor(v)}"><span>${v >= 1000 ? (v / 1000) + 'K' : v}</span></div>`;
  function chipStack(amount) {
    const out = [];
    let left = amount;
    const ds = BJ.cfg.CHIPS.map(c => c.v).sort((a, b) => b - a);
    for (const d of ds) while (left >= d && out.length < 6) { out.push(d); left -= d; }
    if (!out.length) out.push(BJ.cfg.CHIPS[0].v);
    return `<div class="stack">${out.reverse().map((v, i) => `<div class="chip sm" style="--c:${chipColor(v)};--i:${i}"><span>${v >= 1000 ? (v / 1000) + 'K' : v}</span></div>`).join('')}</div>`;
  }

  class UI {
    constructor(app) {
      this.app = app;
      this.cardEls = new Map();
      this.handEls = new Map();
      this.ctlKey = null;
      this.midKey = null;
      const $ = id => document.getElementById(id);
      this.el = {
        body: document.body, stage: $('stage'), orb: $('orb'), orbVal: $('orbVal'), orbRing: $('orbRing'),
        top: $('topText'), sub: $('topSub'), tabs: $('modeTabs'), menu: $('menuBtn'),
        dealerZone: $('dealerZone'), dealerTotal: $('dealerTotal'), dealerCards: $('dealerCards'),
        middle: $('middle'), players: $('playerZone'), controls: $('controls'),
        railL: $('railLeft'), railR: $('railRight'), drawer: $('drawer'), drawerBody: $('drawerBody'),
        scrim: $('scrim'), toast: $('toast')
      };
      this.bind();
      this.buildSettings();
    }

    /* ------------------------------ Eventos ------------------------------ */
    bind() {
      const { el, app } = this;
      el.tabs.addEventListener('click', e => {
        const b = e.target.closest('[data-mode]');
        if (b) app.setSetting('mode', b.dataset.mode);
      });
      el.menu.addEventListener('click', () => this.toggleDrawer(true));
      el.railL.addEventListener('click', e => { if (e.target.closest('[data-close-rail]')) this.toggleRail(false); });
      el.scrim.addEventListener('click', () => { this.toggleDrawer(false); this.toggleRail(false); });
      el.orb.addEventListener('click', () => {
        if (window.innerWidth < 1240) this.toggleRail();
        else app.setSetting('orbShows', app.settings.orbShows === 'tc' ? 'rc' : 'tc');
      });
      document.getElementById('drawerClose').addEventListener('click', () => this.toggleDrawer(false));

      // Clic en cartas (calculadora: quitar carta) y en manos (seleccionar)
      el.stage.addEventListener('click', e => {
        if (app.settings.mode !== 'calc') {
          if (app.game.state === 'over' && e.target.closest('.middle')) app.game.clearTable(true);
          return;
        }
        const card = e.target.closest('.card');
        if (card && card.dataset.id) { app.calc.removeCard(card.dataset.id); return; }
        const hand = e.target.closest('.hand');
        if (hand && hand.dataset.index != null) { app.calc.selectHand(+hand.dataset.index); return; }
        if (e.target.closest('#dealerZone')) app.calc.setTarget('dealer');
      });

      // Controles (delegación)
      el.controls.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b || b.disabled) return;
        const mode = app.settings.mode;
        if (b.dataset.act) {
          if (mode === 'game') app.game.act(b.dataset.act); else app.calc.act(b.dataset.act);
        } else if (b.dataset.ins) app.game.resolveInsurance(b.dataset.ins === 'yes');
        else if (b.dataset.rank) app.calc.add(b.dataset.rank);
        else if (b.dataset.target) app.calc.setTarget(b.dataset.target);
        else if (b.dataset.cmd === 'undo') app.calc.undo();
        else if (b.dataset.cmd === 'round') app.calc.newRound();
        else if (b.dataset.cmd === 'shuffle') app.calc.shuffle();
      });

      el.middle.addEventListener('click', e => {
        const b = e.target.closest('[data-cmd]');
        if (!b) return;
        if (b.dataset.cmd === 'refill') app.refill();
        if (b.dataset.cmd === 'bet-suggest') app.game.deal(this.nearestChip(app.game.suggestedBet().amount));
      });
    }

    nearestChip(amount) {
      const chips = BJ.cfg.CHIPS;
      let best = chips[0].v;
      for (const c of chips) if (Math.abs(c.v - amount) < Math.abs(best - amount)) best = c.v;
      return best;
    }

    toggleDrawer(open) {
      const o = open ?? !this.el.drawer.classList.contains('open');
      this.el.drawer.classList.toggle('open', o);
      this.el.scrim.classList.toggle('on', o);
      if (o) this.syncSettings();
    }
    narrow() { return window.innerWidth < 1240; }

    toggleRail(open) {
      const o = open ?? !this.el.railL.classList.contains('open');
      this.el.railL.classList.toggle('open', o);
      this.el.railR.classList.toggle('open', o && !this.narrow());
      this.el.scrim.classList.toggle('on', o || this.el.drawer.classList.contains('open'));
    }

    toast(html, ms = 2200) {
      const t = this.el.toast;
      t.innerHTML = html;
      t.classList.add('on');
      clearTimeout(this._tt);
      this._tt = setTimeout(() => t.classList.remove('on'), ms);
    }

    /* ------------------------------ Render ------------------------------ */
    render() {
      const app = this.app;
      const s = app.settings;
      const v = s.mode === 'game' ? app.game.view() : app.calc.view();
      this.view = v;
      document.body.classList.toggle('mode-calc', s.mode === 'calc');
      document.body.classList.toggle('mode-game', s.mode === 'game');
      document.body.classList.toggle('hide-count', !s.showCount);
      [...this.el.tabs.children].forEach(b => b.classList.toggle('on', b.dataset.mode === s.mode));

      this.renderTop(v);
      this.renderDealer(v);
      this.renderHands(v);
      this.renderMiddle(v);
      this.renderControls(v);
      this.renderRails(v);
      this.gcCards(v);
      for (let i = 0; i < 4 && this.fitStage(); i++);
    }

    /* Indicador de apuesta según la cuenta real (equivalente Hi-Lo) */
    renderBetSignal(c) {
      const el = document.getElementById('betSignal');
      if (!el) return;
      const eq = c.tcEq, s = this.app.settings;
      const units = c.betUnits(s.spread);
      let lvl, label, cls;
      if (eq <= -1.5) { lvl = 0; label = 'Mínima'; cls = 'stop'; }
      else if (eq < 2) { lvl = 1; label = 'Baja'; cls = 'low'; }
      else if (eq < 3) { lvl = 2; label = 'Media'; cls = 'mid'; }
      else if (eq < 4) { lvl = 3; label = 'Alta'; cls = 'high'; }
      else { lvl = 4; label = 'Fuerte'; cls = 'max'; }
      const key = lvl + '|' + units + '|' + s.showCount;
      if (el.dataset.k === key) return;
      const changed = el.dataset.lvl != null && el.dataset.lvl !== String(lvl);
      el.dataset.k = key; el.dataset.lvl = lvl;
      el.className = 'bet-signal ' + cls + (s.showCount ? '' : ' off') + (changed ? ' bump' : '');
      const bars = [4, 7, 10, 13].map((hh, i) => `<rect x="${i * 4.5}" y="${14 - hh}" width="3" height="${hh}" rx="1" class="${i < Math.max(lvl, 1) && lvl > 0 ? 'on' : ''}"/>`).join('');
      el.innerHTML = `<svg viewBox="0 0 16.5 14">${bars}</svg><span><b>${label}</b><small>${lvl === 0 ? 'o sal de la mesa' : units + (units === 1 ? ' unidad' : ' unidades')}</small></span>`;
      el.title = lvl === 0 ? 'Cuenta muy negativa: apuesta lo mínimo o deja de jugar hasta que barajen'
        : `Apuesta ${label.toLowerCase()}: ${units} × ${s.unit} = ${U.fmt(units * s.unit)}`;
      if (changed) setTimeout(() => el.classList.remove('bump'), 600);
    }

    renderTop(v) {
      this.renderBetSignal(v.counter);
      const s = this.app.settings, c = v.counter;
      this.el.top.textContent = v.top;
      this.el.sub.textContent = v.sub || '';
      const val = s.orbShows === 'rc' ? c.rc : c.tc;
      const txt = !s.showCount ? '?' : s.orbShows === 'rc' ? U.signed(val, 0).replace('+0', '0') : fmtTc(val);
      this.el.orbVal.textContent = txt;
      this.el.orb.classList.toggle('pos', s.showCount && c.tcEq >= 1);
      this.el.orb.classList.toggle('neg', s.showCount && c.tcEq <= -1);
      this.el.orb.title = `${s.orbShows === 'rc' ? 'Cuenta corriente' : 'Cuenta real'} ${c.sys.short} · clic para ${window.innerWidth < 1240 ? 'ver el panel' : 'alternar CC/CR'}`;
      const C = 2 * Math.PI * 46;
      this.el.orbRing.style.strokeDasharray = `${C}`;
      this.el.orbRing.style.strokeDashoffset = `${C * (1 - U.clamp(v.progress, 0, 1))}`;
    }

    cardEl(c) {
      let e = this.cardEls.get(c.id);
      if (!e) {
        e = U.h('div', 'card deal-in');
        e.dataset.id = c.id;
        e.style.setProperty('--tilt', c.tilt + 'deg');
        e.innerHTML = `<div class="card-inner"><div class="face front"></div><div class="face back"></div></div>`;
        e.addEventListener('animationend', () => e.classList.remove('deal-in'), { once: true });
        this.cardEls.set(c.id, e);
      }
      // (Re)pinta la cara si cambia (p. ej. la carta oculta del crupier al revelarse)
      const face = c.rank + c.suit;
      if (e.dataset.face !== face) {
        e.dataset.face = face;
        e.classList.toggle('red', c.suit === 'h' || c.suit === 'd');
        e.querySelector('.front').innerHTML = c.rank === '?' ? '' :
          `<span class="rank${c.rank === '10' ? ' ten' : ''}">${c.rank}</span><svg class="suit" viewBox="0 0 24 24">${SUIT[c.suit]}</svg>`;
      }
      e.classList.toggle('down', !c.faceUp);
      e.classList.toggle('hole', !!c.placeholder);
      return e;
    }

    ghostEl(box) {
      if (!box._ghost) {
        box._ghost = U.h('div', 'card ghost', '<span>+</span>');
        box._ghost.title = 'Aquí irá la siguiente carta';
      }
      return box._ghost;
    }

    syncCards(box, cards, ghost) {
      const els = cards.map(c => this.cardEl(c));
      if (ghost) els.push(this.ghostEl(box));
      const cur = box.children;
      let same = cur.length === els.length;
      if (same) for (let i = 0; i < els.length; i++) if (cur[i] !== els[i]) { same = false; break; }
      if (!same) box.replaceChildren(...els);
      // Solapamiento adaptativo para que quepan muchas cartas
      const n = els.length;
      let ov = -0.4;
      if (n > 2 && els[0]) {
        const w = els[0].offsetWidth || 100;
        const avail = (box.parentElement.clientWidth || 300) - 12;
        const F = avail / w;
        ov = Math.min(-0.4, (F - 1) / (n - 1) - 1);
        ov = Math.max(ov, -0.82);
      }
      box.style.setProperty('--ov', ov.toFixed(3));
    }

    renderDealer(v) {
      this.el.dealerTotal.textContent = v.dealer.total;
      this.el.dealerTotal.classList.toggle('bust', !!v.dealer.bust);
      this.el.dealerZone.classList.toggle('targeted', !!v.dealer.targeted);
      const calc = v.mode === 'calc';
      const hasHole = v.dealer.cards.some(c => c.placeholder);
      this.syncCards(this.el.dealerCards, v.dealer.cards, calc && !hasHole && (v.dealer.targeted || !v.dealer.cards.length));
    }

    renderHands(v) {
      const box = this.el.players;
      box.className = 'player-zone hands-' + Math.max(1, v.hands.length) + (v.hands.length ? '' : ' empty');
      const els = v.hands.map((h, i) => {
        let e = this.handEls.get(h.id);
        if (!e) {
          e = U.h('div', 'hand', '<div class="hand-target">siguiente carta</div><div class="cards"></div><div class="total"></div><div class="hand-tag"></div>');
          this.handEls.set(h.id, e);
        }
        e.dataset.index = h.index ?? i;
        e.classList.toggle('active', !!h.active);
        e.classList.toggle('inactive', !!h.dim);
        e.classList.toggle('targeted', !!h.targeted);
        e.classList.toggle('bj', !!h.bj);
        const tv = U.handValue(h.cards).total;
        const tot = e.children[2];
        tot.textContent = h.total;
        tot.classList.toggle('bust', tv > 21);
        const tag = e.children[3];
        tag.textContent = h.tag ? h.tag.text : '';
        tag.className = 'hand-tag ' + (h.tag ? h.tag.kind : '');
        return e;
      });
      const cur = box.children;
      let same = cur.length === els.length;
      if (same) for (let i = 0; i < els.length; i++) if (cur[i] !== els[i]) { same = false; break; }
      if (!same) box.replaceChildren(...els);
      v.hands.forEach((h, i) => this.syncCards(els[i].children[1], h.cards, v.mode === 'calc' && (h.targeted || !h.cards.length)));
      // limpiar manos viejas
      const ids = new Set(v.hands.map(h => h.id));
      for (const k of this.handEls.keys()) if (!ids.has(k)) this.handEls.delete(k);
    }

    /* Si el contenido no cabe en la altura visible (p. ej. celular con barra de Safari),
       achica las cartas hasta que los botones vuelvan a verse. */
    fitStage() {
      const st = this.el.stage;
      const key = window.innerWidth + 'x' + window.innerHeight + '|' + this.app.settings.mode + '|' + this.app.calc.rounds + '|' + (this.app.game.state === 'betting');
      if (this._fitKey !== key) { this._fitKey = key; this._fitCw = null; st.style.removeProperty('--cw'); }
      const mid = this.el.middle;
      const over = Math.max(st.scrollHeight - st.clientHeight, mid.scrollHeight - mid.clientHeight);
      if (over <= 1) return false;
      const cur = this._fitCw || parseFloat(getComputedStyle(st).getPropertyValue('--cw')) ||
        (this.el.players.querySelector('.card') || {}).offsetWidth || 80;
      const next = Math.max(38, Math.floor(cur - over / 2.7 - 2));
      if (next >= cur) return false;
      this._fitCw = next;
      st.style.setProperty('--cw', next + 'px');
      return true;
    }

    gcCards(v) {
      const ids = new Set();
      v.dealer.cards.forEach(c => ids.add(c.id));
      v.hands.forEach(h => h.cards.forEach(c => ids.add(c.id)));
      (v.others || []).forEach(c => ids.add(c.id));
      for (const k of this.cardEls.keys()) if (!ids.has(k)) this.cardEls.delete(k);
    }

    /* ------------------------------ Centro ------------------------------ */
    renderMiddle(v) {
      const m = v.middle;
      let html = '', key = '';
      if (m.kind === 'prompt') {
        const sg = m.suggest;
        key = `p|${m.streak}|${m.broke}|${sg.amount}|${this.app.settings.showCount}`;
        if (m.broke) {
          html = `<div class="prompt">Sin fondos</div><button class="pill-btn" data-cmd="refill">Recargar ${U.fmt(this.app.settings.startBank)}</button>`;
        } else if (m.streak > 0) {
          const pct = Math.min(100, (m.streak % 10 || (m.streak ? 10 : 0)) * 10);
          html = `<div class="prompt">${m.streak === 1 ? '¡1 victoria seguida!' : `¡${m.streak} victorias seguidas!`}</div>
                  <div class="streak">${svg('flame')}<div class="bar"><i style="width:${pct}%"></i></div></div>`;
        } else {
          html = `<div class="prompt big">Haz<br>tu apuesta</div>`;
        }
        if (!m.broke && this.app.settings.showCount) {
          html += `<button class="suggest" data-cmd="bet-suggest" title="Apostar la ficha más cercana a la sugerida">Apuesta sugerida por el conteo: <b>${U.fmt(sg.amount)}</b> <span>(${sg.units} u.)</span></button>`;
        }
      } else if (m.kind === 'result') {
        key = `r|${m.title}|${m.net}|${m.ok}|${m.total}`;
        const cls = m.positive ? 'gold' : m.negative ? 'neg' : 'muted';
        html = `<div class="result pop"><div class="result-title ${m.bj ? 'bj-title' : ''}">${m.title}</div>
          <div class="result-meta"><span class="${cls}"><i class="coin"></i>${m.net > 0 ? '+' : m.net < 0 ? '−' : ''}${U.fmt(Math.abs(m.net))}</span>
          ${m.total ? `<span class="acc ${m.ok === m.total ? 'ok' : 'bad'}">${svg('double', 'tiny')}${m.ok}/${m.total} correctas</span>` : ''}</div></div>`;
      } else if (m.kind === 'insurance') {
        key = `i|${m.rec.take}|${m.rec.density.toFixed(3)}|${this.app.settings.hints}`;
        html = `<div class="prompt mid">¿Seguro?</div><div class="caption">${this.app.settings.hints ? m.rec.reason : 'El crupier muestra un As'}</div>`;
      } else if (m.kind === 'bets') {
        const r = m.rec;
        key = 'b|' + v.hands.map(h => `${h.bet}:${h.dim}`).join(',') + '|' + (r ? r.action + r.reason : '');
        html = `<div class="bets hands-${v.hands.length}">${v.hands.map(h => `<div class="bet-slot ${h.dim ? 'dim' : ''}">${chipStack(h.bet)}</div>`).join('')}</div>`;
        if (r && r.dev) html += `<div class="dev-badge">Desviación · ${r.label} con ${v.counter.sys.short} ${r.dev.dir} ${U.signed(r.dev.idx, 0)}</div>`;
      } else if (m.kind === 'calc') {
        const r = m.rec;
        key = 'c|' + JSON.stringify([m.bj, m.hole, m.upHidden, r && [r.action, r.reason], m.ana && m.ana.best, m.ana && Object.values(m.ana.ev).map(x => x.toFixed(3)), m.ins && m.ins.take, m.others.length, m.target, m.empty, this.app.settings.hints]);
        if (m.bj) {
          const b = m.bj, pay = b.pays >= 1.5 ? '3:2' : '6:5';
          let line, sub = '';
          if (b.up == null) { line = `Se paga ${pay}`; sub = 'Introduce la carta que voltea el crupier'; }
          else if (b.resolved && b.dealerBJ) { line = 'Empate: el crupier también tiene Blackjack'; }
          else if (b.resolved) { line = `¡Ganas ${pay}! (+${b.pays} unidades por unidad apostada)`; if (this.app.calc.dealer.length < 2) sub = 'Introduce la carta oculta del crupier para el conteo'; }
          else if (b.up === 11) {
            line = 'El crupier muestra As: puede empatar';
            const em = b.evenMoney;
            if (em) sub = `Dinero parejo: <b>${b.insured ? 'TOMADO' : em.take ? 'TÓMALO' : 'NO conviene'}</b> (dieces ${(em.density * 100).toFixed(1)}%)`;
          } else { line = 'El crupier muestra 10: si tiene As es empate'; sub = 'Introduce su carta oculta'; }
          html = `<div class="bj-title pop">¡Blackjack!</div><div class="bj-line">${line}</div>${sub ? `<div class="caption">${sub}</div>` : ''}`;
        } else if (m.empty) {
          html = `<div class="prompt mid">Introduce las cartas</div>
            <div class="howto">
              <div><span>Teclado</span><kbd>2</kbd>–<kbd>9</kbd> &nbsp; <kbd>0</kbd> <kbd>J</kbd> <kbd>Q</kbd> <kbd>K</kbd> = 10 &nbsp; <kbd>A</kbd> = As</div>
              <div><span>Orden</span>tu carta → crupier boca abajo → tu carta → el crupier voltea → su 2ª carta queda oculta</div>
              <div><span>Destino</span><kbd>Tab</kbd> cambia · <kbd>C</kbd> crupier · <kbd>M</kbd> mesa · <kbd>Espacio</kbd> mi mano</div>
            </div>`;
        } else if (r && this.app.settings.hints) {
          html = `<div class="rec-word pop">${r.label}</div>
            <div class="caption">${r.desc} · ${r.reason}</div>
            ${r.dev ? `<div class="dev-badge">Desviación · básica sería ${r.dev.basicLabel}</div>` : ''}
            ${m.ana ? evRow(m.ana) : ''}`;
        } else if (r) {
          html = `<div class="caption">Recomendaciones ocultas (Ajustes → Resaltar jugada)</div>`;
        } else {
          html = `<div class="caption">${m.target === 'dealer' ? (m.upHidden ? 'El crupier voltea su primera carta: introdúcela' : m.hole ? 'El crupier voltea su carta oculta: introdúcela' : 'Introduce las cartas del crupier')
              : m.upHidden ? 'Introduce tu segunda carta (la del crupier está boca abajo)' : m.target === 'table' ? 'Introduce las cartas de los demás jugadores' : 'Introduce tus cartas'}</div>`;
        }
        if (m.ins && !m.bj) html += `<div class="ins-note ${m.ins.take ? 'yes' : ''}">Seguro: <b>${m.ins.take ? 'TOMAR' : 'NO tomar'}</b><span class="ins-long"> · ${m.ins.reason}</span><span class="ins-short"> · dieces ${(m.ins.density * 100).toFixed(1)}% ${m.ins.take ? '>' : '≤'} 33.3%</span></div>`;
      }
      if (key !== this.midKey) {
        this.midKey = key;
        this.el.middle.innerHTML = html;
      }
    }

    /* ----------------------------- Controles ----------------------------- */
    renderControls(v) {
      const c = v.controls;
      const box = this.el.controls;
      let key = c.kind;
      if (c.kind === 'actions') key += '|' + c.list.join(',');
      if (key !== this.ctlKey) {
        this.ctlKey = key;
        box.className = 'controls ctl-' + c.kind;
        if (c.kind === 'chips') box.innerHTML = this.chipsHTML();
        else if (c.kind === 'actions') box.innerHTML = `<div class="actions">${c.list.map(a => actBtn(a)).join('')}</div>`;
        else if (c.kind === 'insurance') box.innerHTML = `<div class="actions">${actBtn('yes', 'data-ins="yes"')}${actBtn('no', 'data-ins="no"')}</div>`;
        else if (c.kind === 'calc') box.innerHTML = this.calcHTML();
        if (c.kind === 'chips') this.bindChips();
      }
      if (c.kind === 'chips') this.updateChips();
      else if (c.kind === 'actions') {
        box.querySelectorAll('[data-act]').forEach(b => {
          b.disabled = !c.avail[b.dataset.act];
          b.classList.toggle('rec', c.rec === b.dataset.act);
        });
      } else if (c.kind === 'insurance') {
        box.querySelectorAll('[data-ins]').forEach(b => b.classList.toggle('rec', this.app.settings.hints && c.rec === b.dataset.ins));
      } else if (c.kind === 'calc') this.updateCalc(v);
    }

    chipsHTML() {
      return `<div class="carousel">
        <div class="pointer"></div>
        ${BJ.cfg.CHIPS.map((ch, i) => `<button class="chip big" data-chip="${i}" style="--c:${ch.c}"><span>${ch.v >= 1000 ? (ch.v / 1000) + 'K' : ch.v}</span></button>`).join('')}
        <div class="carousel-hint">Clic en la ficha central para repartir · mantén pulsado para reparto automático</div>
      </div>`;
    }

    bindChips() {
      const box = this.el.controls.querySelector('.carousel');
      const g = this.app.game;
      let timer = null, longFired = false;
      box.addEventListener('pointerdown', e => {
        const b = e.target.closest('[data-chip]');
        if (!b) return;
        longFired = false;
        if (+b.dataset.chip === g.chipIndex) {
          timer = setTimeout(() => { longFired = true; g.toggleAutoDeal(); }, 650);
        }
      });
      const cancel = () => clearTimeout(timer);
      box.addEventListener('pointerup', cancel);
      box.addEventListener('pointerleave', cancel);
      box.addEventListener('click', e => {
        const b = e.target.closest('[data-chip]');
        if (!b || longFired) return;
        const i = +b.dataset.chip;
        if (g.autoDeal) { g.autoDeal = false; this.app.toast('Reparto automático desactivado'); }
        if (i === g.chipIndex) g.deal(g.chipValue);
        else g.setChip(i);
      });
      box.addEventListener('wheel', e => {
        e.preventDefault();
        if (this._wheelLock) return;
        this._wheelLock = true;
        setTimeout(() => (this._wheelLock = false), 140);
        g.setChip(g.chipIndex + (e.deltaY > 0 || e.deltaX > 0 ? 1 : -1));
      }, { passive: false });
    }

    updateChips() {
      const g = this.app.game;
      const n = BJ.cfg.CHIPS.length;
      const sg = this.nearestChip(g.suggestedBet().amount);
      const X = [0, 27, 47, 62];
      const SC = [1, 0.62, 0.44, 0.3];
      this.el.controls.querySelectorAll('[data-chip]').forEach(b => {
        const i = +b.dataset.chip;
        let o = i - g.chipIndex;
        if (o > n / 2) o -= n;
        if (o < -n / 2) o += n;
        const a = Math.abs(o);
        const prev = b._o;
        b._o = o;
        if (prev != null && Math.abs(prev - o) > 2) b.style.transition = 'none'; else b.style.transition = '';
        const k = a < X.length ? Math.sign(o) * X[a] : Math.sign(o) * 80;
        b.style.setProperty('--x', k);
        b.style.setProperty('--sc', a < SC.length ? SC[a] : 0.2);
        b.style.opacity = a > 2 ? 0 : 1;
        b.style.zIndex = 10 - a;
        b.style.pointerEvents = a > 2 ? 'none' : '';
        b.classList.toggle('center', a === 0);
        b.classList.toggle('sugg', this.app.settings.showCount && BJ.cfg.CHIPS[i].v === sg && sg !== BJ.cfg.CHIPS[0].v);
        b.disabled = BJ.cfg.CHIPS[i].v > this.app.profile.bankroll;
        if (b.style.transition === 'none') { void b.offsetWidth; }
      });
      this.el.controls.classList.toggle('auto', g.autoDeal);
    }

    calcHTML() {
      const keys = BJ.cfg.RANKS; // 2–10, J, Q, K, A
      return `<div class="calc-ctl">
        <div class="calc-row">
          <div class="seg" role="tablist">
            <button data-target="player">Mi mano</button>
            <button data-target="dealer">Crupier</button>
            <button data-target="table">Mesa</button>
          </div>
          <button class="others-row" data-target="table" title="Cartas de otros jugadores (sólo cuentan)"></button>
        </div>
        <div class="keypad" style="grid-template-columns: repeat(${keys.length}, minmax(0, 1fr))">${keys.map(k => `<button class="key" data-rank="${k}"><span class="k-rank">${k}</span><span class="k-val"></span><span class="k-left"></span></button>`).join('')}</div>
        <div class="calc-row acts">
          ${['stand', 'hit', 'double', 'split', 'surrender', 'insurance'].map(a => `<button class="mini" data-act="${a}">${svg(a)}<span>${LABEL[a]}</span></button>`).join('')}
          <span class="sep"></span>
          <button class="mini ghost" data-cmd="undo" title="Deshacer (Retroceso)">${svg('undo')}<span>Deshacer</span></button>
          <button class="mini ghost" data-cmd="round" title="Nueva ronda (Enter)">${svg('round')}<span>Ronda</span></button>
          <button class="mini ghost danger" data-cmd="shuffle" title="Sabot nuevo: conteo a 0">${svg('shuffle')}<span>Barajar</span></button>
        </div>
      </div>`;
    }

    updateCalc(v) {
      const c = v.controls, box = this.el.controls, counter = v.counter;
      box.querySelectorAll('.seg [data-target]').forEach(b => b.classList.toggle('on', b.dataset.target === c.target));
      const or = box.querySelector('.others-row');
      const others = v.others || [];
      const ok = others.length + '|' + c.target + '|' + (others.length ? others[others.length - 1].id : '');
      if (or.dataset.k !== ok) {
        or.dataset.k = ok;
        or.classList.toggle('targeted', c.target === 'table');
        const tb = box.querySelector('.seg [data-target="table"]');
        tb.innerHTML = others.length ? `Mesa <b class="seg-badge">${others.length}</b>` : 'Mesa';
        or.innerHTML = `<span>Mesa · ${others.length}</span>` + others.slice(-10).map(x => `<i class="${x.suit === 'h' || x.suit === 'd' ? 'red' : ''}">${x.rank}</i>`).join('');
      }
      box.querySelectorAll('[data-act]').forEach(b => {
        const a = b.dataset.act;
        b.disabled = !c.avail[a];
        b.classList.toggle('rec', c.rec === a || (a === 'insurance' && !!c.insRec));
        b.hidden = (a === 'surrender' && !this.app.settings.surrender) || (a === 'insurance' && !c.avail.insurance && !c.insured);
        if (a === 'insurance') { b.classList.toggle('on', !!c.insured); b.querySelector('span').textContent = c.insured ? 'Asegurada' : 'Seguro'; }
      });
      box.querySelectorAll('[data-rank]').forEach(b => {
        const val = BJ.cfg.rankValue(b.dataset.rank);
        const cv = counter.sys.values[val];
        const kv = b.querySelector('.k-val');
        kv.textContent = this.app.settings.showCount ? (cv > 0 ? '+' + cv : cv < 0 ? '−' + Math.abs(cv) : '0') : '';
        kv.className = 'k-val ' + (cv > 0 ? 'pos' : cv < 0 ? 'neg' : '');
        const left = counter.remainingOf(val);
        b.querySelector('.k-left').textContent = left;
        b.disabled = left <= 0;
      });
    }

    /* ------------------------------ Paneles ------------------------------ */
    renderRails(v) {
      const app = this.app, s = app.settings, c = v.counter, rules = app.rules;
      const hidden = !s.showCount;
      const tc = c.tc, eq = c.tcEq, edge = c.edge(rules);
      const units = c.betUnits(s.spread);
      const bank = app.profile.bankroll;
      const comp = BJ.cfg.VALUES.map(val => {
        const full = c.fullOf(val), left = c.remainingOf(val);
        const expected = full * (c.remaining / c.total || 0);
        const ratio = expected > 0 ? left / expected : 1;
        const cls = ratio > 1.06 ? 'rich' : ratio < 0.94 ? 'poor' : '';
        return `<div class="comp-col ${cls}" title="${left} de ${full} restantes"><div class="comp-bar"><i style="height:${Math.min(100, (left / full) * 100)}%"></i></div><b>${val === 11 ? 'A' : val === 10 ? '10' : val}</b><small>${left}</small></div>`;
      }).join('');

      const L = hidden ? `<div class="rail-h">Conteo</div><div class="hidden-note">Conteo oculto para practicar.<br>Actívalo en Ajustes.</div>` : `
        <div class="rail-h">Conteo <span class="tag">${c.sys.short}</span></div>
        <div class="big-tc ${eq >= 1 ? 'pos' : eq <= -1 ? 'neg' : ''}">${fmtTc(tc)}</div>
        <div class="big-sub">Cuenta real · equiv. Hi-Lo ${U.signed(eq, 1)}</div>
        <div class="kv-grid">
          <div><span>Corriente</span><b>${U.signed(c.rc, 0).replace('+0', '0')}</b></div>
          <div><span>Mazos rest.</span><b>${c.decksLeft.toFixed(2)}</b></div>
          <div><span>Vistas</span><b>${c.n}</b></div>
          <div><span>Restantes</span><b>${c.remaining}</b></div>
        </div>
        <div class="pen"><div class="pen-bar"><i style="width:${(v.progress * 100).toFixed(1)}%"></i></div><span>${v.mode === 'game' ? 'Hasta la carta de corte' : 'Penetración'} ${(v.progress * 100).toFixed(0)}%</span></div>
        <div class="kv-grid two">
          <div><span>Ventaja estimada</span><b class="${edge > 0 ? 'pos' : 'neg'}">${U.pct(edge)}</b></div>
          <div><span>Apuesta sugerida</span><b>${units} u. · ${U.fmt(units * s.unit)}</b></div>
          <div><span>Densidad de 10</span><b>${(c.tenDensity() * 100).toFixed(1)}%</b></div>
          <div><span>Kelly (saldo ${U.fmt(bank)})</span><b>${U.fmt(Math.round(c.kelly(bank, rules)))}</b></div>
        </div>
        ${eq <= -1.5 ? '<div class="warn">Cuenta muy negativa: apuesta mínima o abandona la mesa (Wong out).</div>' : ''}
        <div class="rail-h sm">Composición restante</div>
        <div class="comp">${comp}</div>
        <div class="legend"><i class="rich"></i>rica <i class="poor"></i>pobre (vs. lo esperado)</div>
        <div class="rail-foot">${c.sys.desc}</div>`;

      // Panel derecho: análisis + sesión
      let R = '<div class="rail-h">Análisis de la mano</div>';
      if (v.rec && !hidden) {
        R += `<div class="ana-rec"><b>${v.rec.label}</b><span>${v.rec.desc}</span><small>${v.rec.reason}</small></div>`;
      } else if (v.rec && hidden) {
        R += '<div class="hidden-note">Oculto mientras practicas.</div>';
      } else R += '<div class="hidden-note">Sin decisión pendiente.</div>';
      if (v.ana && !hidden) {
        R += '<div class="ev-table">' + Object.keys(v.ana.ev).sort((a, b) => v.ana.ev[b] - v.ana.ev[a]).map(k =>
          `<div class="${k === v.ana.best ? 'best' : ''}"><span>${S.NAMES[k]}</span><b>${U.signed(v.ana.ev[k] * 100, 1)}%</b></div>`).join('') + '</div>';
        const d = v.ana.dealer;
        R += `<div class="rail-h sm">Crupier termina en</div><div class="dist">${['17', '18', '19', '20', '21', 'Se pasa'].map((l, i) =>
          `<div><i style="height:${Math.round(d[i] * 100)}%"></i><b>${(d[i] * 100).toFixed(0)}%</b><span>${l}</span></div>`).join('')}</div>`;
      }
      if (v.ins && !hidden) {
        R += `<div class="ana-rec ins"><b>Seguro: ${v.ins.take ? 'tomar' : 'no tomar'}</b><small>${v.ins.reason} · EV ${U.signed(v.ins.ev * 100, 1)}%</small></div>`;
      }
      if (v.mode === 'game') {
        const st = app.profile.stats;
        const acc = st.decisions ? (st.correct / st.decisions) * 100 : 0;
        R += `<div class="rail-h">Sesión</div>
          <div class="kv-grid">
            <div><span>Manos</span><b>${st.hands}</b></div>
            <div><span>Neto</span><b class="${st.net > 0 ? 'pos' : st.net < 0 ? 'neg' : ''}">${st.net > 0 ? '+' : st.net < 0 ? '−' : ''}${U.fmt(Math.abs(st.net))}</b></div>
            <div><span>G / P / E</span><b>${st.wins}/${st.losses}/${st.pushes}</b></div>
            <div><span>Blackjacks</span><b>${st.blackjacks}</b></div>
            <div><span>Precisión</span><b class="${acc >= 95 ? 'pos' : acc < 85 && st.decisions ? 'neg' : ''}">${st.decisions ? acc.toFixed(1) + '%' : '—'}</b></div>
            <div><span>Mejor racha</span><b>${app.profile.bestStreak}</b></div>
          </div>
          <div class="rail-h sm">Últimas decisiones</div>
          <div class="log">${app.profile.log.slice(0, 8).map(x => `<div class="${x.ok ? 'ok' : 'bad'}"><i>${x.ok ? '✓' : '✗'}</i><span>${x.desc || ''}</span><b>${S.NAMES[x.got]}</b>${x.ok ? '' : `<em>→ ${S.NAMES[x.expected]}</em>`}</div>`).join('') || '<p class="hidden-note">Aún no hay decisiones.</p>'}</div>`;
      } else {
        R += `<div class="rail-h">Sesión de mesa</div>
          <div class="kv-grid"><div><span>Rondas</span><b>${app.calc.rounds}</b></div><div><span>Cartas contadas</span><b>${c.n}</b></div></div>
          <div class="rail-foot">Clic en una carta para quitarla. El conteo se guarda aunque cierres la ventana; pulsa <b>Barajar</b> dos veces cuando el crupier cambie el sabot.</div>`;
      }
      // En pantallas angostas, un solo panel con todo (conteo + análisis) que se desplaza
      if (this.narrow()) {
        const both = '<button class="rail-close" data-close-rail aria-label="Cerrar">✕</button>' + L + '<div class="rail-split"></div>' + R;
        if (both !== this._LR) { this._LR = both; this._L = null; this._R = null; this.el.railL.innerHTML = both; this.el.railR.innerHTML = ''; }
      } else {
        this._LR = null;
        if (L !== this._L) { this._L = L; this.el.railL.innerHTML = L; }
        if (R !== this._R) { this._R = R; this.el.railR.innerHTML = R; }
      }
    }

    /* ------------------------------ Ajustes ------------------------------ */
    buildSettings() {
      const sys = Object.entries(BJ.cfg.SYSTEMS).map(([k, s]) => [k, s.name]);
      const F = [
        { sec: 'Modo' },
        { k: 'mode', label: 'Modo', type: 'select', opts: [['game', 'Juego (entrenamiento)'], ['calc', 'Calculadora (mesa real)']] },
        { sec: 'Conteo' },
        { k: 'system', label: 'Sistema de conteo', type: 'select', opts: sys },
        { k: 'orbShows', label: 'El círculo superior muestra', type: 'select', opts: [['tc', 'Cuenta real'], ['rc', 'Cuenta corriente']] },
        { k: 'showCount', label: 'Mostrar conteo y análisis', hint: 'Desactívalo para practicar contando de cabeza', type: 'toggle' },
        { sec: 'Reglas de la mesa' },
        { k: 'decks', label: 'Mazos', type: 'select', opts: [[1, '1'], [2, '2'], [4, '4'], [6, '6'], [8, '8']], num: true },
        { k: 'h17', label: 'El crupier pide con 17 blando (H17)', type: 'toggle' },
        { k: 'das', label: 'Doblar después de separar (DAS)', type: 'toggle' },
        { k: 'surrender', label: 'Rendición tardía', type: 'toggle' },
        { k: 'bjPays', label: 'El Blackjack paga', type: 'select', opts: [[1.5, '3:2'], [1.2, '6:5']], num: true },
        { k: 'penetration', label: 'Penetración (carta de corte)', type: 'select', opts: [[0.6, '60%'], [0.65, '65%'], [0.7, '70%'], [0.75, '75%'], [0.8, '80%'], [0.85, '85%']], num: true },
        { sec: 'Apuestas' },
        { k: 'unit', label: 'Unidad de apuesta', type: 'select', opts: [[5, '5'], [10, '10'], [25, '25'], [50, '50'], [100, '100']], num: true },
        { k: 'spread', label: 'Rango máximo (unidades)', type: 'select', opts: [[4, '1–4'], [8, '1–8'], [12, '1–12'], [16, '1–16']], num: true },
        { sec: 'Ayudas' },
        { k: 'hints', label: 'Resaltar la jugada recomendada', type: 'toggle' },
        { k: 'coach', label: 'Avisarme cuando me equivoco', type: 'toggle' },
        { k: 'autoFlow', label: 'Calculadora: avance automático', hint: 'Sigue el orden de reparto (tú → crupier → tú)', type: 'toggle' },
        { k: 'speed', label: 'Velocidad de reparto', type: 'select', opts: [['fast', 'Rápida'], ['normal', 'Normal'], ['slow', 'Lenta']] },
        { k: 'sound', label: 'Sonido', type: 'toggle' }
      ];
      let html = '';
      for (const f of F) {
        if (f.sec) { html += `<div class="set-sec">${f.sec}</div>`; continue; }
        if (f.type === 'select') {
          html += `<label class="set-row"><span>${f.label}${f.hint ? `<small>${f.hint}</small>` : ''}</span><select data-k="${f.k}" ${f.num ? 'data-num="1"' : ''}>${f.opts.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label>`;
        } else {
          html += `<label class="set-row"><span>${f.label}${f.hint ? `<small>${f.hint}</small>` : ''}</span><input type="checkbox" class="switch" data-k="${f.k}"></label>`;
        }
      }
      html += `<div class="set-sec">Datos</div>
        <div class="set-btns"><button class="pill-btn" data-cmd="reset-profile">Reiniciar saldo y estadísticas</button>
        <button class="pill-btn" data-cmd="reset-shoe">Barajar sabot del juego</button></div>
        <div class="set-sec">Atajos de teclado</div>
        <div class="shortcuts">
          <div><b>Juego</b></div>
          <div><kbd>H</kbd> Pedir · <kbd>S</kbd> Plantarse · <kbd>D</kbd> Doblar · <kbd>P</kbd> Separar · <kbd>R</kbd> Rendirse</div>
          <div><kbd>Espacio</kbd>/<kbd>Enter</kbd> Repartir · <kbd>←</kbd><kbd>→</kbd> Ficha · <kbd>Y</kbd>/<kbd>N</kbd> Seguro</div>
          <div><b>Calculadora</b></div>
          <div><kbd>2</kbd>–<kbd>9</kbd>, <kbd>0</kbd> <kbd>J</kbd> <kbd>Q</kbd> <kbd>K</kbd> = 10, <kbd>A</kbd>/<kbd>1</kbd> = As</div>
          <div><kbd>Tab</kbd> Cambiar destino · <kbd>C</kbd> Crupier · <kbd>Espacio</kbd> Mi mano · <kbd>M</kbd> Mesa</div>
          <div><kbd>S</kbd> <kbd>H</kbd> <kbd>D</kbd> <kbd>P</kbd> <kbd>R</kbd> Acciones · <kbd>Retroceso</kbd> Deshacer · <kbd>Enter</kbd> Nueva ronda</div>
          <div><b>General</b> · <kbd>F2</kbd> Cambiar modo · <kbd>Esc</kbd> Cerrar paneles</div>
        </div>
        <div class="about">Todo se calcula localmente. Los índices de desviación (Illustrious 18 y Fab 4) se traducen a la escala del sistema elegido con su factor de varianza respecto a Hi-Lo. El EV usa la composición exacta restante del sabot.</div>`;
      this.el.drawerBody.innerHTML = html;
      this.el.drawerBody.addEventListener('change', e => {
        const t = e.target;
        if (!t.dataset.k) return;
        let val = t.type === 'checkbox' ? t.checked : t.value;
        if (t.dataset.num) val = parseFloat(val);
        this.app.setSetting(t.dataset.k, val);
      });
      this.el.drawerBody.addEventListener('click', e => {
        const b = e.target.closest('[data-cmd]');
        if (!b) return;
        if (b.dataset.cmd === 'reset-profile') this.app.resetProfile(b);
        if (b.dataset.cmd === 'reset-shoe') this.app.reshuffleGame();
      });
    }

    syncSettings() {
      const s = this.app.settings;
      this.el.drawerBody.querySelectorAll('[data-k]').forEach(i => {
        if (i.type === 'checkbox') i.checked = !!s[i.dataset.k];
        else i.value = String(s[i.dataset.k]);
      });
    }
  }

  function fmtTc(tc) {
    const v = Math.round(tc * 10) / 10;
    if (v === 0) return '0';
    return (v > 0 ? '+' : '−') + Math.abs(v).toFixed(Math.abs(v) >= 10 ? 0 : 1);
  }

  function actBtn(a, attr) {
    return `<button class="act" ${attr || `data-act="${a}"`} title="${LABEL[a]} (${KEYS[a]})">${svg(a)}<span>${LABEL[a]}</span></button>`;
  }

  function evRow(ana) {
    const keys = Object.keys(ana.ev).sort((a, b) => ana.ev[b] - ana.ev[a]);
    return `<div class="ev-row">${keys.map(k => `<span class="${k === ana.best ? 'best' : ''}">${S.NAMES[k]} <b>${U.signed(ana.ev[k] * 100, 1)}%</b></span>`).join('')}</div>`;
  }

  BJ.UI = UI;
})(window.BJ);
