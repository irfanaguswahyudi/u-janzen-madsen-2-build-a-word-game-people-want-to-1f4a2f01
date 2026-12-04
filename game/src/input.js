// CHAINFALL — input.js
// One job: translate browser events into game actions. Keyboard (type letters,
// Enter submit, Backspace undo, Delete clear, Esc pause, M mute, 1-3 modes, Space
// start) and pointer (click tiles, toolbar, mode rows, overlays, wild chooser).
// The clear key is Delete, not X: X is a letter (TEXT, XENON), and the
// letter branch runs before the switch, so an 'x' case there would be dead
// code while the docs claimed X clears. Hit regions come from config.js UI
// boxes, the same ones render.js draws, so a click always lands where the
// button is painted. This file never mutates game state itself — it calls
// the controller main.js hands it.

import { CONFIG, UI } from './config.js';

function inBox(x, y, box) {
  return x >= box.x && x < box.x + box.w && y >= box.y && y < box.y + box.h;
}

function tileAt(run, x, y) {
  let best = null;
  for (const tile of run.tiles.tiles) {
    if (x >= tile.x && x < tile.x + CONFIG.tile && y >= tile.y && y < tile.y + CONFIG.tile) {
      // Overlapping falling tiles: prefer the lowest (largest y).
      if (!best || tile.y > best.y) best = tile;
    }
  }
  return best;
}

function chooserLetterAt(x, y) {
  const c = UI.chooser;
  const col = Math.floor((x - c.x) / (c.cell + c.gap));
  const row = Math.floor((y - c.y) / (c.cell + c.gap));
  if (col < 0 || col >= c.cols || row < 0 || row > 1) return null;
  const idx = row * c.cols + col;
  if (idx >= 26) return null;
  return String.fromCharCode(65 + idx);
}

// One hit test for the whole 1280x720 surface. Returns an action object.
export function hitTest(run, x, y) {
  // Wild chooser sits above everything while open.
  if (run.wildChooser) {
    const letter = chooserLetterAt(x, y);
    if (letter) return { kind: 'chooser', letter };
    return { kind: 'chooserCancel' };
  }
  if (run.screen === 'over') {
    if (inBox(x, y, UI.endButtons.restart)) return { kind: 'button', action: 'restart' };
    if (inBox(x, y, UI.endButtons.title)) return { kind: 'button', action: 'title' };
    return { kind: 'none' };
  }
  if (run.screen === 'paused') {
    if (inBox(x, y, UI.pauseButtons.resume)) return { kind: 'button', action: 'resume' };
    if (inBox(x, y, UI.pauseButtons.restart)) return { kind: 'button', action: 'restart' };
    if (inBox(x, y, UI.pauseButtons.title)) return { kind: 'button', action: 'title' };
    return { kind: 'none' };
  }
  // Toolbar buttons (all screens except overlays).
  const tb = UI.toolbarButtons;
  if (inBox(x, y, tb.action)) return { kind: 'button', action: run.screen === 'title' ? 'start' : 'submit' };
  if (inBox(x, y, tb.clear)) return { kind: 'button', action: 'clear' };
  if (inBox(x, y, tb.pause)) return { kind: 'button', action: run.screen === 'play' ? 'pause' : 'resume' };
  if (inBox(x, y, tb.sound)) return { kind: 'button', action: 'mute' };
  // Mode rows on the title screen.
  if (run.screen === 'title') {
    for (const id of ['blitz', 'zen', 'daily']) {
      if (inBox(x, y, UI.modeRows[id])) return { kind: 'mode', mode: id };
    }
  }
  // Board tiles while playing.
  if (run.screen === 'play') {
    const tile = tileAt(run, x, y);
    if (tile) return { kind: 'tile', tile };
  }
  return { kind: 'none' };
}

