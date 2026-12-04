// CHAINFALL — main.js
// One job: boot the game and run it. Parses ?seed / ?shot / ?mode, owns the
// fixed-step loop, the controller input.js calls into, bomb tick sounds, and
// the aria-live announcements. All rules live in state/chain/tiles; all
// drawing lives in render.js.

import { CONFIG } from './config.js';
import { createAudio, playEvent, setMuted } from './audio.js';
import { attachInput } from './input.js';
import { renderFrame } from './render.js';
import { applyShot, SHOT_NAMES } from './shots.js';
import {
  backToTitle, createRun, pauseRun, resumeRun, selectMode, startRun,
  submitSelection, tickRun,
} from './state.js';

const KIND_ORDER = { normal: 0, double: 1, bomb: 2, frozen: 3, wild: 4 };

export function boot() {
  const params = new URLSearchParams(window.location.search);
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const statusEl = document.getElementById('status');
  const audio = createAudio();

  const modeParam = params.get('mode');
  const mode = ['blitz', 'zen', 'daily'].includes(modeParam) ? modeParam : 'blitz';
  const seedParam = params.get('seed');
  let run = createRun(mode, seedParam ? `run-${seedParam}` : undefined);
  run.muted = false;

  const shot = params.get('shot');
  const shotMode = shot && SHOT_NAMES.includes(shot);
  if (shotMode) {
    applyShot(shot, run);
    let paints = 0;
    const paint = () => {
      renderFrame(ctx, run);
      paints += 1;
      if (paints < 2) requestAnimationFrame(paint);
      else window.__shotReady = true;
    };
    requestAnimationFrame(paint);
    window.__chainfall = { run, shot };
    return { run, shot: true };
  }

  // ---------- controller: the only way input changes the run ----------
  const controller = {
    clickTile(tile) {
      if (run.screen !== 'play') return;
      const idx = run.selection.indexOf(tile);
      if (idx >= 0) {
        // The anchor is the first letter of the next word and cannot be
        // deselected; clicking it again is a no-op.
        if (idx === 0 && tile.anchor) return;
        // Deselect this tile and everything picked after it.
        for (let i = idx; i < run.selection.length; i++) {
          run.selection[i].selected = false;
          if (run.selection[i].kind === 'wild') run.selection[i].assigned = null;
        }
        run.selection.length = idx;
        if (run.wildChooser && !run.selection.includes(run.wildChooser)) run.wildChooser = null;
        playEvent(audio, 'click');
        return;
      }
      if (run.selection.length >= CONFIG.maxWord) return;
      tile.selected = true;
      run.selection.push(tile);
      if (tile.kind === 'wild' && !tile.assigned) run.wildChooser = tile;
      playEvent(audio, 'click');
    },
    typeLetter(ch) {
      if (run.screen !== 'play') return;
      const pool = run.tiles.tiles.filter((t) => !t.selected);
      const match = (t) => {
        // Case-insensitive: tile letters are uppercase, typed input may not be.
        const shown = (t.kind === 'wild' ? (t.assigned || '?') : t.letter).toUpperCase();
        if (t.kind === 'wild') return t.assigned ? shown === ch.toUpperCase() : true;
        return shown === ch.toUpperCase();
      };
      const candidates = pool.filter(match);
      if (candidates.length === 0 || run.selection.length >= CONFIG.maxWord) return;
      // A live bomb tile must be picked first when it matches the typed
      // letter: typing the bomb's letter while a normal tile with the same
      // letter sits on the board must use the bomb, or the word is rejected
      // as a bomb skip even though the player typed the right letter.
      const bomb = run.tiles.activeBomb;
      candidates.sort((a, b) => {
        const bombFirst = (bomb && a.id === bomb.id ? 0 : 1) - (bomb && b.id === bomb.id ? 0 : 1);
        if (bombFirst !== 0) return bombFirst;
        const kind = KIND_ORDER[a.kind] - KIND_ORDER[b.kind];
        if (kind !== 0) return kind;
        if (b.y !== a.y) return b.y - a.y; // nearest the bottom first
        return a.x - b.x; // then leftmost
      });
      const tile = candidates[0];
      tile.selected = true;
      if (tile.kind === 'wild' && !tile.assigned) tile.assigned = ch.toUpperCase();
      run.selection.push(tile);
      playEvent(audio, 'click');
    },
    assignWild(ch) {
      const tile = run.wildChooser;
      if (!tile) return;
      tile.assigned = ch;
      run.wildChooser = null;
      playEvent(audio, 'click');
    },
    cancelChooser() {
      const tile = run.wildChooser;
      if (!tile) return;
      const idx = run.selection.indexOf(tile);
      if (idx >= 0) run.selection.splice(idx, 1);
      tile.selected = false;
      tile.assigned = null;
      run.wildChooser = null;
    },
    selectMode(id) {
      if (run.screen !== 'title') return;
      const muted = run.muted;
      run = selectMode(run, id);
      run.muted = muted;
      setMuted(audio, muted);
      playEvent(audio, 'click');
    },
    pressButton(action) {
      switch (action) {
        case 'start':
          if (run.screen === 'title') {
            startRun(run);
            playEvent(audio, 'click');
          }
          break;
        case 'submit': {
          if (run.screen !== 'play') break;
          const before = run.chain.link;
          const result = submitSelection(run);
          if (result.accepted) {
            playEvent(audio, 'accept');
            if (run.chain.link > before) playEvent(audio, 'chainUp');
          } else if (result.reason === 'invalid' || result.reason === 'wrongStart' || result.reason === 'bombSkipped') {
            playEvent(audio, 'break');
          }
          announce();
          break;
        }
        case 'clear':
          if (run.screen !== 'play') break;
          {
            // Clearing keeps the anchor: it is the first letter of the next
            // word, and a wild anchor keeps its assigned letter.
            const anchor = run.selection.find((t) => t.anchor);
            for (const t of run.selection) {
              if (t === anchor) continue;
              t.selected = false;
              if (t.kind === 'wild') t.assigned = null;
            }
            run.selection = anchor ? [anchor] : [];
          }
          run.wildChooser = null;
          playEvent(audio, 'click');
          break;
        case 'undo': {
          if (run.screen !== 'play') break;
          const last = run.selection[run.selection.length - 1];
          if (!last || last.anchor) break; // the anchor never undoes
          run.selection.pop();
          last.selected = false;
          if (last.kind === 'wild') last.assigned = null;
          if (run.wildChooser === last) run.wildChooser = null;
          playEvent(audio, 'click');
          break;
        }
        case 'pause':
          if (run.screen === 'play') { pauseRun(run); playEvent(audio, 'click'); announce(); }
          break;
        case 'resume':
          if (run.screen === 'paused') { resumeRun(run); playEvent(audio, 'click'); }
          break;
        case 'restart': {
          const muted = run.muted;
          const modeId = run.mode;
          run = createRun(modeId, undefined, run.dateKey);
          run.muted = muted;
          setMuted(audio, muted);
          startRun(run);
          playEvent(audio, 'click');
          break;
        }
        case 'title': {
          const muted = run.muted;
          run = backToTitle(run);
          run.muted = muted;
          setMuted(audio, muted);
          playEvent(audio, 'click');
          break;
        }
        case 'mute':
          run.muted = !run.muted;
          setMuted(audio, run.muted);
          if (!run.muted) playEvent(audio, 'click');
          break;
        default:
          break;
      }
    },
  };

  function announce() {
    if (!statusEl) return;
    const target = run.chain.target || 'ANY';
    let text = `Score ${run.score}. Next letter ${target}. Lives ${run.lives}.`;
    if (run.screen === 'over') text = `${run.endHeading}. Final score ${run.score}. ${run.chain.breakText}`;
    else if (run.screen === 'paused') text = 'Paused.';
    if (statusEl.textContent !== text) statusEl.textContent = text;
  }

  attachInput(canvas, () => run, controller);

  // ---------- fixed-step loop ----------
  let last = performance.now();
  let acc = 0;
  let bombTickClock = 0;
  let lastScreen = run.screen;
  let lastScore = run.score;
  let lastLives = run.lives;

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    let steps = 0;
    while (acc >= CONFIG.step && steps < CONFIG.maxCatchUp) {
      tickRun(run, CONFIG.step);
      acc -= CONFIG.step;
      steps += 1;
    }
    if (steps === CONFIG.maxCatchUp) acc = 0;
    // Bomb ticking in the final 2 seconds of a live fuse.
    const bomb = run.tiles.activeBomb;
    if (run.screen === 'play' && bomb && bomb.state === 'landed' && bomb.fuse !== null && bomb.fuse <= 2 && bomb.fuse > 0) {
      bombTickClock += dt;
      const interval = bomb.fuse <= 1 ? 0.125 : 0.25;
      if (bombTickClock >= interval) {
        bombTickClock = 0;
        playEvent(audio, 'bombTick');
      }
    } else {
      bombTickClock = 0;
    }
    if (run.screen !== lastScreen || run.score !== lastScore || run.lives !== lastLives) {
      lastScreen = run.screen;
      lastScore = run.score;
      lastLives = run.lives;
      announce();
      if (run.screen === 'over') playEvent(audio, 'win');
    }
    renderFrame(ctx, run);
    requestAnimationFrame(frame);
  }

  renderFrame(ctx, run);
  window.__ready = true;
  window.__chainfall = { get run() { return run; }, controller };
  requestAnimationFrame(frame);
  return { run, shot: false };
}

export function startLoop() {
  return boot();
}

export function stopLoop() {
  // The loop is driven by requestAnimationFrame; nothing to stop in tests.
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
}
