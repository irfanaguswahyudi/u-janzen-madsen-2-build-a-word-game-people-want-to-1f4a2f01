// CHAINFALL — state.js
// One job: the run lifecycle. Modes, timers, lives, levels, stats, objectives,
// the event log, the word history, and local bests. It owns the run object and
// drives tiles.js + chain.js each tick; rendering and input only read it.

import { CONFIG, MODES, MODE_ORDER } from './config.js';
import { createRng, hashSeed } from './rng.js';
import { breakChain, createChainState, getMultiplier, submitWord } from './chain.js';
import {
  advanceTiles, clearColumn, createTileSystem,
  findPlayableWordOnBoard, getOccupancy, removeTiles, spawnRescueWord, spawnTile,
} from './tiles.js';
import { getWordsStartingWith, WORDS } from './words.js';

export const BEST_KEYS = {
  blitz: 'chainfall.best.blitz',
  zen: 'chainfall.best.zen',
};

function loadBest(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? 0 : Number(raw) || 0;
  } catch {
    return 0;
  }
}

function saveBest(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Storage unavailable (private mode, file://) — bests just don't persist.
  }
}

export function getBestForMode(mode, dateKey) {
  if (mode === 'daily' && dateKey) return loadBest(`chainfall.best.daily.${dateKey}`);
  return loadBest(BEST_KEYS[mode] || BEST_KEYS.blitz);
}

