// CHAINFALL — render.js
// One job: draw everything. A single 1280x720 canvas, fixed geometry from
// config.js UI boxes: top bar, left panel (target / best / modes / objectives
// / log), playfield (toolbar / board / break line), right panel (history /
// legend / how-to), bottom bar. Title, pause and end are overlays on the same
// HUD so every screenshot stays dense. No DOM layout for visible controls.

import { CONFIG, MODES, MODE_ORDER, TWIST_TYPES, UI } from './config.js';
import { fmtClock } from './state.js';
import { findCompletions, countFormableFrom, isWord } from './words.js';
import { scoreWord, scoreCompletion } from './chain.js';

const P = UI.palette;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, box, title) {
  ctx.fillStyle = P.panel;
  rr(ctx, box.x, box.y, box.w, box.h, 10);
  ctx.fill();
  ctx.strokeStyle = P.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
  if (title) {
    ctx.fillStyle = P.dim;
    ctx.font = '700 12px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(title, box.x + 12, box.y + 18);
  }
}

function fitFont(ctx, text, maxWidth, startPx, weight) {
  let px = startPx;
  ctx.font = `${weight || 700} ${px}px Arial, sans-serif`;
  while (px > 8 && ctx.measureText(text).width > maxWidth) {
    px -= 1;
    ctx.font = `${weight || 700} ${px}px Arial, sans-serif`;
  }
  return px;
}

