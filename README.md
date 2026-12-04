# CHAINFALL — Keep your last tile · 2,661 words · 3 modes

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/irfanaguswahyudi/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/irfanaguswahyudi/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A falling-tile chain-word arcade game for the [make.fun bounty](https://make.fun/c/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01). Letter tiles rain into an 8×6 board; you build 3–8 letter words by clicking tiles or typing — but every accepted word **must start with the last letter of the previous word**. Each link grows the multiplier (up to ×8); one wrong start or one missed bomb breaks the chain and costs a life, and the game tells you exactly why. An invalid word breaks the chain but costs no life — the list is the game's dictionary, not your fault — and while a bomb is armed, an invalid or repeat word holds the chain instead of breaking it, so a garbage submission cannot cut the detonation penalty for free.

## The twist

- **Chain rule.** The giant NEXT LETTER target is the whole game: end a word on a useful letter or the next link is hard. Breaking the chain resets to ANY.
- **Anchor tile.** The last tile of your word *stays on the board* — it is already the first letter of your next word, ringed in gold. Ending on a double tile, a wild, or a letter that opens a long word is the skill: the ending you choose is the board you play next.
- **Bomb tiles.** A red `!` tile lands with a 9-second fuse: your next accepted word *must* use it, or it detonates — minus up to 100× your multiplier, its whole column cleared, chain broken, life lost. End a word *on* the bomb and it defuses into a normal anchor tile — the cleanest defuse there is.
- **Wild `?`, Double `2x`, Frozen `ICE`.** Wilds take any letter (click to choose, type to assign), doubles pay double for their letter, frozen tiles lock their column for 3 seconds.
- **Dead-end rescue.** If no playable word exists for 3 seconds, the game drops the letters of a verified playable word (bomb-aware: if a bomb is live, the dropped word uses it) — the board can never truly stall you.

## Modes

- **BLITZ** — 90 seconds, 3 lives, score attack. Tiles speed up every 8 accepted words.
- **ZEN** — no clock, 3 lives, tiles speed up every 6 accepted words.
- **DAILY** — 90 seconds, seeded by the UTC date: one seed a day, with a local best per date. (The tile stream is not verified identical across different play — the seed alone does not prove it; see TEST_RESULTS.md §7.)

## Play

```sh
node serve.ts            # serves game/ on http://localhost:8080
# open http://localhost:8080 in desktop Chrome
```

Or serve `game/` with any static server (`python3 -m http.server` from `game/`). No build step, no network requests, no install.

| Key | Action |
| --- | --- |
| Click tiles / type letters | Build a word (3–8 letters) |
| `Enter` | Submit the word |
| `Backspace` / `Delete` | Undo last tile / clear selection |
| `Esc` | Pause / resume |
| `1` `2` `3` | Pick Blitz / Zen / Daily on the title screen |
| SOUND button (click) / `M` on the title screen | Mute — `M` types the letter M during play, so it cannot mute while a word is being built |

Scoring: Scrabble-style letter values (double tiles count double) + length bonus (4 letters +10 … 8 letters +50) + 25 for using a bomb, all × the chain multiplier, plus a time bonus in timed modes. A 2,661-word lexicon is bundled under `game/src/words.js` (3 letters: 314, 4: 759, 5: 1,005, 6: 280, 7: 198, 8: 105) — common English words, audited against the most frequent English words in every length bucket, including the short X-words (BOX, FOX, SIX, TAX, MIX…) that chain into XENON and CIVIC/CIVIL, so no common word is a dead end. Inclusion policy: ordinary English words of lengths 3–8, including regular plurals and inflections of included roots and widely-used shortenings (EXAM, INFO, TEMP), excluding proper nouns, abbreviations that are not words in their own right, and archaic forms; the 4-letter bucket was audited against 701 common candidates and 284 gaps were filled (BALL, BEAR, BLUE, BOAT, CARD, BORN, BOTH, CENT…); the 5-letter bucket was audited against 980 common candidates and 655 gaps were filled, including CLEAR, CLICK, and COACH. Any tile can follow any tile (no adjacency rule); accepted words remove their tiles except the anchor, and no word may be played twice in a run. Validation order is length → dictionary → chain start → live bomb → repeat. A word outside the list breaks the chain but costs no life — the list is the game's dictionary, not the player's fault — unless a bomb is armed, in which case the chain holds and the fuse keeps ticking; a valid word with the wrong start, a skipped bomb, an overflow, or a timeout still costs a life. While you build a word, the preview shows a green ✓ if it is in the dictionary or a red ✗ if it is not, plus the word's own payoff when it can be submitted now (CUR ✓ +47) — a live bomb not in the selection shows !BOMB instead of a payoff; a word already played this run keeps its green ✓ (it IS in the dictionary) but gains an amber REPEAT tag, so green never misleadingly suggests it can be submitted again. The ENDINGS line shows each completion's awarded points next to its continuation count (CURVE +247→E (10) · CURT +135→T (116)), and a complete word with no longer ending on the board shows its payoff as READY (CIVIC +457 — ENTER TO SUBMIT).

## Test in seconds

```sh
node tests/unit.mjs        # 143 Node unit tests: scoring, chain rule, lexicon (incl. the 5-letter audit: CLEAR/CLICK/COACH accepted, FAGOT/GOTTA/DUTCH/LATIN/MULTI excluded), tiles, anchor, bomb priority, rescue, completions, no-repeats, staging fixtures, log buffers, single-bomb policy, input keys (incl. M/P/R scoping), ENDINGS awarded points, READY case, repeat tag, preview payoff
node tests/headless.mjs play   # headless-Chromium scripted playthrough (needs a headless Chromium; see $CHROME)
node tests/headless.mjs shots # re-takes the 4 staged screenshots into screenshots/
```

Full evidence (commands + outputs): see [TEST_RESULTS.md](TEST_RESULTS.md).

## Layout

- `game/index.html` — canvas + module entry + aria-live region
- `game/styles.css` — letterboxed canvas sizing
- `game/src/config.js` — constants, letter values, twist types, modes, HUD geometry
- `game/src/rng.js` — seeded RNG (mulberry32 + FNV hash); no `Math.random()` in game code
- `game/src/words.js` — the 2,661-word lexicon + lookup
- `game/src/tiles.js` — spawning, falling, stacking, twist behaviour, rescue
- `game/src/chain.js` — chain rule, break messages, scoring
- `game/src/state.js` — run lifecycle, timer, lives, levels, stats, local bests
- `game/src/render.js` — all canvas drawing (HUD, board, overlays, effects)
- `game/src/input.js` — keyboard + pointer handling, hit-testing
- `game/src/audio.js` — WebAudio synth effects, no audio files
- `game/src/shots.js` — deterministic `?shot=` staging for the 4 screenshots
- `game/src/main.js` — boot + fixed-step loop + controller
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to `/output`, writes `dossier.json` via vendored `buildDossier`
- `screenshots/` — 4 real renders, 1280×720: title, mid-Blitz, bomb defused, game over
- `serve.ts` — tiny static dev server (Node stdlib only)

## Screenshots

| Shot | What it shows |
| --- | --- |
| `00-cover.jpg` | Title / how-to-play, demo chain, 16-tile preview board with gold anchor E (ordinary tile), all panels |
| `01-blitz.jpg` | Mid-Blitz: score 1,748, chain 12, ×8, 00:37 left, level 2 · 4 to LVL 3, best word TANGLE +306, mid-word "CUR ✓" on the anchor C (the dictionary check shows — CUR is in the list), ENDINGS line with awarded points + continuation counts (CURVE +247→E (9) · CURE +135→E (34) · CURL +135→L (69) · CURT +135→T (103)) + "TIP: +points now · (n) = unplayed words possible on the board left after this move.", crowded board (row 3 filled, stack 23/48), frozen column, wild + double tiles |
| `02-bomb.jpg` | The live-bomb decision: score 2,671, chain 15, ×8, 00:08 left, 2 lives, level 3 · 5 to LVL 4, best word RULER +404, the full word "CIVIC ✓" selected (anchor C from RUSTIC + I + V + I + the live bomb C, red tile with its fuse arc and "1.0"), READY line "CIVIC +457 — ENTER TO SUBMIT" + "TIP: The lit C bomb is the last letter — ENTER before its 1.0s fuse runs out.", log "BOMB C ARMED" (00:16) / "RUSTIC +307 x8" (00:17) / "ANCHOR C KEPT" (00:17) / "DEFUSED: RULER +404 x8" (00:20) / "ANCHOR R KEPT" (00:20) / "RACER +220 x8" (00:22), stack 15/48 |
| `03-end.jpg` | Zen RUN OVER: score 2,271, best word NEEDLE +296, best chain 1,988, TIME SURVIVED 02:36, level 7 · 4 to LVL 8, WHY-THE-CHAIN-BROKE line, NEXT TIME fix tip, last 5 words are the final chain's tail (TABLE +216 / YET +48 / EMPTY +224 / DOE +24 / ROUND +130), log BOMB E ARMED (02:27) → BOMB E EXPIRED (02:36) → SCORE -800 → CHAIN RESET → LIFE LOST → RUN OVER |

---

<sub>Entered on [make.fun](https://make.fun/?ref=rxbkfby6&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
