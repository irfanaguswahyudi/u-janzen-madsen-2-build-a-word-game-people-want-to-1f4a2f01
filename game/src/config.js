// CHAINFALL — config.js
// One job: every constant the game runs on — geometry, modes, letter values,
// spawn weights, twist tiles, colours and UI text. No logic lives here, so the
// rest of the game can be tuned by editing this file alone.

export const CONFIG = {
  name: 'CHAINFALL',
  subtitle: 'Keep your last tile · 2,661 words · 3 modes',
  width: 1280,
  height: 720,
  step: 1 / 60,
  maxCatchUp: 5,
  cols: 8,
  rows: 6,
  tile: 68,
  gap: 8,
  pitch: 76,
  boardX: 284,
  boardY: 136,
  boardW: 600,
  boardH: 448,
  minWord: 3,
  maxWord: 8,
  wordlistSize: 2661,
  bombFuse: 9,
  bombBonus: 25,
  frozenLock: 3,
  rescueAfter: 3,
  rescueSpeed: 3,
  maxMultiplier: 8,
  startLives: 3,
  blitzTime: 90,
  timeBonusStep: 5,
  // Nominal level speed (shown in the HUD) is per the design spec, but a tile
  // has up to 456 px to fall — so the sim multiplies it for real motion.
  fallSpeedMult: 5,
  // Length bonus by word length (index = length).
  lengthBonus: [0, 0, 0, 0, 10, 20, 30, 40, 50],
};

// Scrabble-style letter values (spec section 1).
export const LETTER_POINTS = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1,
  M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8,
  Y: 4, Z: 10,
};

// Spawn weight per letter, percent, sums to 100 (spec section 2).
export const LETTER_WEIGHTS = {
  A: 8.20, B: 1.50, C: 2.80, D: 4.30, E: 12.45, F: 2.20, G: 2.00, H: 6.10,
  I: 7.00, J: 0.15, K: 0.80, L: 4.00, M: 2.40, N: 6.70, O: 7.50, P: 1.90,
  Q: 0.10, R: 6.00, S: 6.30, T: 9.10, U: 2.80, V: 1.00, W: 2.40, X: 0.20,
  Y: 2.00, Z: 0.10,
};

// Twist tiles: rate is the per-spawn probability, colour/icon/legend per spec.
export const TWIST_TYPES = {
  wild:   { rate: 0.05, color: '#22d3ee', dark: '#0e7490', icon: '?',    label: 'WILD',   blurb: '? WILD chooses any letter' },
  double: { rate: 0.04, color: '#fbbf24', dark: '#92400e', icon: '2x',   label: 'DOUBLE', blurb: 'GOLD 2x doubles its letter' },
  bomb:   { rate: 0.02, color: '#ef4444', dark: '#7f1d1d', icon: '!',    label: 'BOMB',   blurb: '! BOMB must be used next' },
  frozen: { rate: 0.02, color: '#7dd3fc', dark: '#075985', icon: 'ICE',  label: 'FROZEN', blurb: 'ICE frozen 3s — no new tiles' },
};

export const MODES = {
  blitz: {
    id: 'blitz', label: 'BLITZ', time: 90, lives: 3,
    startSpeed: 34, speedStep: 4.5, speedCap: 88,
    startInterval: 1.10, intervalStep: 0.04, intervalFloor: 0.62,
    wordsPerLevel: 8, timed: true,
    blurb: '90 seconds. Score as much as you can.',
  },
  zen: {
    id: 'zen', label: 'ZEN', time: null, lives: 3,
    startSpeed: 30, speedStep: 4, speedCap: 88,
    startInterval: 1.18, intervalStep: 0.03, intervalFloor: 0.62,
    wordsPerLevel: 6, timed: false,
    blurb: 'No clock. Three lives. Tiles keep getting faster.',
  },
  daily: {
    id: 'daily', label: 'DAILY', time: 90, lives: 3,
    startSpeed: 34, speedStep: 4.5, speedCap: 88,
    startInterval: 1.10, intervalStep: 0.04, intervalFloor: 0.62,
    wordsPerLevel: 8, timed: true,
    blurb: 'Seeded by UTC date. One seed a day.',
  },
};

