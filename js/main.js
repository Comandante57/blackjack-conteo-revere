'use strict';
/* =========================================================================
   Aplicación: estado persistente, sonido, teclado y arranque.
   ========================================================================= */
(function (BJ) {
  const { U } = BJ;

  /* ------------------------- Sonido sintetizado ------------------------- */
  class Sound {
    constructor(app) { this.app = app; }
    get on() { return this.app.settings.sound; }
    ctx() {
      if (!this._c) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; this._c = new C(); }
      if (this._c.state === 'suspended') this._c.resume();
      return this._c;
    }
    noise(dur, freq, gain, q = 1.2) {
      const c = this.ctx(); if (!c) return;
      const len = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      const src = c.createBufferSource(); src.buffer = buf;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
      const g = c.createGain(); g.gain.value = gain;
      src.connect(f).connect(g).connect(c.destination);
      src.start();
    }
    tone(freq, dur, gain, delay = 0, type = 'sine') {
      const c = this.ctx(); if (!c) return;
      const t = c.currentTime + delay;
      const o = c.createOscillator(); o.type = type; o.frequency.value = freq;
      const g = c.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(c.destination);
      o.start(t); o.stop(t + dur + 0.02);
    }
    card() { if (this.on) this.noise(0.07, 2600, 0.5); }
    tick() { if (this.on) this.noise(0.025, 4200, 0.25, 2); }
    chip() { if (this.on) { this.tone(2350, 0.09, 0.08); this.tone(3350, 0.07, 0.05, 0.03); } }
    shuffle() { if (this.on) for (let i = 0; i < 9; i++) setTimeout(() => this.noise(0.05, 2000 + i * 120, 0.25), i * 45); }
    win() { if (this.on) [660, 880, 1320].forEach((f, i) => this.tone(f, 0.22, 0.05, i * 0.07, 'triangle')); }
  }

  const freshProfile = bank => ({
    bankroll: bank, streak: 0, bestStreak: 0, chipIndex: 2, log: [],
    stats: { hands: 0, rounds: 0, wins: 0, losses: 0, pushes: 0, blackjacks: 0, net: 0, decisions: 0, correct: 0 }
  });

  class App {
    constructor() {
      this.settings = Object.assign({}, BJ.cfg.DEFAULTS, U.store.get('bj.settings', {}));
      const fp = freshProfile(this.settings.startBank);
      const sp = U.store.get('bj.profile', {});
      this.profile = Object.assign(fp, sp, { stats: Object.assign(fp.stats, sp.stats || {}) });
      if (!Array.isArray(this.profile.log)) this.profile.log = [];
      this.audio = new Sound(this);
      this.game = new BJ.Game(this);
      this.calc = new BJ.Calc(this);
      this.ui = new BJ.UI(this);
      this.bindKeys();
      window.addEventListener('resize', () => this.render());
      // Al cargar la tipografía cambian las alturas: volver a ajustar
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { this.ui._fitKey = null; this.render(); });
      window.addEventListener('load', () => { this.ui._fitKey = null; this.render(); });
      window.addEventListener('beforeunload', () => this.saveProfile());
      this.ui.render();
    }

    get rules() {
      const s = this.settings;
      return { h17: s.h17, das: s.das, surrender: s.surrender, bjPays: s.bjPays, decks: s.decks };
    }

    render() {
      if (this._raf) return;
      this._raf = requestAnimationFrame(() => { this._raf = 0; this.ui.render(); });
    }
    toast(html, ms) { this.ui.toast(html, ms); }
    saveSettings() { U.store.set('bj.settings', this.settings); }
    saveProfile() { U.store.set('bj.profile', this.profile); }

    setSetting(k, v) {
      const old = this.settings[k];
      if (old === v) return;
      this.settings[k] = v;
      this.saveSettings();
      if (k === 'system') {
        this.game.counter.setSystem(v);
        this.calc.counter.setSystem(v);
        this.toast(`Sistema: <b>${BJ.cfg.SYSTEMS[v].name}</b> · conteo recalculado`);
      }
      if (k === 'decks') {
        this.calc.counter.decks = v;
        this.calc.counter.recompute();
        this.calc.save();
        this.game.pendingShoe = true;
        if (this.game.state === 'betting') this.game.resetShoe(true);
      }
      if (k === 'penetration') {
        this.game.pendingShoe = true;
        if (this.game.state === 'betting') this.game.resetShoe(true);
      }
      if (k === 'mode') this.toast(v === 'calc' ? 'Modo <b>Calculadora</b> · introduce las cartas de tu mesa' : 'Modo <b>Juego</b>');
      this.ui.syncSettings();
      this.render();
    }

    refill() {
      this.profile.bankroll += this.settings.startBank;
      this.saveProfile();
      this.toast(`+${U.fmt(this.settings.startBank)} fichas de práctica`);
      this.render();
    }

    resetProfile(btn) {
      if (!btn.dataset.armed) {
        btn.dataset.armed = '1';
        btn.textContent = '¿Seguro? Pulsa otra vez';
        setTimeout(() => { delete btn.dataset.armed; btn.textContent = 'Reiniciar saldo y estadísticas'; }, 2500);
        return;
      }
      this.profile = freshProfile(this.settings.startBank);
      this.saveProfile();
      delete btn.dataset.armed;
      btn.textContent = 'Reiniciar saldo y estadísticas';
      this.toast('Saldo y estadísticas reiniciados');
      this.render();
    }

    reshuffleGame() {
      if (this.game.state !== 'betting' && this.game.state !== 'over') { this.toast('Termina la mano antes de barajar'); return; }
      this.game.clearTable(false);
      this.game.resetShoe(true);
      this.render();
    }

    /* ------------------------------ Teclado ------------------------------ */
    bindKeys() {
      document.addEventListener('keydown', e => {
        if (e.target.closest && e.target.closest('input, select, textarea')) return;
        if (e.ctrlKey && e.key.toLowerCase() === 'z' && this.settings.mode === 'calc') { e.preventDefault(); this.calc.undo(); return; }
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const k = e.key.toLowerCase();
        if (k === 'escape') { this.ui.toggleDrawer(false); this.ui.toggleRail(false); return; }
        if (k === 'f2') { e.preventDefault(); this.setSetting('mode', this.settings.mode === 'game' ? 'calc' : 'game'); return; }
        if (this.ui.el.drawer.classList.contains('open')) return;
        if (this.settings.mode === 'game') this.gameKey(k, e); else this.calcKey(k, e);
      });
    }

    gameKey(k, e) {
      const g = this.game;
      const acts = { h: 'hit', s: 'stand', d: 'double', p: 'split', r: 'surrender' };
      if (acts[k]) { g.act(acts[k]); return; }
      if (k === 'y') { g.resolveInsurance(true); return; }
      if (k === 'n') { g.resolveInsurance(false); return; }
      if (g.state === 'betting' || g.state === 'over') {
        if (k === 'arrowleft') { e.preventDefault(); g.setChip(g.chipIndex - 1); }
        else if (k === 'arrowright') { e.preventDefault(); g.setChip(g.chipIndex + 1); }
        else if (k === ' ' || k === 'enter') { e.preventDefault(); g.deal(g.chipValue); }
      }
    }

    calcKey(k, e) {
      const c = this.calc;
      const ranks = { '2': '2', '3': '3', '4': '4', '5': '5', '6': '6', '7': '7', '8': '8', '9': '9', '0': '10', t: '10', j: 'J', q: 'Q', k: 'K', a: 'A', '1': 'A' };
      if (ranks[k]) { e.preventDefault(); c.add(ranks[k]); return; }
      const acts = { h: 'hit', s: 'stand', d: 'double', p: 'split', r: 'surrender', i: 'insurance' };
      if (acts[k]) { c.act(acts[k]); return; }
      if (k === 'tab') { e.preventDefault(); c.cycleTarget(); return; }
      if (k === 'c') { c.setTarget('dealer'); return; }
      if (k === 'm') { c.setTarget('table'); return; }
      if (k === ' ') { e.preventDefault(); c.setTarget('player'); return; }
      if (k === 'backspace' || k === 'delete') { e.preventDefault(); c.undo(); return; }
      if (k === 'enter') { e.preventDefault(); c.newRound(); }
    }
  }

  window.addEventListener('DOMContentLoaded', () => { BJ.app = new App(); });
})(window.BJ);
