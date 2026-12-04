// CHAINFALL — tiles.js
// One job: the falling-tile board. Spawning (letter roll + 25% word-forming
// bias + twist roll), falling and landing, stacking/compaction, frozen column
// locks, the live bomb fuse, occupancy, the anchor tile, and the dead-end
// rescue. Scoring and the chain rule live in chain.js; this file only moves
// tiles.

import { CONFIG, LETTER_WEIGHTS, TWIST_TYPES } from './config.js';
import { findPlayableWord, getWordsStartingWith } from './words.js';

let nextTileId = 1;

export function slotY(row) {
  return CONFIG.boardY + row * CONFIG.pitch;
}
export function slotX(col) {
  return CONFIG.boardX + col * CONFIG.pitch;
}

export function createTileSystem(rng) {
  return {
    rng,
    tiles: [],
    locks: new Array(CONFIG.cols).fill(0), // seconds left per frozen column
    activeBomb: null,
    spawnClock: 0,
    rescueClock: 0,
    rescueCheckClock: 0,
    overflowed: false,
  };
}

function lowestEmptyRow(sys, col) {
  for (let row = CONFIG.rows - 1; row >= 0; row--) {
    if (!sys.tiles.some((t) => t.col === col && t.row === row)) return row;
  }
  return -1;
}

function columnFull(sys, col) {
  return lowestEmptyRow(sys, col) === -1;
}

function openColumns(sys) {
  const out = [];
  for (let col = 0; col < CONFIG.cols; col++) {
    if (sys.locks[col] <= 0 && !columnFull(sys, col)) out.push(col);
  }
  return out;
}

// Roll one letter: 25% word-forming bias, else the frequency table.
function rollLetterWithBias(sys, target, biasWordPicker) {
  const rng = sys.rng;
  if (rng.next() < 0.25) {
    const word = biasWordPicker(target);
    // Lexicon words are lowercase; tiles are always uppercase.
    if (word) return word[rng.int(0, word.length)].toUpperCase();
  }
  return rng.weighted(LETTER_WEIGHTS);
}

function rollTwist(sys) {
  const rng = sys.rng;
  const roll = rng.next();
  if (roll < TWIST_TYPES.wild.rate) return 'wild';
  if (roll < TWIST_TYPES.wild.rate + TWIST_TYPES.double.rate) return 'double';
  if (roll < TWIST_TYPES.wild.rate + TWIST_TYPES.double.rate + TWIST_TYPES.bomb.rate) {
    return sys.activeBomb ? 'normal' : 'bomb';
  }
  if (roll < TWIST_TYPES.wild.rate + TWIST_TYPES.double.rate + TWIST_TYPES.bomb.rate + TWIST_TYPES.frozen.rate) {
    return 'frozen';
  }
  return 'normal';
}

// Spawn one tile into a random open column. Returns {tile} or {overflow:true}
// when no column can take a tile. biasWordPicker(target) supplies a lexicon
// word for the 25% word-forming bias.
export function spawnTile(sys, target, biasWordPicker) {
  const open = openColumns(sys);
  if (open.length === 0) return { overflow: true };
  const col = sys.rng.pick(open);
  const row = lowestEmptyRow(sys, col);
  const kind = rollTwist(sys);
  const letter = rollLetterWithBias(sys, target, biasWordPicker);
  const tile = {
    id: nextTileId++,
    letter,
    kind,
    col,
    row,
    x: slotX(col),
    y: CONFIG.boardY - CONFIG.pitch,
    targetY: slotY(row),
    state: 'falling',
    fuse: kind === 'bomb' ? CONFIG.bombFuse : null,
    selected: false,
    assigned: null, // wild tiles take an assigned letter when used
    rescue: false,
    anchor: false, // the kept last tile of the accepted word
  };
  sys.tiles.push(tile);
  return { tile };
}