export function utcDateString(date) {
  const d = date || new Date();
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function dailySeedFor(dateKey) {
  return `CHAINFALL|${dateKey}|1`;
}

// A fresh run. seedText overrides the seed (Daily uses the date seed;
// screenshots pass 'shot-1'). dateKey pins the UTC date for Daily.
export function createRun(modeId, seedText, dateKey) {
  const mode = MODES[modeId] || MODES.blitz;
  const date = dateKey || utcDateString();
  const seed = modeId === 'daily'
    ? dailySeedFor(date)
    : (seedText || `CHAINFALL|${Date.now()}|${Math.floor(performance.now() * 1000) % 1000000000}`);
  const run = {
    mode: mode.id,
    screen: 'title', // title | play | paused | over
    seed,
    rng: createRng(seed),
    dateKey: date,
    chain: createChainState(),
    tiles: createTileSystem(createRng(seed + '|tiles')),
    score: 0,
    lives: mode.lives,
    level: 1,
    acceptedCount: 0,
    timeLeft: mode.time === null ? null : mode.time,
    elapsed: 0,
    selection: [], // tile objects, in the order the player picked them
    playedWords: new Set(), // words already accepted this run (no repeats)
    wildChooser: null, // tile awaiting a letter choice, or null
    history: [], // newest first: {word, points, mult}
    log: [], // newest first: {t, text}
    stats: {
      attempts: 0, accepted: 0, rejected: 0,
      bestWord: null, // {word, points}
    },
    objectives: { score5000: false, chain10: false, twistUsed: false },
    speed: mode.startSpeed,
    spawnInterval: mode.startInterval,
    spawnClock: 0,
    rescueClock: 0,
    rescueCheckClock: 0,
    endCause: null, // 'timeout' | 'lives'
    endHeading: '',
    floats: [], // {x, y, text, t, color} floating score popups
    shake: 0, // seconds of board shake left
    breakFlash: 0, // seconds of red break tint left
    muted: false,
    best: getBestForMode(mode.id, date),
    pausedFrom: null,
  };
  logEvent(run, `READY: ${mode.label}`);
  logEvent(run, 'TARGET: ANY');
  logEvent(run, 'BOARD: 8 x 6');
  logEvent(run, 'TWISTS: 4 TYPES');
  logEvent(run, `DAILY: ${date} UTC`);
  logEvent(run, 'RESCUE: 3s VERIFIED');
  return run;
}

export function logEvent(run, text) {
  const stamp = run.timeLeft === null
    ? fmtClock(run.elapsed)
    : fmtClock(run.timeLeft);
  run.log.unshift({ t: stamp, text });
  if (run.log.length > 6) run.log.length = 6;
}

export function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function selectMode(run, modeId) {
  if (run.screen !== 'title') return run;
  const fresh = createRun(modeId, null, run.dateKey);
  fresh.muted = run.muted;
  return fresh;
}

// Start the selected mode from the title screen.
export function startRun(run) {
  run.screen = 'play';
  run.spawnClock = 0.4;
  logEvent(run, `START: ${MODES[run.mode].label}`);
  return run;
}

export function pauseRun(run) {
  if (run.screen !== 'play') return run;
  run.screen = 'paused';
  run.pausedFrom = 'play';
  logEvent(run, 'PAUSED');
  return run;
}

export function resumeRun(run) {
  if (run.screen !== 'paused') return run;
  run.screen = 'play';
  logEvent(run, 'RESUMED');
  return run;
}

export function backToTitle(run) {
  const fresh = createRun(run.mode, null, run.dateKey);
  fresh.muted = run.muted;
  fresh.screen = 'title';
  return fresh;
}

function levelFor(mode, acceptedCount) {
  return 1 + Math.floor(acceptedCount / mode.wordsPerLevel);
}

function applyLevel(run) {
  const mode = MODES[run.mode];
  run.level = levelFor(mode, run.acceptedCount);
  run.speed = Math.min(mode.speedCap, mode.startSpeed + mode.speedStep * (run.level - 1));
  run.spawnInterval = Math.max(
    mode.intervalFloor,
    mode.startInterval - mode.intervalStep * (run.level - 1),
  );
}

function clearAnchor(run) {
  for (const tile of run.tiles.tiles) {
    if (tile.anchor) { tile.anchor = false; tile.selected = false; }
  }
}

// Clearing a selection must reset the tiles, not just the array: the
// tile's own selected flag is what typeLetter's pool and the renderer
// read. Emptying run.selection without clearing the flags orphans the
// tiles as permanently selected — they render teal and can never be
// typed again, because typeLetter only draws from unselected tiles.
// (Found by the headless playthrough, run24–run32: after the invalid word
// EEOH, its E/O/H tiles kept selected=true, so typeLetter('H') found no H
// tile and the wrong-start step could never establish a target.)
function clearSelection(run) {
  for (const t of run.selection) {
    t.selected = false;
    if (t.kind === 'wild') t.assigned = null;
  }
  run.selection = [];
}

// A rejected word that is not in the lexicon breaks the chain but costs no
// life: the 2,661-word list is the game's dictionary, and a reasonable word
// missing from it is the list's fault, not the player's. The chain reset
// (and the lost multiplier) is the punishment. Wrong starts, bomb skips,
// overflows and timeouts still cost a life.
// A rejected word while a bomb is armed must not break the chain: if an
// invalid or repeat attempt reset x8 to x1 for free, the detonation penalty
// (100 x the multiplier) would fall from 800 to 100 without a life lost —
// a free dodge. So the chain, the anchor and the multiplier hold, the word
// is cleared, and the fuse keeps ticking. A wrong start still costs a life
// (a deliberate trade: the player can still buy their way out), and
// skipping the bomb still detonates it.
function holdChainForBomb(run) {
  clearSelection(run);
  run.wildChooser = null;
  logEvent(run, 'BOMB STILL LIT — CHAIN HOLDS');
}

function softBreak(run, cause, letter) {
  run.breakFlash = 0.5;
  clearAnchor(run);
  breakChain(run.chain, cause, letter);
  clearSelection(run);
  run.wildChooser = null;
  logEvent(run, run.chain.breakText.replace('WHY THE CHAIN BROKE: ', 'BREAK: '));
  logEvent(run, 'CHAIN RESET');
}

function loseLife(run, cause, letter, column) {
  run.lives -= 1;
  run.shake = 0.18;
  run.breakFlash = 0.5;
  clearAnchor(run);
  breakChain(run.chain, cause, letter, column);
  clearSelection(run);
  run.wildChooser = null;
  logEvent(run, run.chain.breakText.replace('WHY THE CHAIN BROKE: ', 'BREAK: '));
  logEvent(run, 'LIFE LOST');
  if (run.lives <= 0) finishRun(run, 'lives');
}

function bombPenalty(run) {
  const penalty = Math.min(run.score, 100 * getMultiplier(run.chain.link));
  run.score = Math.max(0, run.score - penalty);
  return penalty;
}

function detonateBomb(run, bomb, cause) {
  const penalty = bombPenalty(run);
  clearColumn(run.tiles, bomb.col);
  logEvent(run, `BOMB ${bomb.letter} ${cause === 'bombExpired' ? 'EXPIRED' : 'DETONATED'}`);
  logEvent(run, `SCORE -${penalty}`);
  loseLife(run, cause, bomb.letter, bomb.col);
}

// The word the player currently has selected, with wilds resolved.
export function selectedWord(run) {
  return run.selection.map((t) => (t.kind === 'wild' ? (t.assigned || '?') : t.letter)).join('');
}

export function selectionComplete(run) {
  return run.selection.length > 0 && run.selection.every((t) => t.kind !== 'wild' || t.assigned);
}

// Submit the current selection. Returns the submitWord result.
export function submitSelection(run) {
  const word = selectedWord(run);
  if (word.length < CONFIG.minWord || word.includes('?')) {
    return { accepted: false, reason: 'tooShort', points: 0 };
  }
  const activeBomb = run.tiles.activeBomb;
  // submitWord mutates the chain on acceptance (link, target, chainPoints,
  // best-chain records) before state.js discovers the word is a repeat, so
  // snapshot the chain first: a repeat rejection must restore it exactly,
  // or the rejected word would inflate the link, the target and the
  // best-chain records. (Invalid / wrong-start / bomb-skipped rejections
  // return early from submitWord without mutating, so they need no snapshot.)
  const chainBefore = {
    link: run.chain.link,
    target: run.chain.target,
    chainPoints: run.chain.chainPoints,
    longestChain: run.chain.longestChain,
    bestChainPoints: run.chain.bestChainPoints,
  };
  const result = submitWord(run.chain, word, run.selection, {
    activeBombTile: activeBomb,
    secondsLeft: run.timeLeft === null ? 0 : run.timeLeft,
    timed: run.timeLeft !== null,
  });
  run.stats.attempts += 1;
  if (!result.accepted) {
    run.stats.rejected += 1;
    if (result.reason === 'invalid') {
      logEvent(run, `"${word}" NOT IN LEXICON`);
      // An invalid word while a bomb is armed holds the chain (see
      // holdChainForBomb): the player cannot spend a garbage submission to
      // cut the detonation penalty from 800 to 100 for free.
      if (activeBomb) holdChainForBomb(run);
      else softBreak(run, 'invalid', word);
    } else if (result.reason === 'wrongStart') {
      logEvent(run, `WRONG START ${result.actual}, NEED ${result.expected}`);
      loseLife(run, 'wrongStart', { actual: result.actual, expected: result.expected });
    } else if (result.reason === 'bombSkipped') {
      detonateBomb(run, activeBomb, 'bombSkipped');
    }
    return result;
  }
  // No repeats in a run: a word already played this run is rejected after
  // the lexicon / chain-start / bomb checks, like an invalid word — the
  // chain breaks but no life is lost (the player cannot see the full
  // played list, only the last five). Stored lowercase: the ENDINGS filter,
  // the continuation counter and the rescue all compare lowercase words
  // against this set, so an uppercase entry here would silently disable
  // all three exclusions.
  if (run.playedWords.has(word.toLowerCase())) {
    run.stats.rejected += 1;
    logEvent(run, `"${word}" ALREADY PLAYED`);
    // A repeat is a complete no-op on the chain: restore the pre-submission
    // chain first (submitWord already accepted the word and mutated it),
    // then break or hold as usual. Without this, the rejected word would
    // leave the link incremented, the target moved, and the best-chain
    // records inflated.
    Object.assign(run.chain, chainBefore);
    // A repeat while a bomb is armed holds the chain too (same free-dodge
    // rule as an invalid word): the multiplier and the anchor survive, and
    // the fuse keeps ticking.
    if (activeBomb) holdChainForBomb(run);
    else softBreak(run, 'repeat', word);
    return { accepted: false, reason: 'repeat', points: 0 };
  }
  // Accepted.
  run.stats.accepted += 1;
  run.acceptedCount += 1;
  run.playedWords.add(word.toLowerCase());
  run.score += result.points;
  const entry = { word, points: result.points, mult: result.detail.multiplier };
  run.history.unshift(entry);
  if (run.history.length > 5) run.history.length = 5;
  if (!run.stats.bestWord || result.points > run.stats.bestWord.points) {
    run.stats.bestWord = { word, points: result.points };
  }
  if (run.selection.some((t) => t.kind !== 'normal')) run.objectives.twistUsed = true;
  if (run.score >= 5000) run.objectives.score5000 = true;
  if (run.chain.link >= 10) run.objectives.chain10 = true;
  applyLevel(run);
  // Anchor: the last tile of the word stays on the board as the first letter
  // of the next word — the chain's ending choice is now a physical tile, not
  // just a letter in the HUD. A bomb tile used as the word's last letter is
  // defused into a normal tile and becomes the anchor: ending on the bomb is
  // the cleanest defuse, and the anchor must always be the target letter.
  const anchorTile = run.selection[run.selection.length - 1] || null;
  const defusedBomb = anchorTile && anchorTile.kind === 'bomb';
  if (defusedBomb) {
    anchorTile.kind = 'normal';
    anchorTile.fuse = null;
    run.tiles.activeBomb = null;
  }
  const removedIds = run.selection.map((t) => t.id);
  const removed = removeTiles(run.tiles, removedIds, anchorTile ? anchorTile.id : null);
  const cx = removed.length ? removed.reduce((s, t) => s + t.x, 0) / removed.length : 0;
  const cy = removed.length ? Math.min(...removed.map((t) => t.y)) : 0;
  run.floats.push({ x: cx + 34, y: cy, text: `+${result.points}`, t: 0.7, color: '#4ade80' });
  // A defuse is the game's defining moment, so it gets its own marker above
  // the new anchor — the conversion from bomb to anchor is visible, not
  // something the player has to infer from the log.
  if (defusedBomb) {
    run.floats.push({ x: anchorTile.x + 34, y: anchorTile.y - 10, text: 'DEFUSED', t: 0.7, color: '#f87171' });
  }
  if (anchorTile) {
    anchorTile.selected = true;
    run.selection = [anchorTile];
    const anchorLetter = anchorTile.kind === 'wild' ? (anchorTile.assigned || '?') : anchorTile.letter;
    logEvent(run, `ANCHOR ${anchorLetter} KEPT`);
  } else {
    run.selection = [];
  }
  run.wildChooser = null;
  // A defuse is logged as a defuse (not a plain word line): it is the run's
  // most important event, and the plain line would bury it.
  logEvent(run, defusedBomb
    ? `DEFUSED: ${word} +${result.points} x${result.detail.multiplier}`
    : `${word} +${result.points} x${result.detail.multiplier}`);
  return result;
}

export function finishRun(run, cause) {
  if (run.screen === 'over') return run;
  clearAnchor(run);
  clearSelection(run);
  run.screen = 'over';
  run.endCause = cause;
  if (cause === 'timeout') {
    run.endHeading = 'TIME UP';
    breakChain(run.chain, 'timeout');
  } else {
    run.endHeading = run.mode === 'zen' ? 'RUN OVER' : 'GAME OVER';
  }
  run.chain.longestChain = Math.max(run.chain.longestChain, run.chain.link);
  run.chain.bestChainPoints = Math.max(run.chain.bestChainPoints, run.chain.chainPoints);
  const key = run.mode === 'daily' ? `chainfall.best.daily.${run.dateKey}` : BEST_KEYS[run.mode];
  if (run.score > run.best) {
    run.best = run.score;
    saveBest(key, run.score);
    logEvent(run, `NEW BEST: ${run.score}`);
  }
  logEvent(run, run.endHeading);
  return run;
}

export function accuracy(run) {
  if (run.stats.attempts === 0) return 0;
  return Math.round((run.stats.accepted / run.stats.attempts) * 1000) / 10;
}

// One fixed simulation step (dt = 1/60). Only runs while screen === 'play'.
export function tickRun(run, dt) {
  if (run.screen !== 'play') return;
  const mode = MODES[run.mode];
  // Timer first: a timeout ends the round before any bomb expiry on this tick.
  if (run.timeLeft !== null) {
    run.timeLeft -= dt;
    if (run.timeLeft <= 0) {
      run.timeLeft = 0;
      finishRun(run, 'timeout');
      return;
    }
  } else {
    run.elapsed += dt;
  }
  // Spawn clock.
  run.spawnClock -= dt;
  if (run.spawnClock <= 0) {
    run.spawnClock += run.spawnInterval;
    const res = spawnTile(run.tiles, run.chain.target, (target) => {
      const pool = getWordsStartingWith(target);
      return pool.length ? run.rng.pick(pool) : WORDS[run.rng.int(0, WORDS.length)];
    });
    if (res.overflow) {
      loseLife(run, 'overflow', null, '?');
      if (run.screen !== 'play') return;
    }
  }
  // Falling, landing, bomb fuse, frozen locks.
  const events = advanceTiles(run.tiles, dt, run.speed);
  for (const ev of events) {
    if (ev.type === 'bombExpired') {
      detonateBomb(run, ev.tile, 'bombExpired');
      if (run.screen !== 'play') return;
    }
  }
  // Dead-end rescue: no playable word for 3 continuous seconds. The rescue
  // drops the letters of a verified playable word (bomb-aware, anchor-aware),
  // so the board is guaranteed playable once they land.
  run.rescueCheckClock -= dt;
  if (run.rescueCheckClock <= 0) {
    run.rescueCheckClock = 0.5;
    if (!findPlayableWordOnBoard(run.tiles, run.chain.target)) {
      run.rescueClock += 0.5;
      if (run.rescueClock >= CONFIG.rescueAfter) {
        run.rescueClock = 0;
        const anchorTile = run.tiles.tiles.find((t) => t.anchor);
        const anchorLetter = anchorTile
          ? (anchorTile.kind === 'wild' ? (anchorTile.assigned || anchorTile.letter) : anchorTile.letter)
          : null;
        const rescue = spawnRescueWord(run.tiles, run.chain.target, run.tiles.activeBomb, anchorLetter, run.playedWords);
        if (rescue) logEvent(run, `RESCUE: ${rescue.word} DROPPED`);
      }
    } else {
      run.rescueClock = 0;
    }
  }
  // Effects decay.
  if (run.shake > 0) run.shake = Math.max(0, run.shake - dt);
  if (run.breakFlash > 0) run.breakFlash = Math.max(0, run.breakFlash - dt);
  for (const f of run.floats) f.t -= dt;
  run.floats = run.floats.filter((f) => f.t > 0);
}

export { MODE_ORDER };