function text(ctx, str, x, y, px, color, weight, align) {
  ctx.fillStyle = color || P.ink;
  ctx.font = `${weight || 700} ${px}px Arial, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function wrapLines(ctx, str, maxWidth, px) {
  ctx.font = `400 ${px}px Arial, sans-serif`;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// ---------- top bar ----------

function drawTopBar(ctx, run) {
  const b = UI.topBar;
  panel(ctx, b);
  text(ctx, 'CHAINFALL', 28, 38, 28, P.ink, 800);
  text(ctx, CONFIG.subtitle, 28, 58, 12, P.dim, 400);
  const metrics = [
    ['SCORE', String(run.score), P.ink],
    ['CHAIN', run.chain.link > 0 ? `${run.chain.link} LINKS` : '0 LINKS', P.teal],
    ['MULT', `x${Math.min(Math.max(run.chain.link, 1), 8)}`, P.amber],
    ['TIME', run.timeLeft === null ? '∞' : fmtClock(run.timeLeft), run.timeLeft !== null && run.timeLeft <= 10 ? P.red : P.ink],
    ['LIVES', `${'♥'.repeat(Math.max(0, run.lives))}${'♡'.repeat(Math.max(0, 3 - run.lives))}`, P.red],
    // Level shows words to the next level, not pixels per second: a player
    // can use "4 to LVL 3" (the fall speed in px/s is a developer metric).
    ['LEVEL', `${run.level} · ${Math.max(0, MODES[run.mode].wordsPerLevel * run.level - run.acceptedCount)} TO LVL ${run.level + 1}`, P.ink],
  ];
  const zoneW = (1248 - 338) / metrics.length;
  metrics.forEach(([label, value, color], i) => {
    const x = 366 + i * zoneW;
    text(ctx, label, x, 30, 11, P.dim, 700);
    fitFont(ctx, value, zoneW - 8, 24, 800);
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.fillText(value, x, 56);
  });
}

// ---------- left panel ----------

function drawLeftPanel(ctx, run) {
  panel(ctx, UI.leftPanel);
  // Next-letter target. When an anchor tile is on the board it is the first
  // letter of the next word, so the panel says so.
  const boardTiles = run.screen === 'title' ? (run.previewTiles || run.tiles.tiles) : run.tiles.tiles;
  const hasAnchor = boardTiles.some((t) => t.anchor);
  const t = UI.targetBox;
  text(ctx, hasAnchor ? 'NEXT LETTER · ANCHOR' : 'NEXT LETTER', t.x + 12, t.y + 20, 12, P.dim, 700);
  const target = run.chain.target || 'ANY';
  const px = target === 'ANY' ? 40 : 72;
  fitFont(ctx, target, t.w - 24, px, 800);
  ctx.fillStyle = P.teal;
  ctx.textAlign = 'center';
  ctx.fillText(target, t.x + t.w / 2, t.y + (target === 'ANY' ? 66 : 84));
  ctx.textAlign = 'left';
  // Best word.
  const bw = UI.bestBox;
  text(ctx, 'BEST WORD', bw.x + 12, bw.y + 18, 11, P.dim, 700);
  const best = run.stats.bestWord;
  text(ctx, best ? `${best.word}  +${best.points}` : '—', bw.x + 12, bw.y + 44, 18, P.ink, 800);
  // Mode selector rows (labels are on the rows themselves).
  const m = UI.modeBox;
  for (const id of MODE_ORDER) {
    const row = UI.modeRows[id];
    const active = run.mode === id;
    ctx.fillStyle = active ? P.teal : '#2a2e38';
    rr(ctx, row.x, row.y, row.w, row.h, 6);
    ctx.fill();
    const tag = id === 'blitz' ? '90s' : id === 'zen' ? 'ENDLESS' : 'SEEDED';
    text(ctx, MODES[id].label, row.x + 10, row.y + 19, 14, active ? '#0b0e12' : P.ink, 800);
    text(ctx, tag, row.x + row.w - 10, row.y + 19, 11, active ? '#0b0e12' : P.dim, 700, 'right');
  }
  // Objectives + stack budget.
  const o = UI.objectivesBox;
  text(ctx, 'OBJECTIVES', o.x + 12, o.y + 18, 11, P.dim, 700);
  const obj = [
    ['SCORE 5,000', run.objectives.score5000],
    ['CHAIN 10 LINKS', run.objectives.chain10],
    ['USE A TWIST', run.objectives.twistUsed],
  ];
  obj.forEach(([label, done], i) => {
    const y = o.y + 38 + i * 18;
    text(ctx, done ? '☑' : '☐', o.x + 12, y, 14, done ? P.green : P.dim, 700);
    text(ctx, label, o.x + 34, y, 13, done ? P.green : P.ink, 700);
  });
  const occ = run.tiles.tiles.length;
  const barY = o.y + 92;
  text(ctx, `STACK BUDGET ${occ} / 48`, o.x + 12, barY - 4, 11, P.dim, 700);
  ctx.fillStyle = '#2a2e38';
  rr(ctx, o.x + 12, barY, o.w - 24, 8, 4);
  ctx.fill();
  ctx.fillStyle = occ >= 40 ? P.red : occ >= 28 ? P.amber : P.teal;
  rr(ctx, o.x + 12, barY, Math.max(4, ((o.w - 24) * occ) / 48), 8, 4);
  ctx.fill();
  // Event log, kept quiet on purpose: the board, the current word, the
  // target and the live danger carry the screen; the log is a record.
  const l = UI.logBox;
  text(ctx, 'EVENT LOG', l.x + 12, l.y + 18, 11, P.dim, 700);
  run.log.slice(0, 6).forEach((entry, i) => {
    const y = l.y + 40 + i * 20;
    ctx.fillStyle = P.faint;
    ctx.font = '400 11px Arial, sans-serif';
    ctx.textAlign = 'left';
    const line = `${entry.t}  ${entry.text}`;
    const shown = line.length > 30 ? line.slice(0, 29) + '…' : line;
    ctx.fillText(shown, l.x + 12, y);
  });
}

// ---------- board + tiles ----------

function tileColors(tile) {
  if (tile.kind === 'wild') return { bg: TWIST_TYPES.wild.color, ink: '#062a33', edge: '#0e7490' };
  if (tile.kind === 'double') return { bg: TWIST_TYPES.double.color, ink: '#3a2503', edge: '#92400e' };
  if (tile.kind === 'bomb') return { bg: TWIST_TYPES.bomb.color, ink: '#ffffff', edge: '#7f1d1d' };
  if (tile.kind === 'frozen') return { bg: TWIST_TYPES.frozen.color, ink: '#082f49', edge: '#075985' };
  return { bg: P.tile, ink: P.tileInk, edge: '#b9b4a4' };
}

function drawTile(ctx, tile, selected, lockSeconds) {
  const c = tileColors(tile);
  const lift = selected ? -4 : 0;
  const x = tile.x;
  const y = tile.y + lift;
  if (selected) {
    ctx.shadowColor = P.teal;
    ctx.shadowBlur = 14;
  }
  ctx.fillStyle = c.bg;
  rr(ctx, x, y, CONFIG.tile, CONFIG.tile, 10);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = selected ? 3 : 2;
  ctx.strokeStyle = selected ? P.selected : c.edge;
  ctx.stroke();
  if (tile.anchor) {
    // The anchor: a gold ring plus a corner flag, so the kept tile reads as
    // the next word's first letter at a glance.
    ctx.lineWidth = 3;
    ctx.strokeStyle = P.amber;
    rr(ctx, x + 2, y + 2, CONFIG.tile - 4, CONFIG.tile - 4, 8);
    ctx.stroke();
    ctx.fillStyle = P.amber;
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 4);
    ctx.lineTo(x + 18, y + 4);
    ctx.lineTo(x + 4, y + 18);
    ctx.closePath();
    ctx.fill();
  }
  // Letter, slightly larger than the tile frame suggests: the letters are
  // the game.
  const letter = tile.kind === 'wild' ? (tile.assigned || '?') : tile.letter;
  fitFont(ctx, letter, 46, 36, 800);
  ctx.fillStyle = c.ink;
  ctx.textAlign = 'center';
  ctx.fillText(letter, x + CONFIG.tile / 2, y + 45);
  ctx.textAlign = 'left';
  // Twist badge.
  if (tile.kind === 'double' || tile.kind === 'bomb' || tile.kind === 'frozen') {
    const icon = TWIST_TYPES[tile.kind].icon;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    rr(ctx, x + 40, y + 4, 24, 16, 4);
    ctx.fill();
    text(ctx, icon, x + 52, y + 17, 10, '#ffffff', 800, 'center');
  }
  if (tile.kind === 'wild' && tile.assigned) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    rr(ctx, x + 40, y + 4, 24, 16, 4);
    ctx.fill();
    text(ctx, '?', x + 52, y + 17, 11, '#ffffff', 800, 'center');
  }
  if (tile.kind === 'bomb' && tile.fuse !== null) {
    // Fuse ring + seconds.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x + CONFIG.tile / 2, y + CONFIG.tile / 2, 30, -Math.PI / 2, -Math.PI / 2 + (tile.fuse / CONFIG.bombFuse) * Math.PI * 2);
    ctx.stroke();
    text(ctx, tile.fuse.toFixed(1), x + CONFIG.tile / 2, y + CONFIG.tile - 6, 11, '#ffffff', 800, 'center');
  }
  if (tile.kind === 'frozen' && lockSeconds > 0) {
    // Column-lock countdown, drawn on the frozen tile itself so it can never
    // be clipped by the board edge.
    text(ctx, `${lockSeconds.toFixed(1)}s`, x + CONFIG.tile / 2, y + CONFIG.tile - 6, 11, '#082f49', 800, 'center');
  }
  if (tile.rescue && tile.state === 'landed') {
    text(ctx, 'RESCUE', x + CONFIG.tile / 2, y - 6, 9, P.cyan, 800, 'center');
  }
}

function drawBoard(ctx, run) {
  const fx = UI.fieldPanel;
  // Board slot grid, edged in the HUD accent so the playfield — not the
  // panels around it — reads as the centre of the screen.
  ctx.fillStyle = '#14161b';
  rr(ctx, CONFIG.boardX - 8, CONFIG.boardY - 8, CONFIG.boardW + 16, CONFIG.boardH + 16, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(45,212,191,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const shakeX = run.shake > 0 ? Math.sin(performance.now() / 18) * 4 * (run.shake / 0.18) : 0;
  // Tiles spawn above the board and fall in: clip them to the board box so
  // they never paint over the toolbar.
  ctx.save();
  ctx.beginPath();
  ctx.rect(CONFIG.boardX - 8, CONFIG.boardY - 8, CONFIG.boardW + 16, CONFIG.boardH + 16);
  ctx.clip();
  ctx.translate(shakeX, 0);
  for (let col = 0; col < CONFIG.cols; col++) {
    for (let row = 0; row < CONFIG.rows; row++) {
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      rr(ctx, CONFIG.boardX + col * CONFIG.pitch, CONFIG.boardY + row * CONFIG.pitch, CONFIG.tile, CONFIG.tile, 10);
      ctx.fill();
    }
    if (run.tiles.locks[col] > 0) {
      ctx.fillStyle = 'rgba(125,211,252,0.18)';
      rr(ctx, CONFIG.boardX + col * CONFIG.pitch - 4, CONFIG.boardY - 4, CONFIG.tile + 8, CONFIG.boardH + 8, 10);
      ctx.fill();
    }
  }
  const selectedIds = new Set(run.selection.map((t) => t.id));
  for (const tile of run.tiles.tiles) drawTile(ctx, tile, selectedIds.has(tile.id), run.tiles.locks[tile.col]);
  // Floating score popups.
  for (const f of run.floats) {
    ctx.globalAlpha = Math.min(1, f.t / 0.3);
    text(ctx, f.text, f.x, f.y - (0.7 - f.t) * 40, 22, f.color, 800, 'center');
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawToolbar(ctx, run) {
  const tb = UI.toolbarButtons;
  const actionLabel = run.screen === 'title'
    ? `START ${MODES[run.mode].label}`
    : run.screen === 'play' ? 'SUBMIT ⏎' : 'SUBMIT ⏎';
  ctx.fillStyle = run.screen === 'title' ? P.teal : P.amber;
  rr(ctx, tb.action.x, tb.action.y, tb.action.w, tb.action.h, 8);
  ctx.fill();
  text(ctx, actionLabel, tb.action.x + tb.action.w / 2, tb.action.y + 22, 15, '#0b0e12', 800, 'center');
  for (const [key, label] of [['clear', 'CLEAR ✕'], ['pause', run.screen === 'paused' ? 'RESUME ▶' : 'PAUSE ❚❚'], ['sound', run.muted ? 'SOUND ✕' : 'SOUND ♪']]) {
    const b = tb[key];
    ctx.fillStyle = '#2a2e38';
    rr(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.strokeStyle = P.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
    fitFont(ctx, label, b.w - 10, 12, 700);
    ctx.fillStyle = P.ink;
    ctx.textAlign = 'center';
    ctx.fillText(label, b.x + b.w / 2, b.y + 21);
    ctx.textAlign = 'left';
  }
  // Selected-word preview, large: it is the current decision, next to the
  // board. A lone anchor shows an ellipsis — keep typing, it is only the
  // first letter. Once the selection is a word (3+ letters), a check or a
  // cross says whether it is in the 2,661-word dictionary — the membership
  // is visible while composing, so a dictionary miss is never a surprise
  // at submit time. A repeat word keeps its green check (it IS in the
  // dictionary) but gains an amber REPEAT tag, so green never misleadingly
  // suggests the word can be submitted again.
  let word = run.selection.map((t) => (t.kind === 'wild' ? (t.assigned || '?') : t.letter)).join('');
  let preview = word || (run.screen === 'title' ? 'PICK A MODE — THEN START' : 'TYPE OR CLICK TILES');
  if (word && run.selection.length === 1 && run.selection[0].anchor) preview = `${word}…`;
  fitFont(ctx, preview, tb.preview.w, 22, 800);
  ctx.fillStyle = word ? P.teal : P.dim;
  ctx.textAlign = 'left';
  ctx.fillText(preview, tb.preview.x + 4, tb.preview.y + 24);
  if (word.length >= 3 && !word.includes('?')) {
    const inList = isWord(word);
    ctx.font = '800 22px Arial, sans-serif';
    const w = ctx.measureText(preview).width;
    ctx.fillStyle = inList ? '#4ade80' : '#f87171';
    ctx.fillText(inList ? ' ✓' : ' ✗', tb.preview.x + 4 + w, tb.preview.y + 24);
    const markW = ctx.measureText(' ✓').width; // still at the 22px mark font
    const isRepeat = inList && run.playedWords && run.playedWords.has(word.toLowerCase());
    // A repeat is a different failure from a dictionary miss: the word is
    // valid, it was already played this run, and submitting it breaks the
    // chain. Show the tag only when it fits the preview box.
    if (isRepeat) {
      ctx.font = '800 12px Arial, sans-serif';
      const tagW = ctx.measureText(' REPEAT').width;
      if (tb.preview.x + 4 + w + markW + tagW <= tb.preview.x + tb.preview.w) {
        ctx.fillStyle = '#fbbf24';
        ctx.fillText(' REPEAT', tb.preview.x + 4 + w + markW, tb.preview.y + 24);
      }
    } else if (inList && run.screen === 'play') {
      // The current word's own payoff, next to its dictionary check: the
      // ENDINGS line lists what longer words pay, but the word already
      // built is itself a submission option, so its payoff is always
      // visible instead of disappearing behind the completion menu. It is
      // shown only when the word can actually be submitted now — a live
      // bomb that is not in the selection blocks it, and the tag says so
      // instead of a payoff. Either suffix is drawn only when it fits the
      // preview box.
      const bomb = run.tiles.activeBomb;
      const bombInSelection = !bomb || run.selection.some((t) => t.id === bomb.id);
      const suffix = bombInSelection
        ? ` +${scoreWord(word, run.selection, run.chain.link + 1, run.timeLeft, run.mode !== 'zen').points}`
        : ' !BOMB';
      const suffixW = ctx.measureText(suffix).width;
      if (tb.preview.x + 4 + w + markW + suffixW <= tb.preview.x + tb.preview.w) {
        ctx.fillStyle = bombInSelection ? P.teal : P.red;
        ctx.fillText(suffix, tb.preview.x + 4 + w + markW, tb.preview.y + 24);
      }
    }
  }
}

function drawBreakLine(ctx, run) {
  const b = UI.breakBox;
  if (run.breakFlash > 0) {
    ctx.fillStyle = 'rgba(239,68,68,0.16)';
    rr(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
  }
  // While a word is being built, this line shows the endings the board
  // actually offers — each with the next target it sets up — so the ending
  // choice and its consequence are visible in one glance. A live bomb
  // narrows the list to endings that use the bomb tile. When nothing can
  // complete the word, it says so instead of letting the player guess.
  // The second line is contextual, never stale: while a word is being
  // built it tells the player what the ending choice does; only when no
  // word is in progress does it show the break/fix guidance.
  let line1 = run.chain.breakText;
  let color1 = run.chain.breakCause ? P.red : P.dim;
  let line2 = run.chain.fixText;
  let building = false;
  if (run.screen === 'play' && run.selection.length >= 2) {
    building = true;
    const prefix = run.selection.map((t) => (t.kind === 'wild' ? (t.assigned || '?') : t.letter)).join('');
    if (!prefix.includes('?')) {
      const selectedIds = new Set(run.selection.map((t) => t.id));
      const available = run.tiles.tiles
        .filter((t) => !selectedIds.has(t.id))
        .map((t) => (t.kind === 'wild' ? '*' : t.letter));
      // The exclusion happens inside findCompletions, before the result
      // limit, so the list is always the best five UNPLAYED endings — a
      // played word is replaced by the next best ending, never just dropped.
      let completions = findCompletions(prefix, available, 5, run.playedWords);
      const bomb = run.tiles.activeBomb;
      if (bomb && !selectedIds.has(bomb.id)) {
        completions = completions.filter(([word]) => word.slice(prefix.length).includes(bomb.letter));
      }
      if (completions.length) {
        // Each ending carries two numbers: the points it pays RIGHT NOW
        // (awarded at the next link with the current clock) and the
        // continuation count — how many legal words could start the next
        // turn from the anchor it leaves behind. The board after the word
        // is the unselected tiles minus the consumed suffix letters, plus
        // the anchor (the last letter, whether it was a real tile or a wild
        // assigned that letter).
        const unselected = run.tiles.tiles.filter((t) => !selectedIds.has(t.id));
        const withCounts = completions.map(([word, last]) => {
          const suffix = word.slice(prefix.length);
          const pool = [...available];
          for (const ch of suffix) {
            const idx = pool.indexOf(ch);
            if (idx >= 0) pool.splice(idx, 1);
            else {
              const wild = pool.indexOf('*');
              if (wild >= 0) pool.splice(wild, 1);
            }
          }
          const remaining = [...pool, last];
          const exclude = new Set(run.playedWords);
          exclude.add(word.toLowerCase());
          const n = countFormableFrom(last, remaining, exclude);
          const pts = scoreCompletion(word, prefix, run.selection, unselected, run.chain.link, run.timeLeft, run.mode !== 'zen');
          return [word, last, n, pts];
        });
        line1 = `ENDINGS: ${withCounts.map(([w, last, n, pts]) => (pts === null ? `${w}→${last} (${n})` : `${w} +${pts}→${last} (${n})`)).join(' · ')}`;
        color1 = P.teal;
        // The two numbers are the hook's strategic layer, so the tip
        // defines them exactly: +points is what the ending pays now, (n)
        // is board-dependent — the unplayed words that stay possible on
        // the board left after this move (tiles consumed, the anchor kept,
        // played words excluded), not dictionary totals for the target
        // letter.
        line2 = 'TIP: +points now · (n) = unplayed words possible on the board left after this move.';
      } else if (isWord(prefix) && (!bomb || selectedIds.has(bomb.id))) {
        // The selection is itself a complete word with no longer ending on
        // the board: show its payoff, not a "no ending" dead end. (When a
        // bomb is armed and NOT in the selection, this does not trigger —
        // submitting would skip the bomb, so the fallback below steers the
        // player to clear and try again instead.)
        const pts = scoreWord(prefix, run.selection, run.chain.link + 1, run.timeLeft, run.mode !== 'zen').points;
        line1 = `READY: ${prefix} +${pts} — ENTER TO SUBMIT`;
        color1 = P.teal;
        line2 = bomb
          ? `TIP: The lit ${bomb.letter} bomb is the last letter — ENTER before its ${bomb.fuse.toFixed(1)}s fuse runs out.`
          : 'TIP: ENTER submits — this word has no longer ending on the board.';
      } else {
        line1 = 'NO ENDING ON THE BOARD — CLEAR AND TRY AGAIN';
        color1 = P.amber;
        line2 = 'TIP: CLEAR and build a different word.';
      }
    }
  }
  fitFont(ctx, line1, b.w - 16, 14, 700);
  ctx.fillStyle = color1;
  ctx.textAlign = 'left';
  ctx.fillText(line1, b.x + 8, b.y + 20);
  fitFont(ctx, line2, b.w - 16, 14, 700);
  ctx.fillStyle = building ? P.teal : P.ink;
  ctx.fillText(line2, b.x + 8, b.y + 42);
}

// ---------- right panel ----------

function drawRightPanel(ctx, run) {
  panel(ctx, UI.rightPanel);
  // History.
  const h = UI.historyBox;
  text(ctx, run.screen === 'title' ? 'CHAIN DEMO · PREVIEW' : 'LAST 5 WORDS', h.x + 12, h.y + 18, 11, P.dim, 700);
  const rows = run.screen === 'title'
    ? (run.demoHistory || [])
    : run.history;
  rows.slice(0, 5).forEach((entry, i) => {
    const y = h.y + 44 + i * 28;
    text(ctx, entry.word, h.x + 12, y, 17, P.ink, 800);
    const right = `+${entry.points}  x${entry.mult}`;
    text(ctx, right, h.x + h.w - 12, y, 15, P.teal, 800, 'right');
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.beginPath();
    ctx.moveTo(h.x + 12, y + 8);
    ctx.lineTo(h.x + h.w - 12, y + 8);
    ctx.stroke();
  });
  // Twist legend.
  const lg = UI.legendBox;
  text(ctx, 'TWIST TILES', lg.x + 12, lg.y + 18, 11, P.dim, 700);
  Object.values(TWIST_TYPES).forEach((tw, i) => {
    const y = lg.y + 40 + i * 24;
    ctx.fillStyle = tw.color;
    rr(ctx, lg.x + 12, y - 13, 22, 18, 4);
    ctx.fill();
    text(ctx, tw.icon, lg.x + 23, y, 11, '#0b0e12', 800, 'center');
    text(ctx, tw.label, lg.x + 42, y, 13, P.ink, 800);
    const blurb = tw.blurb.replace(/^(\?|GOLD|!|ICE) /, '');
    const bpx = fitFont(ctx, blurb, lg.w - 116, 12, 400);
    text(ctx, blurb, lg.x + 104, y, bpx, P.dim, 400);
  });
  // How-to-play, kept quiet: the rules are on screen, but the board and the
  // current word carry the screen.
  const hw = UI.howtoBox;
  text(ctx, 'HOW TO PLAY', hw.x + 12, hw.y + 18, 11, P.dim, 700);
  let y = hw.y + 40;
  for (const line of UI.howtoLines) {
    const wrapped = wrapLines(ctx, line, hw.w - 24, 12);
    for (const wline of wrapped) {
      text(ctx, wline, hw.x + 12, y, 12, P.faint, 400);
      y += 17;
    }
    y += 3;
  }
}

function drawBottomBar(ctx, run) {
  const b = UI.bottomBar;
  panel(ctx, b);
  const hints = 'CLICK / TYPE  ·  ENTER SUBMIT  ·  BACKSPACE UNDO  ·  DEL CLEAR  ·  ESC PAUSE';
  const date = run.mode === 'daily' ? `   ·   DAILY ${run.dateKey} UTC` : '';
  fitFont(ctx, hints + date, b.w - 32, 14, 400);
  ctx.fillStyle = P.dim;
  ctx.textAlign = 'center';
  ctx.fillText(hints + date, b.x + b.w / 2, b.y + 26);
  ctx.textAlign = 'left';
}

// ---------- overlays ----------

function drawWildChooser(ctx, run) {
  const c = UI.chooser;
  const rows = 2;
  const w = c.cols * c.cell + (c.cols - 1) * c.gap;
  const h = rows * c.cell + (rows - 1) * c.gap;
  ctx.fillStyle = 'rgba(10,11,14,0.88)';
  rr(ctx, c.x - 12, c.y - 40, w + 24, h + 56, 12);
  ctx.fill();
  ctx.strokeStyle = P.cyan;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'WILD TILE — PICK A LETTER', c.x, c.y - 16, 14, P.cyan, 800);
  for (let i = 0; i < 26; i++) {
    const col = i % c.cols;
    const row = Math.floor(i / c.cols);
    const x = c.x + col * (c.cell + c.gap);
    const y = c.y + row * (c.cell + c.gap);
    ctx.fillStyle = '#2a2e38';
    rr(ctx, x, y, c.cell, c.cell, 8);
    ctx.fill();
    ctx.strokeStyle = P.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
    text(ctx, String.fromCharCode(65 + i), x + c.cell / 2, y + 31, 20, P.ink, 800, 'center');
  }
}

function drawPauseOverlay(ctx, run) {
  const p = UI.pausePanel;
  ctx.fillStyle = 'rgba(10,11,14,0.82)';
  rr(ctx, UI.fieldPanel.x, UI.fieldPanel.y, UI.fieldPanel.w, UI.fieldPanel.h, 10);
  ctx.fill();
  ctx.fillStyle = P.panel;
  rr(ctx, p.x, p.y, p.w, p.h, 12);
  ctx.fill();
  ctx.strokeStyle = P.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
  text(ctx, 'PAUSED', p.x + p.w / 2, p.y + 52, 30, P.ink, 800, 'center');
  text(ctx, 'Timer, tiles, bomb fuse — all frozen.', p.x + p.w / 2, p.y + 78, 13, P.dim, 400, 'center');
  const buttons = [
    ['resume', 'RESUME'],
    ['restart', `RESTART ${MODES[run.mode].label}`],
    ['title', 'TITLE'],
  ];
  for (const [key, label] of buttons) {
    const b = UI.pauseButtons[key];
    ctx.fillStyle = key === 'resume' ? P.teal : '#2a2e38';
    rr(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    text(ctx, label, b.x + b.w / 2, b.y + 29, 16, key === 'resume' ? '#0b0e12' : P.ink, 800, 'center');
  }
}

function drawEndOverlay(ctx, run) {
  const p = UI.endPanel;
  ctx.fillStyle = 'rgba(10,11,14,0.78)';
  rr(ctx, UI.fieldPanel.x, UI.fieldPanel.y, UI.fieldPanel.w, UI.fieldPanel.h, 10);
  ctx.fill();
  ctx.fillStyle = P.panel;
  rr(ctx, p.x, p.y, p.w, p.h, 12);
  ctx.fill();
  ctx.strokeStyle = P.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
  const cx = p.x + p.w / 2;
  text(ctx, run.endHeading || 'GAME OVER', cx, p.y + 48, 32, P.ink, 800, 'center');
  text(ctx, `${MODES[run.mode].label}  ·  ${run.mode === 'daily' ? run.dateKey + ' UTC' : 'BEST ' + run.best}`, cx, p.y + 74, 13, P.dim, 700, 'center');
  const best = run.stats.bestWord;
  const acc = run.stats.attempts === 0 ? 0 : Math.round((run.stats.accepted / run.stats.attempts) * 1000) / 10;
  const stats = [
    ['FINAL SCORE', String(run.score)],
    ['BEST WORD', best ? `${best.word} +${best.points}` : '—'],
    ['LONGEST CHAIN', `${run.chain.longestChain} links`],
    ['BEST CHAIN', `${run.chain.bestChainPoints} points`],
    ['WORDS PLAYED', `${run.stats.attempts} attempts · ${run.stats.accepted} accepted · ${run.stats.rejected} rejected`],
    ['ACCURACY', `${acc}%`],
  ];
  if (run.mode === 'zen') stats.push(['TIME SURVIVED', fmtClock(run.elapsed)]);
  if (run.mode === 'daily') stats.push(['DAILY BEST', String(run.best)]);
  let y = p.y + 112;
  for (const [label, value] of stats) {
    text(ctx, label, p.x + 32, y, 13, P.dim, 700);
    text(ctx, value, p.x + p.w - 32, y, 15, P.ink, 800, 'right');
    y += 26;
  }
  // WHY + NEXT TIME.
  y += 8;
  fitFont(ctx, run.chain.breakText, p.w - 64, 14, 700);
  ctx.fillStyle = P.red;
  ctx.textAlign = 'left';
  ctx.fillText(run.chain.breakText, p.x + 32, y);
  y += 24;
  const tip = run.chain.fixText.startsWith('NEXT TIME') || run.chain.fixText.startsWith('FIX')
    ? run.chain.fixText.replace(/^FIX: /, 'NEXT TIME: ')
    : run.chain.fixText;
  const tipLines = wrapLines(ctx, tip, p.w - 64, 14);
  ctx.fillStyle = P.ink;
  for (const line of tipLines) {
    ctx.fillText(line, p.x + 32, y);
    y += 20;
  }
  for (const [key, label] of [['restart', `RESTART ${MODES[run.mode].label}`], ['title', 'TITLE']]) {
    const b = UI.endButtons[key];
    ctx.fillStyle = key === 'restart' ? P.teal : '#2a2e38';
    rr(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    text(ctx, label, b.x + b.w / 2, b.y + 29, 16, key === 'restart' ? '#0b0e12' : P.ink, 800, 'center');
  }
}

// ---------- title preview board ----------

// Decorative preview tiles for the title screen (not a live game): a
// 16-tile mid-fall board. Bottom row: the demo chain's MAP, a wild T, the
// anchor E (a double — it was TIDE's last tile, so it stays as the next
// word's first letter), a frozen R, N and O. Second row: a plausible stack.
export function titlePreviewTiles() {
  const mk = (col, row, letter, kind, anchor) => ({
    id: 9000 + col * 10 + row, letter, kind, col, row,
    x: CONFIG.boardX + col * CONFIG.pitch, y: CONFIG.boardY + row * CONFIG.pitch,
    targetY: CONFIG.boardY + row * CONFIG.pitch, state: 'landed',
    fuse: null, selected: false, assigned: kind === 'wild' ? letter : null, rescue: false,
    anchor: !!anchor,
  });
  return [
    mk(0, 5, 'M', 'normal'),
    mk(1, 5, 'A', 'normal'),
    mk(2, 5, 'P', 'normal'),
    mk(3, 5, 'T', 'wild'),
    mk(4, 5, 'E', 'normal', true),
    mk(5, 5, 'R', 'frozen'),
    mk(6, 5, 'N', 'normal'),
    mk(7, 5, 'O', 'normal'),
    mk(0, 4, 'S', 'normal'),
    mk(1, 4, 'O', 'normal'),
    mk(2, 4, 'N', 'normal'),
    mk(3, 4, 'D', 'normal'),
    mk(4, 4, 'R', 'normal'),
    mk(5, 4, 'I', 'normal'),
    mk(6, 4, 'V', 'normal'),
    mk(7, 4, 'E', 'normal'),
  ];
}

// ---------- frame ----------

export function renderFrame(ctx, run) {
  ctx.fillStyle = P.bg;
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
  // The title screen draws the preview board; make sure it exists before the
  // left panel reads it for the anchor label.
  if (run.screen === 'title' && !run.previewTiles) run.previewTiles = titlePreviewTiles();
  drawTopBar(ctx, run);
  drawLeftPanel(ctx, run);
  panel(ctx, UI.fieldPanel);
  drawToolbar(ctx, run);
  if (run.screen === 'title') {
    const saved = run.tiles.tiles;
    run.tiles.tiles = run.previewTiles || titlePreviewTiles();
    drawBoard(ctx, run);
    run.tiles.tiles = saved;
  } else {
    drawBoard(ctx, run);
  }
  // The end panel already prints the WHY line and the NEXT TIME tip; drawing
  // the break line under it would show dimmed text peeking out at the edges.
  if (run.screen !== 'over') drawBreakLine(ctx, run);
  drawRightPanel(ctx, run);
  drawBottomBar(ctx, run);
  if (run.wildChooser) drawWildChooser(ctx, run);
  if (run.screen === 'paused') drawPauseOverlay(ctx, run);
  if (run.screen === 'over') drawEndOverlay(ctx, run);
}

export function renderTitle(ctx, run) { renderFrame(ctx, run); }
export function renderPlay(ctx, run) { renderFrame(ctx, run); }
export function renderPause(ctx, run) { renderFrame(ctx, run); }
export function renderEnd(ctx, run) { renderFrame(ctx, run); }