export const MODE_ORDER = ['blitz', 'zen', 'daily'];

// Fixed layout boxes at 1280x720 (spec section 4). render.js draws from these.
export const UI = {
  topBar: { x: 16, y: 12, w: 1248, h: 60 },
  leftPanel: { x: 16, y: 84, w: 224, h: 572 },
  fieldPanel: { x: 248, y: 84, w: 672, h: 572 },
  rightPanel: { x: 936, y: 84, w: 328, h: 572 },
  bottomBar: { x: 16, y: 668, w: 1248, h: 40 },
  targetBox: { x: 28, y: 96, w: 200, h: 100 },
  bestBox: { x: 28, y: 204, w: 200, h: 56 },
  modeBox: { x: 28, y: 268, w: 200, h: 88 },
  objectivesBox: { x: 28, y: 364, w: 200, h: 108 },
  logBox: { x: 28, y: 480, w: 200, h: 164 },
  toolbar: { x: 260, y: 96, w: 648, h: 32 },
  breakBox: { x: 260, y: 592, w: 648, h: 52 },
  historyBox: { x: 948, y: 96, w: 304, h: 190 },
  legendBox: { x: 948, y: 294, w: 304, h: 128 },
  howtoBox: { x: 948, y: 430, w: 304, h: 214 },
  toolbarButtons: {
    action: { x: 260, y: 96, w: 150, h: 32 },
    clear: { x: 418, y: 96, w: 86, h: 32 },
    pause: { x: 512, y: 96, w: 86, h: 32 },
    sound: { x: 606, y: 96, w: 86, h: 32 },
    preview: { x: 706, y: 96, w: 202, h: 32 },
  },
  modeRows: {
    blitz: { x: 28, y: 268, w: 200, h: 27 },
    zen: { x: 28, y: 297, w: 200, h: 27 },
    daily: { x: 28, y: 326, w: 200, h: 27 },
  },
  endPanel: { x: 288, y: 150, w: 592, h: 494 },
  endButtons: {
    restart: { x: 320, y: 556, w: 240, h: 44 },
    title: { x: 600, y: 556, w: 240, h: 44 },
  },
  pausePanel: { x: 368, y: 220, w: 384, h: 280 },
  pauseButtons: {
    resume: { x: 408, y: 300, w: 304, h: 44 },
    restart: { x: 408, y: 356, w: 304, h: 44 },
    title: { x: 408, y: 412, w: 304, h: 44 },
  },
  chooser: { x: 284, y: 300, cell: 46, gap: 4, cols: 13 },
  palette: {
    bg: '#16181d', panel: '#1f222a', panelEdge: '#343945',
    ink: '#f2f0e9', dim: '#a8adb8', faint: '#8a90a0', teal: '#2dd4bf', amber: '#fbbf24',
    red: '#ef4444', cyan: '#22d3ee', ice: '#7dd3fc', green: '#4ade80',
    tile: '#e8e4d8', tileInk: '#1c1e24', selected: '#2dd4bf',
  },
  howtoLines: [
    'Build 3-8 letter words. No repeats in a run.',
    'Click or type letters; any tile, anywhere.',
    'ENTER submits. BACKSPACE undoes. DEL clears.',
    'Your last tile stays as ANCHOR for next word.',
    '? WILD: type a letter, or click to pick one.',
    '! BOMB must be used next — or it detonates.',
    'Played words clear tiles, except the anchor.',
  ],
  fixTips: {
    wrongStart: 'NEXT TIME: Start with the large NEXT LETTER target before adding the rest.',
    invalid: 'NEXT TIME: Check the selected tiles against CHAINFALL\'s 2,661-word dictionary before SUBMIT.',
    repeat: 'NEXT TIME: Play a fresh word — repeats break the chain.',
    timeout: 'NEXT TIME: Clear a short link before the clock reaches 00:00.',
    bomb: 'NEXT TIME: Spend the lit {letter} Bomb in your next accepted word; its fuse is 9 seconds.',
    overflow: 'NEXT TIME: Clear the tallest column before it reaches six tiles.',
  },
};
