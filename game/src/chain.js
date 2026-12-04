// CHAINFALL — chain.js
// One job: the chain rule and the score. Validation runs in one fixed order —
// length, lexicon, chain start, live bomb — and every rejection names its exact
// cause so the HUD can print the WHY-THE-CHAIN-BROKE line. No randomness here.

import { CONFIG, LETTER_POINTS, UI } from './config.js';
import { isWord } from './words.js';

export function getMultiplier(link) {
  if (link <= 1) return 1;
  return Math.min(link, CONFIG.maxMultiplier);
}

export function createChainState() {
  return {
    link: 0, // accepted words in the current unbroken chain
    target: null, // letter the next word must start with; null = ANY
    chainPoints: 0, // points earned inside the current chain
    bestChainPoints: 0,
    longestChain: 0,
    breakCause: null,
    breakText: 'WHY THE CHAIN BROKE: Not yet; chain intact.',
    fixText: 'FIX: Start with NEXT LETTER.',
  };
}

// Exact break lines from the design spec. `letter` fills the {letter} slots.
export function breakMessage(cause, letter, column) {
  switch (cause) {
    case 'wrongStart':
      return `WHY THE CHAIN BROKE: You opened with ${letter.actual}; the target was ${letter.expected}.`;
    case 'invalid':
      return `WHY THE CHAIN BROKE: "${letter}" is not in CHAINFALL's 2,661-word dictionary.`;
    case 'repeat':
      return `WHY THE CHAIN BROKE: "${letter}" was already played this run.`;
    case 'bombExpired':
      return `WHY THE CHAIN BROKE: The ${letter} bomb expired before you used it in a word.`;
    case 'bombSkipped':
      return `WHY THE CHAIN BROKE: Your next word skipped the live ${letter} bomb.`;
    case 'overflow':
      return `WHY THE CHAIN BROKE: Column ${column} overflowed before you cleared it.`;
    case 'timeout':
      return 'WHY THE CHAIN BROKE: The 90-second clock hit zero before your next link.';
    default:
      return 'WHY THE CHAIN BROKE: The chain ended.';
  }
}

export function fixFor(cause, letter) {
  if (cause === 'bombExpired' || cause === 'bombSkipped') {
    return UI.fixTips.bomb.replace('{letter}', letter);
  }
  return UI.fixTips[cause] || 'FIX: Start with NEXT LETTER.';
}

// Close the current chain, banking its records, and reset to ANY.
export function breakChain(chain, cause, letter, column) {
  chain.longestChain = Math.max(chain.longestChain, chain.link);
  chain.bestChainPoints = Math.max(chain.bestChainPoints, chain.chainPoints);
  chain.link = 0;
  chain.target = null;
  chain.chainPoints = 0;
  chain.breakCause = cause;
  chain.breakText = breakMessage(cause, letter, column);
  chain.fixText = fixFor(cause, letter);
  return chain;
}

// Pure scoring. tiles: [{letter, kind}] with kind 'normal'|'wild'|'double'|'bomb'|'frozen'.
// A wild scores its assigned letter; a double doubles only its own letter.
export function scoreWord(word, tiles, link, secondsLeft, timed) {
  let letterTotal = 0;
  let bombUsed = false;
  for (const tile of tiles) {
    // A wild scores its assigned letter, not the letter it spawned with.
    const letter = (tile.kind === 'wild' ? (tile.assigned || tile.letter) : tile.letter).toUpperCase();
    const value = LETTER_POINTS[letter] || 0;
    letterTotal += tile.kind === 'double' ? value * 2 : value;
    if (tile.kind === 'bomb') bombUsed = true;
  }
  const lengthBonus = CONFIG.lengthBonus[word.length] || 0;
  const bombBonus = bombUsed ? CONFIG.bombBonus : 0;
  const multiplier = getMultiplier(link);
  const timeBonus = timed ? Math.floor(Math.max(0, secondsLeft) / CONFIG.timeBonusStep) : 0;
  const points = Math.floor((letterTotal + lengthBonus + bombBonus) * multiplier) + timeBonus;
  return { points, letterTotal, lengthBonus, bombBonus, multiplier, timeBonus };
}

// Points for completing a candidate word from the current selection: the
// selection tiles plus the suffix tiles matched from the unselected board
// (first match in board order, preferring a real tile with the letter; a
// wild is the fallback and takes the suffix letter as its assigned letter,
// exactly as the pool removal in the render does). The next word's link is
// link + 1. Returns null when the completion cannot be formed from these
// tiles. This is what the ENDINGS line shows as the awarded points, so the
// player sees the immediate reward next to the future-option count instead
// of deriving it from letter values, length bonuses, multiplier, and clock.
export function scoreCompletion(word, prefix, selectionTiles, unselectedTiles, link, secondsLeft, timed) {
  const suffix = word.slice(prefix.length);
  const pool = [...unselectedTiles];
  const tiles = [...selectionTiles];
  for (const ch of suffix) {
    let pick = pool.findIndex((t) => t.kind !== 'wild' && t.letter.toUpperCase() === ch);
    if (pick < 0) pick = pool.findIndex((t) => t.kind === 'wild');
    if (pick < 0) return null;
    const tile = pool[pick];
    pool.splice(pick, 1);
    tiles.push(tile.kind === 'wild' ? { ...tile, assigned: ch } : tile);
  }
  return scoreWord(word, tiles, link + 1, secondsLeft, timed).points;
}

// Validate + score one submitted word. Returns a result object; the caller
// applies the life loss / tile removal for rejections.
// opts: { activeBombTile } — the live bomb tile object, or null.
export function submitWord(chain, word, tiles, opts) {
  const activeBomb = opts && opts.activeBombTile ? opts.activeBombTile : null;
  if (word.length < CONFIG.minWord) {
    return { accepted: false, reason: 'tooShort', points: 0 };
  }
  if (word.length > CONFIG.maxWord) {
    return { accepted: false, reason: 'tooLong', points: 0 };
  }
  if (!isWord(word)) {
    return { accepted: false, reason: 'invalid', points: 0, candidate: word };
  }
  if (chain.target && word[0] !== chain.target) {
    return {
      accepted: false, reason: 'wrongStart', points: 0,
      actual: word[0], expected: chain.target,
    };
  }
  if (activeBomb && !tiles.some((t) => t.id === activeBomb.id)) {
    return { accepted: false, reason: 'bombSkipped', points: 0, bombLetter: activeBomb.letter };
  }
  const nextLink = chain.link + 1;
  const detail = scoreWord(word, tiles, nextLink, opts.secondsLeft, opts.timed);
  chain.link = nextLink;
  chain.target = word[word.length - 1];
  chain.chainPoints += detail.points;
  chain.longestChain = Math.max(chain.longestChain, chain.link);
  chain.bestChainPoints = Math.max(chain.bestChainPoints, chain.chainPoints);
  return { accepted: true, reason: 'ok', points: detail.points, detail, link: nextLink };
}
