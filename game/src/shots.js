// CHAINFALL — shots.js
// One job: deterministic screenshot staging. applyShot(name, run) rewrites a
// fresh run into the exact staged state the design spec names for each shot
// (score, chain, timer, target, history, board, log), so ?shot=<name>&seed=1
// renders the same frame every time. Staging never runs the simulation.

import { CONFIG } from './config.js';
import { titlePreviewTiles } from './render.js';

export const SHOT_NAMES = ['cover', 'blitz', 'bomb', 'end'];

let tileSeq = 50000;

function mkTile(col, row, letter, kind, extra) {
  const tile = {
    id: tileSeq++,
    letter,
    kind: kind || 'normal',
    col,
    row,
    x: CONFIG.boardX + col * CONFIG.pitch,
    y: CONFIG.boardY + row * CONFIG.pitch,
    targetY: CONFIG.boardY + row * CONFIG.pitch,
    state: 'landed',
    fuse: null,
    selected: false,
    assigned: null,
    rescue: false,
    anchor: false,
  };
  if (kind === 'wild') tile.assigned = extra && extra.assigned ? extra.assigned : letter;
  if (kind === 'bomb') tile.fuse = extra && extra.fuse !== undefined ? extra.fuse : CONFIG.bombFuse;
  if (extra && extra.rescue) tile.rescue = true;
  if (extra && extra.anchor) tile.anchor = true;
  return tile;
}

function setLog(run, entries) {
  // entries: [text, clock] oldest first; stored newest first.
  run.log = entries.slice().reverse().map(([text, clock]) => ({ t: clock, text }));
}

function setHistory(run, entries) {
  // entries: [word, points, mult] newest first.
  run.history = entries.map(([word, points, mult]) => ({ word, points, mult }));
}