// Move falling tiles, land them, tick bomb fuse and frozen locks.
// Returns events: {type:'landed'|'bombExpired'|'bombTick', tile}[].
export function advanceTiles(sys, dt, speed) {
  const events = [];
  for (let col = 0; col < CONFIG.cols; col++) {
    if (sys.locks[col] > 0) sys.locks[col] = Math.max(0, sys.locks[col] - dt);
  }
  for (const tile of sys.tiles) {
    // A selected falling tile stops while selected; it resumes on deselect.
    if (tile.state === 'falling' && !tile.selected) {
      const fall = tile.rescue
        ? speed * CONFIG.fallSpeedMult * CONFIG.rescueSpeed
        : speed * CONFIG.fallSpeedMult;
      tile.y += fall * dt;
      if (tile.y >= tile.targetY) {
        tile.y = tile.targetY;
        tile.state = 'landed';
        if (tile.kind === 'frozen') {
          sys.locks[tile.col] = CONFIG.frozenLock;
        }
        if (tile.kind === 'bomb' && !sys.activeBomb) {
          sys.activeBomb = tile;
        }
        events.push({ type: 'landed', tile });
      }
    }
  }
  const bomb = sys.activeBomb;
  if (bomb && bomb.state === 'landed' && bomb.fuse !== null) {
    const before = bomb.fuse;
    bomb.fuse = Math.max(0, bomb.fuse - dt);
    if (Math.ceil(bomb.fuse) !== Math.ceil(before)) {
      events.push({ type: 'bombTick', tile: bomb });
    }
    if (bomb.fuse <= 0) {
      events.push({ type: 'bombExpired', tile: bomb });
    }
  }
  return events;
}

// Remove tiles by id and compact each affected column downward. keepId, when
// given, is the anchor: it is NOT removed, it keeps its row (it is the kept
// last tile of the accepted word — it stays where the word ended), and the
// other tiles in its column compact around it.
export function removeTiles(sys, tileIds, keepId) {
  const gone = new Set(tileIds);
  if (keepId != null) gone.delete(keepId);
  const removed = sys.tiles.filter((t) => gone.has(t.id));
  sys.tiles = sys.tiles.filter((t) => !gone.has(t.id));
  if (sys.activeBomb && gone.has(sys.activeBomb.id)) sys.activeBomb = null;
  const cols = new Set(removed.map((t) => t.col));
  const kept = keepId != null ? sys.tiles.find((t) => t.id === keepId) : null;
  if (kept) {
    kept.anchor = true;
    cols.add(kept.col);
  }
  for (const col of cols) compactColumn(sys, col);
  return removed;
}

function compactColumn(sys, col) {
  // The anchor pins its row; nothing ever crosses it. Tiles below the anchor
  // fill the rows under it, tiles above fill the rows over it.
  const anchor = sys.tiles.find((t) => t.col === col && t.anchor);
  const others = sys.tiles
    .filter((t) => t.col === col && !t.anchor)
    .sort((a, b) => b.y - a.y); // bottom tile first
  if (!anchor) {
    others.forEach((tile, i) => {
      const row = CONFIG.rows - 1 - i;
      tile.row = row;
      tile.targetY = slotY(row);
      if (tile.y < tile.targetY) tile.state = 'falling';
      else tile.y = tile.targetY;
    });
    return;
  }
  const below = others.filter((t) => t.row > anchor.row);
  const above = others.filter((t) => t.row < anchor.row);
  let i = 0;
  for (let row = CONFIG.rows - 1; row > anchor.row; row--) {
    const tile = below[i++];
    if (!tile) break;
    tile.row = row;
    tile.targetY = slotY(row);
    if (tile.y < tile.targetY) tile.state = 'falling';
    else tile.y = tile.targetY;
  }
  let j = 0;
  for (let row = anchor.row - 1; row >= 0; row--) {
    const tile = above[j++];
    if (!tile) break;
    tile.row = row;
    tile.targetY = slotY(row);
    if (tile.y < tile.targetY) tile.state = 'falling';
    else tile.y = tile.targetY;
  }
}

export function getOccupancy(sys) {
  return sys.tiles.length;
}

// Letters currently on the board, for the playable-word check. A wild counts
// as a blank the checker may spend as any letter.
export function boardLetters(sys) {
  return sys.tiles.map((t) => (t.kind === 'wild' ? '*' : t.letter));
}

export function findPlayableWordOnBoard(sys, target) {
  return findPlayableWord(boardLetters(sys), target);
}