export function handlePointer(run, controller, clientX, clientY, canvas) {
  const rect = canvas.getBoundingClientRect();
  const x = ((clientX - rect.left) / rect.width) * CONFIG.width;
  const y = ((clientY - rect.top) / rect.height) * CONFIG.height;
  const hit = hitTest(run, x, y);
  switch (hit.kind) {
    case 'tile': controller.clickTile(hit.tile); break;
    case 'mode': controller.selectMode(hit.mode); break;
    case 'chooser': controller.assignWild(hit.letter); break;
    case 'chooserCancel': controller.cancelChooser(); break;
    case 'button': controller.pressButton(hit.action); break;
    default: break;
  }
  return hit;
}

export function handleKey(run, controller, event) {
  const key = event.key;
  if (key === 'Escape') {
    if (run.wildChooser) controller.cancelChooser();
    else if (run.screen === 'play') controller.pressButton('pause');
    else if (run.screen === 'paused') controller.pressButton('resume');
    event.preventDefault();
    return true;
  }
  if (run.wildChooser) {
    if (/^[a-zA-Z]$/.test(key)) {
      controller.assignWild(key.toUpperCase());
      event.preventDefault();
      return true;
    }
    return false;
  }
  if (/^[a-zA-Z]$/.test(key) && key.length === 1) {
    if (run.screen === 'play') {
      controller.typeLetter(key.toUpperCase());
      event.preventDefault();
      return true;
    }
    // Off the play screen, a letter is not typed — fall through to the
    // switch below, so P/R/M work as shortcuts there. (Returning false
    // here would make those cases unreachable on every screen.)
  }
  // Single-letter shortcuts (P/R/M) only fire when the letter branch above
  // did NOT consume the key — i.e. off the play screen. During play, typing
  // takes priority: 'p', 'r', and 'm' are letters (for words like MAP, RIVER,
  // MINT), so P pause, R restart, and M mute are unreachable while playing
  // and must not be advertised there. Mute during play is the SOUND button
  // (click); M mutes from the title/pause screens, P resumes from pause,
  // R restarts from the end screen. (The old 'X clears' bug was the same
  // class: a letter branch shadowing a shortcut. See the input-key tests.)
  switch (key) {
    case 'Enter':
      if (run.screen === 'title') controller.pressButton('start');
      else if (run.screen === 'play') controller.pressButton('submit');
      else if (run.screen === 'over') controller.pressButton('restart');
      else if (run.screen === 'paused') controller.pressButton('resume');
      event.preventDefault();
      return true;
    case 'Backspace':
      if (run.screen === 'play') controller.pressButton('undo');
      event.preventDefault();
      return true;
    case 'Delete':
      if (run.screen === 'play') controller.pressButton('clear');
      return true;
    case ' ':
      if (run.screen === 'title') controller.pressButton('start');
      else if (run.screen === 'paused') controller.pressButton('resume');
      event.preventDefault();
      return true;
    case 'p':
    case 'P':
      if (run.screen === 'play') controller.pressButton('pause');
      else if (run.screen === 'paused') controller.pressButton('resume');
      return true;
    case 'm':
    case 'M':
      controller.pressButton('mute');
      return true;
    case 'r':
    case 'R':
      if (run.screen === 'play' || run.screen === 'paused' || run.screen === 'over') {
        controller.pressButton('restart');
      }
      return true;
    case '1': case '2': case '3':
      if (run.screen === 'title') {
        controller.selectMode(['blitz', 'zen', 'daily'][Number(key) - 1]);
      }
      return true;
    default:
      return false;
  }
}

export function attachInput(canvas, getRun, controller) {
  const onPointer = (event) => {
    event.preventDefault();
    handlePointer(getRun(), controller, event.clientX, event.clientY, canvas);
  };
  const onKey = (event) => {
    if (handleKey(getRun(), controller, event)) event.preventDefault();
  };
  canvas.addEventListener('pointerdown', onPointer);
  window.addEventListener('keydown', onKey);
  return function detachInput() {
    canvas.removeEventListener('pointerdown', onPointer);
    window.removeEventListener('keydown', onKey);
  };
}

export function detachInput() {
  // Detach is returned by attachInput; this export keeps the module surface
  // symmetric for tests that import it directly.
}
