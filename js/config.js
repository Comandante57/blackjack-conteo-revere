'use strict';
/* =========================================================================
   Configuración global: sistemas de conteo, fichas, reglas por defecto.
   ========================================================================= */
window.BJ = window.BJ || {};

(function (BJ) {
  const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const SUITS = ['s', 'h', 'd', 'c'];
  const VALUES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]; // 11 = As

  const HILO = { 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 0, 8: 0, 9: 0, 10: -1, 11: -1 };

  /* Valores por carta (clave = valor de la carta, 10 = 10/J/Q/K, 11 = As) */
  const SYSTEMS = {
    rapc: {
      name: 'Revere Avanzado (RAPC)', short: 'RAPC', level: 4,
      values: { 2: 2, 3: 3, 4: 3, 5: 4, 6: 3, 7: 2, 8: 0, 9: -1, 10: -3, 11: -4 },
      desc: 'Nivel 4, balanceado y cuenta el As. El sistema más preciso de Lawrence Revere.'
    },
    rpc: {
      name: 'Revere Point Count (RPC)', short: 'RPC', level: 2,
      values: { 2: 1, 3: 2, 4: 2, 5: 2, 6: 2, 7: 1, 8: 0, 9: 0, 10: -2, 11: -2 },
      desc: 'Nivel 2, balanceado. Más simple que el RAPC con muy buena correlación de apuesta.'
    },
    r14: {
      name: 'Revere 14 (R14)', short: 'R14', level: 4,
      values: { 2: 2, 3: 2, 4: 3, 5: 4, 6: 2, 7: 1, 8: 0, 9: -2, 10: -3, 11: 0 },
      desc: 'Nivel 4, As neutro. Excelente para el juego (decisiones de jugada).'
    },
    hilo: {
      name: 'Hi-Lo', short: 'Hi-Lo', level: 1,
      values: HILO,
      desc: 'Nivel 1, el estándar. Los índices de desviación están definidos en esta escala.'
    },
    zen: {
      name: 'Zen Count', short: 'Zen', level: 2,
      values: { 2: 1, 3: 1, 4: 2, 5: 2, 6: 2, 7: 1, 8: 0, 9: 0, 10: -2, 11: -1 },
      desc: 'Nivel 2, balanceado. Buen equilibrio entre apuesta y juego.'
    }
  };

  /* Factor de escala respecto a Hi-Lo (raíz del cociente de varianzas por mazo).
     Sirve para traducir los índices Hi-Lo (Illustrious 18 / Fab 4) a cada sistema. */
  const sumSq = v => VALUES.reduce((s, k) => s + (k === 10 ? 16 : 4) * v[k] * v[k], 0);
  const base = sumSq(HILO);
  Object.values(SYSTEMS).forEach(s => {
    s.scale = Math.sqrt(sumSq(s.values) / base);
    s.balance = VALUES.reduce((a, k) => a + (k === 10 ? 16 : 4) * s.values[k], 0);
  });

  const CHIPS = [
    { v: 5, c: '#2f9d6c' },
    { v: 10, c: '#1688c6' },
    { v: 25, c: '#5b5df2' },
    { v: 50, c: '#d63e88' },
    { v: 100, c: '#e07a2a' },
    { v: 250, c: '#8e4fd9' },
    { v: 500, c: '#3a3a3a' },
    { v: 1000, c: '#c99a1f' }
  ];

  const DEFAULTS = {
    mode: 'game',          // 'game' | 'calc'
    system: 'rapc',
    decks: 8,
    h17: false,
    das: true,
    surrender: false,
    bjPays: 1.5,
    penetration: 0.75,
    hints: true,
    coach: true,
    showCount: true,
    orbShows: 'tc',        // 'tc' | 'rc'
    sound: true,
    speed: 'normal',
    autoFlow: true,
    unit: 25,
    spread: 12,
    startBank: 1000
  };

  const rankValue = r => (r === 'A' ? 11 : (r === 'J' || r === 'Q' || r === 'K' || r === '10') ? 10 : parseInt(r, 10));

  BJ.cfg = { RANKS, SUITS, VALUES, SYSTEMS, CHIPS, DEFAULTS, HILO, rankValue };
})(window.BJ);