export function applyShot(name, run) {
  if (name === 'cover') {
    run.screen = 'title';
    run.mode = 'blitz';
    run.score = 0;
    run.chain.link = 0;
    // The demo chain ends on TIDE, so the demo target is E — and the anchor
    // E tile (an ordinary tile, TIDE's last tile) stays on the board as the
    // next word's first letter. The target must match the demo, never ANY.
    // TIDE +93 is the ordinary-tile score: (5+10)x5 + 18. The anchor must
    // be ordinary — a double E would score 98, not 93.
    run.chain.target = 'E';
    run.timeLeft = 90;
    run.lives = 3;
    run.level = 1;
    run.speed = 34;
    run.stats.bestWord = null;
    run.demoHistory = [
      { word: 'TIDE', points: 93, mult: 5 },
      { word: 'MINT', points: 82, mult: 4 },
      { word: 'DREAM', points: 102, mult: 3 },
      { word: 'POND', points: 52, mult: 2 },
      { word: 'MAP', points: 25, mult: 1 },
    ];
    run.previewTiles = titlePreviewTiles();
    // The title screen swaps in preview tiles for drawing; put them on the
    // run too so the stack budget reads 16 / 48, not 0 / 48.
    run.tiles.tiles = run.previewTiles;
    run.tiles.locks[5] = 2.4;
    run.objectives = { score5000: false, chain10: false, twistUsed: false };
    setLog(run, [
      ['READY: BLITZ', '01:30'],
      ['TARGET: E (DEMO)', '01:30'],
      ['BOARD: 8 x 6', '01:30'],
      ['TWISTS: 4 TYPES', '01:30'],
      [`DAILY: ${run.dateKey} UTC`, '01:30'],
      ['RESCUE: 3s VERIFIED', '01:30'],
    ]);
    return run;
  }

  if (name === 'blitz') {
    run.screen = 'play';
    run.mode = 'blitz';
    // Legal replay (see /tmp/chainfall-replay.mjs): the full 12-link chain
    // is ASS -> SALT -> THIS -> SCOUT (double C) -> THUS -> SEAT -> TAN ->
    // NIGHT -> TANGLE -> EMBER -> REALM -> MUSIC, clocks 88/84/80/76/72/
    // 68/62/55/50/45/40/37, every point from the real scoring function.
    // Total 1,748; level 2 (12 accepted / 8 per level), speed 38.5 -> 39.
    // Best word is the run's own best: TANGLE +306 (not a historical
    // record — the 12 listed words account for the whole 1,748). SCORE
    // 5,000 is honestly unmet at 1,748.
    run.score = 1748;
    run.chain.link = 12;
    run.acceptedCount = 12;
    // Valid chain, newest first: NIGHT -> TANGLE -> EMBER -> REALM -> MUSIC,
    // and MUSIC ends in C, so the target is C. Points are the scoring
    // formula with the time bonus at each log clock (e.g. TANGLE at 00:50:
    // (7+30)x8 + 10 = 306; REALM at 00:40: (7+20)x8 + 8 = 224).
    run.chain.target = 'C';
    run.timeLeft = 37;
    run.lives = 3;
    run.level = 2;
    run.speed = 38.5;
    run.stats.bestWord = { word: 'TANGLE', points: 306 };
    setHistory(run, [
      ['MUSIC', 239, 8],
      ['REALM', 224, 8],
      ['EMBER', 241, 8],
      ['TANGLE', 306, 8],
      ['NIGHT', 243, 8],
    ]);
    // The anchor C is MUSIC's last tile, kept on the board; the player is
    // mid-word on "CUR" (anchor C + the falling U + the R in row 3), and
    // the endings are a real dilemma: CURVE pays the most (30 base, 247
    // at x8 with the clock-37 time bonus) but leaves an E anchor with
    // only 10 continuations, while the cheapest ending CURT (16 base, 135
    // at x8) opens a T anchor with 116. That is a 112-point sacrifice at
    // the displayed multiplier for 106 more continuations — not a
    // 2-point base difference. The selection is three letters, so the
    // green dictionary check shows after the preview (CUR is in the
    // 2,661-word list). The frozen L sits in column 8.
    const anchorC = mkTile(3, 4, 'C', 'normal', { anchor: true });
    const falling = (col, row, yRow, letter) => {
      const tile = mkTile(col, row, letter, 'normal');
      tile.state = 'falling';
      tile.y = CONFIG.boardY + yRow * CONFIG.pitch;
      return tile;
    };
    const fallingU = falling(0, 2, 1, 'U');
    const rTile = mkTile(4, 3, 'R', 'normal');
    anchorC.selected = true;
    fallingU.selected = true;
    rTile.selected = true;
    run.selection = [anchorC, fallingU, rTile];
    run.tiles.tiles = [
      fallingU,
      falling(6, 3, 2, 'P'),
      falling(2, 1, 0, 'K'),
      // Row 3 is a real third stack layer (tiles land on the stacks below,
      // so upper rows legitimately fill as a game runs): the board reads as
      // a crowded falling stack at 23/48, not a tray with two flat rows.
      // These are duplicates of letters already on the board.
      // Column 6 stays open: the falling P tile targets row 3 there.
      mkTile(0, 3, 'S', 'normal'), mkTile(1, 3, 'O', 'normal'),
      mkTile(2, 3, 'N', 'normal'), mkTile(3, 3, 'D', 'normal'),
      rTile, mkTile(5, 3, 'I', 'normal'),
      mkTile(7, 3, 'T', 'normal'),
      mkTile(0, 5, 'E', 'normal'), mkTile(0, 4, 'R', 'normal'),
      mkTile(1, 5, 'A', 'normal'), mkTile(1, 4, 'I', 'normal'),
      mkTile(2, 5, 'T', 'normal'), mkTile(2, 4, 'W', 'wild', { assigned: 'W' }),
      mkTile(3, 5, 'D', 'normal'),
      anchorC,
      mkTile(4, 5, 'N', 'normal'), mkTile(4, 4, 'G', 'normal'),
      mkTile(5, 5, 'S', 'double'),
      mkTile(6, 5, 'O', 'normal'),
      mkTile(7, 5, 'L', 'frozen'),
    ];
    run.tiles.locks[7] = 2.1;
    run.objectives = { score5000: false, chain10: true, twistUsed: true };
    // Log order matches the real game, built through the actual event
    // sequence: every accepted word logs ANCHOR first, then the word line
    // (submitSelection logs ANCHOR in the anchor block, then the word).
    // The buffer caps at 6 entries (logEvent unshifts and truncates), so
    // the six newest after MUSIC are: MUSIC, ANCHOR C KEPT, ICE, REALM,
    // ANCHOR M KEPT (REALM ends in M), EMBER. TANGLE and its anchor, and
    // EMBER's anchor, scrolled off — they are NOT in the buffer.
    setLog(run, [
      ['EMBER +241 x8', '00:45'],
      ['ANCHOR M KEPT', '00:40'],
      ['REALM +224 x8', '00:40'],
      ['ICE COL 8 LOCKED 2.1s', '00:37'],
      ['ANCHOR C KEPT', '00:37'],
      ['MUSIC +239 x8', '00:37'],
    ]);
    return run;
  }

  if (name === 'bomb') {
    run.screen = 'play';
    run.mode = 'blitz';
    // Legal replay (see /tmp/chainfall-replay.mjs): a 4-link chain
    // (ALERT -> TAB -> BIT -> TENT, 170 points) broke on a wrong start
    // (-1 life), then the 15-link chain COMIC -> CART -> TEST -> TEXT ->
    // THAT -> TIGHT -> TOAST -> TAP -> PRESS -> SCAN -> NIGHT -> TIMER ->
    // RACER -> RULER -> RUSTIC (2,501 points, RULER defused a bomb for
    // +404). The coherent sequence after RULER: RULER defuses the previous
    // bomb at clock 20 and leaves R; RUSTIC uses that anchor and leaves C
    // at clock 17; the new C bomb spawns at clock 16. RUSTIC does NOT use
    // the new bomb — it leaves the C anchor the bomb later shares.
    // THIS SHOT IS THE DECISION, not the aftermath: CIVIC is selected but
    // not yet submitted at clock 8 (link 16, x8). The selection is the
    // anchor C (from RUSTIC) + I + V + I + the live bomb C, whose fuse
    // reads 1.0s — it has been live 8s since it spawned at clock 16.
    // CIVIC: (12+20+25)x8 + 1 = 457, so submitting it defuses the bomb
    // and makes the run total 2,671 + 457 = 3,128 with chain 16. The READY
    // line shows the prospective reward; the bomb tile shows its fuse arc
    // and "1.0". Run total before CIVIC is 2,671; chain 15; best word is
    // the run's own best so far: RULER +404.
    run.score = 2671;
    run.chain.link = 15;
    run.acceptedCount = 19;
    // Valid chain, newest first: RUSTIC -> RULER -> RACER -> TIMER ->
    // NIGHT. RUSTIC ends in C, so the target is C.
    run.chain.target = 'C';
    run.timeLeft = 8;
    run.lives = 2;
    run.level = 3;
    run.speed = 43;
    run.stats.bestWord = { word: 'RULER', points: 404 };
    setHistory(run, [
      ['RUSTIC', 307, 8],
      ['RULER', 404, 8],
      ['RACER', 220, 8],
      ['TIMER', 221, 8],
      ['NIGHT', 238, 8],
    ]);
    const anchorC = mkTile(3, 5, 'C', 'normal', { anchor: true });
    const tileI1 = mkTile(0, 4, 'I', 'normal');
    const tileV = mkTile(2, 4, 'V', 'normal');
    const tileI2 = mkTile(5, 4, 'I', 'normal');
    const bombC = mkTile(3, 4, 'C', 'bomb', { fuse: 1.0 });
    for (const t of [anchorC, tileI1, tileV, tileI2, bombC]) t.selected = true;
    run.selection = [anchorC, tileI1, tileV, tileI2, bombC];
    const falling = (col, row, yRow, letter) => {
      const tile = mkTile(col, row, letter, 'normal');
      tile.state = 'falling';
      tile.y = CONFIG.boardY + yRow * CONFIG.pitch;
      return tile;
    };
    run.tiles.tiles = [
      falling(6, 4, 2, 'U'),
      falling(0, 3, 1, 'K'),
      mkTile(0, 5, 'A', 'normal'),
      mkTile(1, 5, 'T', 'normal'), mkTile(1, 4, 'W', 'wild', { assigned: 'W' }),
      mkTile(2, 5, 'E', 'double'),
      tileV,
      anchorC,
      bombC,
      tileI1,
      tileI2,
      mkTile(4, 5, 'R', 'normal'),
      mkTile(5, 5, 'O', 'normal'),
      mkTile(6, 5, 'N', 'normal'),
      mkTile(7, 5, 'D', 'frozen'),
    ];
    // The bomb is LIVE: it spawned at clock 16, so at clock 8 its fuse
    // reads 1.0s. It is the last letter of the selected word CIVIC.
    run.tiles.activeBomb = bombC;
    run.tiles.locks[7] = 0.8;
    run.objectives = { score5000: false, chain10: true, twistUsed: true };
    // The anchor is kept during the same submission as its word, so it
    // shares that word's timestamp. Log order matches the real game, built
    // through the actual event sequence: every accepted word logs ANCHOR
    // first, then the word line, and the buffer caps at 6 entries. The six
    // newest before CIVIC is submitted are (oldest first): RACER, RULER's
    // anchor, RULER's defuse, RUSTIC's anchor, RUSTIC, BOMB C ARMED.
    // RACER's anchor scrolled off — it is NOT in the buffer. (The round-7
    // shot showed the post-defuse aftermath with CIVIC already accepted;
    // this shot replaces it with the live-bomb decision.)
    setLog(run, [
      ['RACER +220 x8', '00:22'],
      ['ANCHOR R KEPT', '00:20'],
      ['DEFUSED: RULER +404 x8', '00:20'],
      ['ANCHOR C KEPT', '00:17'],
      ['RUSTIC +307 x8', '00:17'],
      ['BOMB C ARMED', '00:16'],
    ]);
    // No floats: nothing has been submitted yet. The bomb tile itself shows
    // its fuse arc and "1.0" (drawn by drawTile for a live bomb).
    run.floats = [];
    return run;
  }

  if (name === 'end') {
    run.screen = 'over';
    // Zen end screen: no clock (TIME ∞), RUN OVER, and the panel shows TIME
    // SURVIVED — this shot demonstrates Zen's distinct play, not a second
    // Blitz frame.
    run.mode = 'zen';
    // Legal replay (see /tmp/chainfall-replay.mjs): the best chain is the
    // 17-link FIST -> THAT -> TIGHT -> TOAST -> TAP -> PART (double P) ->
    // TIP -> PAST -> TOP -> PAT -> TRAP -> PET -> TOWER -> RAVEN -> NEEDLE
    // -> EMBER -> RIVER = 1,988 points (Zen: no time bonus). The other 21
    // accepted words are fully specified too: four broken 3-link chains
    // (ANGER -> ROB -> BAT = 51; ADD -> DAD -> DANCE = 99; ASH -> HAD ->
    // DOES = 65; ABLE -> EVEN -> NEAR = 92) and the final 9-link chain
    // ADORE -> EASY -> YOU -> USER -> ROUND -> DOE -> EMPTY -> YET ->
    // TABLE = 776, which ended when the E bomb expired at multiplier x8.
    // Run total = 1,988 + 1,083 - the 800-point bomb penalty (100 x
    // multiplier x8 at expiry) = 2,271. 38 accepted -> level 7 (6 per
    // level), speed 54. Best word is the run's own best over all 38:
    // NEEDLE +296. The best chain is still the 17-link one (the final
    // chain is 776; the sub-chains are 51/99/65/92). SCORE 5,000 honestly
    // unmet at 2,271.
    run.score = 2271;
    run.chain.link = 0;
    run.chain.target = null;
    run.timeLeft = null;
    run.elapsed = 156;
    run.lives = 0;
    run.level = 7;
    run.speed = 54;
    run.endCause = 'lives';
    run.endHeading = 'RUN OVER';
    run.best = 2271;
    run.stats.bestWord = { word: 'NEEDLE', points: 296 };
    run.stats.attempts = 43;
    run.stats.accepted = 38;
    run.acceptedCount = 38;
    run.stats.rejected = 5;
    run.chain.longestChain = 17;
    run.chain.bestChainPoints = 1988;
    run.chain.breakCause = 'bombExpired';
    run.chain.breakText = 'WHY THE CHAIN BROKE: The E bomb expired before you used it in a word.';
    run.chain.fixText = 'NEXT TIME: Spend the lit E Bomb in your next accepted word; its fuse is 9 seconds.';
    // LAST 5 WORDS is the last five words ACCEPTED — the final chain's
    // tail, newest first: TABLE, YET, EMPTY, DOE, ROUND (played in the
    // order ROUND -> DOE -> EMPTY -> YET -> TABLE: ROUND ends in D, DOE
    // starts with D; DOE ends in E, EMPTY starts with E; EMPTY ends in Y,
    // YET starts with Y; YET ends in T, TABLE starts with T). The old
    // shot showed the 17-link chain's tail instead, which contradicts the
    // declared replay. Zen points are the scoring formula with NO time
    // bonus (TABLE: (7+20)x8 = 216; EMPTY: (12+20)x7 = 224; ROUND:
    // (6+20)x5 = 130 — the multiplier follows the chain link as it
    // rebuilds).
    setHistory(run, [
      ['TABLE', 216, 8],
      ['YET', 48, 8],
      ['EMPTY', 224, 7],
      ['DOE', 24, 6],
      ['ROUND', 130, 5],
    ]);
    run.tiles.tiles = [
      mkTile(0, 5, 'E', 'normal'), mkTile(0, 4, 'D', 'normal'),
      mkTile(1, 5, 'N', 'normal'), mkTile(1, 4, 'E', 'double'),
      mkTile(2, 5, 'L', 'normal'),
      mkTile(3, 5, 'T', 'normal'),
      mkTile(4, 5, 'O', 'normal'),
      mkTile(5, 5, 'W', 'normal'),
    ];
    run.objectives = { score5000: false, chain10: true, twistUsed: true };
    // The terminal chronology (see /tmp/chainfall-replay.mjs): the run's
    // five rejected attempts are 2 wrong starts (-1 life each) + 3 invalid
    // words (soft breaks, no life), so the run reaches its third life loss
    // on the final bomb. TABLE is accepted at 02:27; the final E bomb
    // spawns AFTER TABLE (at 02:27, fuse 9s) — if it were already armed,
    // TABLE would have had to use it, and a bomb used as the last tile
    // defuses into an anchor instead of expiring. It expires at 02:36,
    // the 800-point penalty and the third life loss end the run. TABLE
    // scrolled off the 6-line log (the real log caps at 6 entries); it is
    // visible as the most recent word in LAST 5 WORDS above.
    setLog(run, [
      ['BOMB E ARMED', '02:27'],
      ['BOMB E EXPIRED', '02:36'],
      ['SCORE -800', '02:36'],
      ['CHAIN RESET', '02:36'],
      ['LIFE LOST', '02:36'],
      ['RUN OVER', '02:36'],
    ]);
    return run;
  }

  throw new Error(`unknown shot: ${name}`);
}