// Dead-end rescue: drop the letters of a VERIFIED playable word. The word
// starts with the current target; when an anchor tile is on the board it
// already covers the first letter, so only the rest is dropped. If a bomb is
// live, the word must also contain the bomb's letter after the first position
// (anchored) or anywhere (no anchor), so the bomb tile on the board supplies
// it. Every other letter is spawned as a fast rescue tile, so once they land
// the word is playable by construction — no more "one wild and hope".
// anchorLetter: the letter the anchor tile shows, or null when there is none.
// Returns {word, tiles} or null when no word or no open column can take it.
export function spawnRescueWord(sys, target, activeBomb, anchorLetter, exclude) {
  const pool = getWordsStartingWith(target || null);
  // A word already played this run cannot be the rescue: submitting it
  // would be a repeat rejection, so it is not a real escape. The pool is
  // lowercase; normalize the caller's set the same way (the returned word
  // is uppercase, so a caller passing it back verbatim must still match).
  const excluded = exclude && exclude.size ? new Set([...exclude].map((w) => w.toLowerCase())) : null;
  let candidates = excluded ? pool.filter((w) => !excluded.has(w)) : pool;
  if (activeBomb) {
    const bl = activeBomb.letter.toLowerCase();
    // Narrow the already-excluded candidates, never the full pool: a
    // played word must not come back through the bomb path either.
    const withBomb = candidates.filter((w) => (anchorLetter ? w.slice(1) : w).includes(bl));
    if (withBomb.length) candidates = withBomb;
  }
  if (!candidates.length) return null;
  // Prefer the word that needs the fewest new tiles (its letters are already
  // partly on the board), then the shortest word.
  const board = boardLetters(sys);
  const start = anchorLetter ? 1 : 0;
  const missingCount = (word) => {
    const have = [...board];
    let missing = 0;
    for (const letter of word.toUpperCase().slice(start)) {
      const i = have.indexOf(letter);
      if (i >= 0) have.splice(i, 1);
      else missing += 1;
    }
    return missing;
  };
  const ranked = [...candidates].sort(
    (a, b) => missingCount(a) - missingCount(b) || a.length - b.length,
  );
  const word = ranked[0].toUpperCase();
  // Letters to drop: the word minus its first letter when the anchor covers
  // it, minus one occurrence of the bomb letter (the bomb tile is on the
  // board and supplies exactly one).
  const letters = word.slice(start).split('');
  if (activeBomb) {
    const i = letters.indexOf(activeBomb.letter);
    if (i >= 0) letters.splice(i, 1);
  }
  // Plan the placement first: the emptiest open column wins each letter, so
  // a short word can straddle two columns and still always fit.
  const counts = [];
  for (let col = 0; col < CONFIG.cols; col++) {
    counts[col] = sys.tiles.filter((t) => t.col === col).length;
  }
  const plan = [];
  for (const letter of letters) {
    let bestCol = -1;
    let bestCount = Infinity;
    for (let col = 0; col < CONFIG.cols; col++) {
      if (sys.locks[col] > 0 || counts[col] >= CONFIG.rows) continue;
      if (counts[col] < bestCount) { bestCount = counts[col]; bestCol = col; }
    }
    if (bestCol < 0) return null; // no room: drop nothing, stay honest
    counts[bestCol] += 1;
    plan.push({ letter, col: bestCol, row: CONFIG.rows - counts[bestCol] });
  }
  const spawned = plan.map(({ letter, col, row }, i) => {
    const tile = {
      id: nextTileId++,
      letter,
      kind: 'normal',
      col,
      row,
      x: slotX(col),
      y: CONFIG.boardY - CONFIG.pitch * (i + 1),
      targetY: slotY(row),
      state: 'falling',
      fuse: null,
      selected: false,
      assigned: null,
      rescue: true,
      anchor: false,
    };
    sys.tiles.push(tile);
    return tile;
  });
  return { word, tiles: spawned };
}

// Remove the whole column of a tile (bomb detonation penalty).
export function clearColumn(sys, col) {
  const ids = sys.tiles.filter((t) => t.col === col).map((t) => t.id);
  return removeTiles(sys, ids);
}
