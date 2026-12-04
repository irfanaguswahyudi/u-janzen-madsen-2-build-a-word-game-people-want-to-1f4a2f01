# TEST_RESULTS.md — CHAINFALL

Every result below is from a real run on 2026-12-03 (WIB), against the final
package tree unless noted. Commands are given exactly as run from the package
root, so any of them can be re-run to reproduce the result.

## 1. Node unit tests — 143/143 pass

```sh
$ node tests/unit.mjs
UNIT: 143 passed, 0 failed
```

Coverage:

- Scoring examples from the design spec, with their full conditions:
  CAT = 12 (C3+A1+T1 = 5, +0 length, link 1 x1, 37s left → +7 time bonus);
  Double TIDE = 39 (T1+I1x2+D2+E1 = 6, +10 length, link 2 x2 = 32, +7 at
  37s); TIDE + bomb = 89 (same TIDE with the E as a bomb: (6+10+25)x2+7);
  multiplier caps at x8; Zen CAT = 5 (no time bonus).
- Chain validation: CAT accepted as chain start (target T); TIDE accepted
  after CAT; CAT rejected after TIDE (wrong start, need E); QZX rejected
  (not in dictionary); CA rejected (too short); bomb skip rejected;
  TIDE-with-bomb accepted; break resets the chain to ANY.
- Invalid words break the chain but cost NO life (soft break — the list is
  the game's dictionary, not the player's fault); wrong start costs a life.
  Bomb priority (R5 finding 9): an invalid word submitted while a bomb is
  armed does NOT break the chain — the chain, anchor, and multiplier hold,
  the word is cleared, the log reads "BOMB STILL LIT — CHAIN HOLDS", and
  the fuse keeps ticking; the bomb's expiry penalty afterwards is still
  the full 800 (100 x x8). A repeat with an armed bomb holds the chain
  the same way (link 8, target unchanged). Fixing the repeat path caught a
  real bug: submitWord mutates the chain before state.js discovers the
  word is a repeat, so the chain is now snapshotted before submitWord and
  restored on a repeat — a rejected word no longer inflates the link, the
  target, or the best-chain records.
- No repeats in a run: TAN played, NIGHT played on the anchor, TAN again
  is rejected with reason 'repeat', chain broken, no life lost, exact break
  line `"TAN" was already played this run.`
- Lexicon: 2,661 words, lengths 3:314, 4:759, 5:1,005, 6:280, 7:198, 8:105;
  the 4-letter bucket was audited against 701 common candidates and 284
  gaps were filled in round 8 (BALL, BEAR, BLUE, BOAT, CARD, BORN, BOTH,
  CENT…); the 5-letter bucket was audited against 980 common candidates
  and 655 gaps were filled in round 10, including CLEAR, CLICK, and COACH
  (five-letter words — an earlier draft wrongly listed them as 4-letter
  additions; they are not). Excluded from the 5-letter candidates: FAGOT
  (slur), GOTTA (slang), DUTCH/LATIN (proper adjectives), MULTI (prefix).
  Inclusion policy (README.md): ordinary English words of lengths 3–8,
  including regular plurals and inflections of included roots and
  widely-used shortenings (EXAM, INFO, TEMP), excluding proper nouns,
  abbreviations that are not words in their own right, and archaic forms.
  CAN/CAR/DOG/SUN/RUN/GAME/TIME/GOOD/LOVE/WORD accepted; CAMP/CASH/CAVE/
  CALM accepted; QZX/CATZ rejected; BOX/FOX/SIX/TAX/MIX accepted; X-ending
  words chain into XENON (`findPlayableWord(['x','e','n','o','n'], 'X')
  === 'xenon'`); CIVIC/CIVIL accepted.
- Anchor: CAT accepted and the T tile is kept (`selection === [T]`,
  `anchor === true`, target T, board keeps only the anchor); TIDE plays on
  the anchor (link 2, target E, new anchor is the E tile); an invalid word
  breaks the chain and clears the anchor; CLEAR/UNDO keep the anchor.
- Bomb: CIVIC accepted and the bomb tile converts into a normal anchor
  (kind 'normal', fuse null, activeBomb null, bomb bonus paid); a defuse
  logs "DEFUSED: CIVIC +457 x8" and spawns a red DEFUSED float above the
  anchor alongside the green points popup. Single active bomb (R6 finding
  10): the twist roll returns 'normal' instead of 'bomb' while a bomb is
  live, so only one bomb is ever armed at a time and "the next word must
  use it" is well-defined; a bomb does spawn when none is active (driven
  deterministically into the bomb band with a stub rng).
- Verified rescue: a board with no playable Q word gets a Q word dropped and
  `findPlayableWordOnBoard` finds it once landed; the bomb-aware rescue
  drops a word containing the bomb letter and the test plays it through the
  real selection path using the ACTUAL bomb tile; a rescue never drops a
  word already played this run (exclude set; the bomb path narrows the
  already-excluded candidates, it does not rebuild them from the full pool).
  Boundaries (R5 finding 11): with 7 of 8 columns frozen, the rescue
  letters all land in the one open column; on a full board (48 tiles)
  `spawnRescueWord` returns null — the fallback is no drop and no log
  line, and tickRun retries the rescue check 3s later.
- Completions: CUR yields the best immediate endings first, value-ordered
  (CURVE, CURE, CURL, CURT — suffix <= 2 only, so long words are never
  listed as endings); a live bomb narrows the list to endings that use the
  bomb tile; played words are excluded from the list BEFORE the result
  limit (tested on the richer 'cu' prefix, which has 8+ completions:
  excluding 4 of the top 5 still returns 5 endings — CUE backfills as the
  ninth candidate; the 'cur' prefix has only four completions on this
  board, so there is nothing to backfill with); continuation counts are
  pinned to the exact rendered numbers (CURVE→E 10, CURE→E 50, CURL→L 76,
  CURT→T 116) — the menu is a real dilemma, not an obvious winner: CURVE
  pays the most (30 base points) but leaves the fewest continuations (10),
  while the cheapest ending CURT (16 base) opens the most (116). At the
  displayed x8 multiplier with the clock-37 time bonus (+7), that is 247
  vs 135 awarded points — a 112-point sacrifice for 106 more continuations
  (the round-6 "2 points vs 92 continuations" wording used base values;
  the awarded difference at x8 is 16 for the old CU menu and 112 for CUR).
  Each ending also shows its awarded points next to its count
  (CURVE +247→E (10) · CURE +135→E (50) · CURL +135→L (76) ·
  CURT +135→T (116)), computed by scoreCompletion from the actual tiles
  the word would use (selection + matched suffix tiles, wilds taking the
  suffix letter, doubles and the bomb bonus counted, next link's multiplier,
  current clock's time bonus) — pinned by a fixture test on the staged
  blitz state. A complete word with no longer ending on the board shows
  its payoff as READY instead of a "no ending" dead end: the staged bomb
  shot's CIVIC selection pays +457 (verified), and the render shows
  "READY: CIVIC +457 — ENTER TO SUBMIT" with a fuse warning as the second
  line. A repeat word keeps its green dictionary check (it IS in the list)
  but gains an amber REPEAT tag after the preview, so green never
  misleadingly suggests it can be submitted again (the tag is drawn only
  when it fits the 202px preview box).
- Input keys: 'x' types the letter X (does not clear), 'Delete' clears,
  'X' (shift) also types, Backspace still undoes. (The 'x' clear case was
  dead code — the letter branch runs before the switch.) Single-letter
  shortcuts are scoped off the play screen (R8 finding 7): during play,
  'm'/'p'/'r' are letters for words like MAP, RIVER, MINT, so they type
  instead of muting/pausing/restarting (the letter branch consumes them
  first); 'Escape' still pauses during play; 'm' mutes from the title
  screen, 'p' resumes from pause, 'r' restarts from the end screen.
  Writing the test caught a deeper bug: the letter branch returned false
  off-play, which made P/R/M unreachable on EVERY screen — the branch now
  falls through to the switch off-play. The bottom bar no longer advertises
  "M MUTE" during play; mute in play is the SOUND button (click).
- Compaction: the anchor keeps its row; a tile above the anchor stays above
  it; `removeTiles` sets the anchor flag.
- Tiles: 10 spawned tiles all land; occupancy 10; remove + compact keeps
  rows valid (0–5).
- Deselection after rejection (round-10 bug fix): after any rejected word,
  submitSelection now fully clears the selection — a clearSelection(run)
  helper in state.js resets every selected tile's flag and clears wild
  assignments, used in holdChainForBomb, softBreak, loseLife, and
  finishRun. Before the fix the rejected word's tiles stayed permanently
  selected (teal) and typeLetter could never pick them again. Tested:
  invalid EEOH deselects its tiles, the same tiles then accept HOT, and
  bomb-hold deselects. The live headless trace proves it: after invalid
  EEOH the wrong-start step plays "the" and loses exactly 1 life.
- Preview payoff and !BOMB (round 10): the preview shows the current
  word's own payoff next to its dictionary check (CUR ✓ +47, CIVIC ✓
  +457), and shows !BOMB in red instead of a payoff when a live bomb is
  armed and not in the selection. The !BOMB tag is vision-verified: a
  probe run (select AIM with a live Q bomb on the board) renders
  "AIM ✓ !BOMB" in the preview (/tmp/chainfall-probe-bomb.jpg, 2026-12-03
  ~07:57 WIB). The blitz/bomb screenshots show the payoff (CUR ✓ +47,
  CIVIC ✓ +457) in the real renders.
- TIDE+bomb conditions (round 10): TIDE+bomb = 89 requires the doubled I
  + x2 multiplier + 37s clock; ordinary TIDE with a bomb at x2/37s would
  be 87 — now stated in code comments as well as the docs.
- Staging fixtures (finding 19 from the R3 critique): the three screenshot
  runs are replayed through the real scoring function and every staged
  number is asserted — blitz chain legal, total 1,748, best word TANGLE
  +306; bomb pre-chain + 15-chain legal, total before CIVIC 2,671, CIVIC
  defuse 457, total after CIVIC 3,128, best word CIVIC +457; Zen best
  chain 1,988, the 21 other words fully specified (four 3-link chains
  51/99/65/92 + the final 9-link chain 776), final 2,271, best word
  NEEDLE +296 (max over all 38 words, all distinct); levels 2/3/7 and
  speeds 38.5/43/54 (38.5 is the exact Blitz level-2 speed from
  34+4.5x(2-1); it was reported rounded as 39 in earlier summaries);
  REALM 224, RULER defuse 404, CIVIC defuse 457 (prospective — the staged
  bomb shot is the pre-submit decision, not the aftermath), Zen history is
  the C6 tail (TABLE 216 / YET 48 / EMPTY 224 / DOE 24 / ROUND 130 —
  asserted by a fixture at links 9/8/7/6/5); JAZZIER with one double Z + a
  25-point bomb bonus + x8 + the 18-point time bonus at clock 90 is 874
  (an arrangement, not the Blitz max — two doubled Zs + a bomb + x8 + 18
  is 954).
- Staged event logs (R6 finding 7): the blitz and bomb logs are pinned to
  the real 6-entry buffer by fixture tests that apply the shots and assert
  the exact log contents — every accepted word logs ANCHOR first, then the
  word line, and the buffer caps at 6, so each word contributes two lines
  and older words (and their anchors) scroll off. Bomb (pre-submit):
  BOMB C ARMED (00:16) / RUSTIC (00:17) / ANCHOR C KEPT (00:17) /
  DEFUSED: RULER (00:20) / ANCHOR R KEPT (00:20) / RACER (00:22) —
  RACER's anchor scrolled off; CIVIC has not been accepted yet, so there
  is no DEFUSED: CIVIC line. Blitz: MUSIC / ANCHOR C KEPT / ICE (00:37) /
  REALM / ANCHOR M KEPT (00:40) / EMBER (00:45) — TANGLE and EMBER's
  anchor scrolled off.

## 2. Headless-Chromium scripted playthrough — 0 console errors, 0 failed requests

```sh
$ node tests/headless.mjs all    # run35, 2026-12-03 ~08:11 WIB (VM clock is UTC; see §7 note)
PLAY ready= true
PLAYTEST {"screen0":"title","screen1":"play","landed":6,"word1":"bee","score1":21,"chain1":1,"target1":"E","w2_defused":"DEFUSED","word2":"edge","score2":119,"chain2":2,"target2":"E","anchorAfterWord2":true,"anchorLetter":"E","clearKeepsAnchor":true,"undoKeepsAnchor":true,"badLetters":"EOH","badSubmitted":"EEOH","livesAfterInvalid":3,"livesLostInvalid":0,"chainAfterInvalid":0,"breakText":"WHY THE CHAIN BROKE: \"EEOH\" is not in CHAINFALL's 2,661-word dictionary.","prewrong2_defused":"DEFUSED","wrongTarget":"H","wrongSkipped":false,"wrongWord":"the","livesAfterWrong":2,"livesLost":1,"chainAfterWrong":0,"wrongBreakText":"WHY THE CHAIN BROKE: You opened with T; the target was H.","screenPaused":"paused","timeFrozen":true,"screenResumed":"play","screenTitle":"title","zenMode":"zen","zenTime":null,"zenScreen":"play","zenWord1":"deep","zenChain":1,"zenTarget":"P","endWord1":"ago","screenOver":"over","endHeading":"TIME UP","scoreEnd":20,"endBreak":"WHY THE CHAIN BROKE: The 90-second clock hit zero before your next link.","screenRestart":"play","scoreRestart":0,"livesRestart":3}
CONSOLE ERRORS: none
FAILED REQUESTS: none
```

What this proves, step by step: title → start Blitz → "bee" accepted
(chain 1, target E, +21 ordinary: 5 letter points + 16 time bonus) →
"edge" accepted (chain 2, target E, +98 with a bomb defuse:
(6+10+25)x2+16) and the DEFUSED flag sits on word2, not word1 — the
round-10 judge's finding 16 is reconciled by the trace itself: ordinary
BEE +21, then bomb-defusing EDGE +98, total 119 exactly; BEE did not
defuse a bomb. The anchor is live (E tile) and CLEAR/UNDO keep it → an
invalid word "EEOH" costs NO life, chain reset, exact 2,661-word
dictionary break line → an intervening accepted word (`prewrong2`,
itself a bomb defuse) re-establishes a target after the reset → a wrong
start "the" (target H, opened with T) loses exactly 1 life with the
exact break line → pause freezes the clock (timeFrozen true) → resume →
back to title → Zen mode (no timer) → "deep" accepted → Blitz "ago"
then timeout (TIME UP, exact break line) → restart (score 0, lives 3).
The exact letters vary with spawn timing between runs; the assertions
are on structure (screens, lives, break text, anchor flags), not exact
words. The wrong-start step working after the invalid EEOH is the live
proof of the round-10 deselect fix (before it, EEOH's tiles stayed
selected and the wrong-start step could never establish a target).

## 3. Screenshots — 4 x 1280x720, vision-checked

```sh
$ node tests/headless.mjs shots    # run35, 2026-12-03 ~08:11 WIB (VM clock is UTC; see §7 note)
SHOT 00-cover.jpg ready=true
SHOT 01-blitz.jpg ready=true
SHOT 02-bomb.jpg ready=true
SHOT 03-end.jpg ready=true
CONSOLE ERRORS: none
FAILED REQUESTS: none
```

| Shot | Size | What the vision check confirmed |
| --- | --- | --- |
| `00-cover.jpg` | 126,880 B | Title, subtitle "Keep your last tile · 2,661 words · 3 modes", 16-tile board (MAP + wild T + gold anchor E ordinary tile + frozen R 2.4s), demo chain MAP→POND→DREAM→MINT→TIDE (+25/+52/+102/+82/+93) labelled "CHAIN DEMO · PREVIEW", target E with ANCHOR label, stack 16/48, LEVEL "1 · 8 TO LVL 2", all panels + legend + 7-line how-to (incl. "any tile, anywhere" and "DEL clears"), bottom bar "CLICK / TYPE · ENTER SUBMIT · BACKSPACE UNDO · DEL CLEAR · ESC PAUSE" (no "M MUTE" — see §1), no clipping |
| `01-blitz.jpg` | 146,533 B | Score 1,748, chain 12, x8, 00:37, lives 3/3, LEVEL "2 · 4 TO LVL 3", target C (ANCHOR), best TANGLE +306, history MUSIC +239 / REALM +224 / EMBER +241 / TANGLE +306 / NIGHT +243, mid-word "CUR ✓ +47" (anchor C + selected falling U + selected R in row 3, green dictionary check + the word's own payoff — CUR is in the list), row 3 now filled (S O N D R I T) — stack 23/48, 3 tiles mid-fall, frozen L 2.1s, log "MUSIC +239 x8" then "ANCHOR C KEPT" then "ICE COL 8 LOCKED 2.1s" then "REALM +224 x8" then "ANCHOR M KEPT" then "EMBER +241 x8" (the real 6-entry buffer — each word logs ANCHOR then the word line), SCORE 5,000 honestly unchecked, break box "ENDINGS: CURVE +247→E (10) · CURE +135→E (50) · CURL +135→L (76) · CURT +135→T (116)" + "TIP: +points now · (n) = unplayed words possible on the board left after this move." — the menu shows the immediate reward AND the future options together (CURVE 30 base / 247 at x8 / 10 next vs CURT 16 base / 135 at x8 / 116 next: a 112-point sacrifice for 106 more continuations). The ENDINGS list shows up to five named endings (four here — only four CUR completions exist on this board). Right panel fully legible after the round-10 fix: legend "frozen 3s — no new tiles", all 7 how-to lines on one line each incl. "Played words clear tiles, except the anchor." |
| `02-bomb.jpg` | 135,438 B | The live-bomb decision: score 2,671, chain 15, x8, 00:08 red, lives 2/3, LEVEL "3 · 5 TO LVL 4", best RULER +404, preview "CIVIC ✓ +457" (anchor C + I + V + I + the live bomb C, all teal-selected), the bomb C is a red tile with its fuse arc and "1.0" (it spawned at clock 16, so it has been live 8s), the anchor C from RUSTIC is gold-ringed at (3,5), frozen D 0.8s, log "BOMB C ARMED" (00:16) / "RUSTIC +307 x8" (00:17) / "ANCHOR C KEPT" (00:17) / "DEFUSED: RULER +404 x8" (00:20) / "ANCHOR R KEPT" (00:20) / "RACER +220 x8" (00:22) (the real 6-entry pre-submit buffer — RACER's anchor scrolled off), history RUSTIC +307 / RULER +404 / RACER +220 / TIMER +221 / NIGHT +238, stack 15/48, break box "READY: CIVIC +457 — ENTER TO SUBMIT" + "TIP: The lit C bomb is the last letter — ENTER before its 1.0s fuse runs out." — the prospective reward and the deadline are on screen together; submitting defuses the bomb and makes the run total 3,128 with chain 16. Right panel fully legible after the round-10 fix (see blitz row). |
| `03-end.jpg` | 124,573 B | ZEN RUN OVER, score 2,271, TIME ∞, TIME SURVIVED 02:36, LEVEL "7 · 4 TO LVL 8", best NEEDLE +296, longest chain 17, best chain 1,988, 43/38/5 attempts, 88.4%, WHY line in red, NEXT TIME tip, RESTART ZEN/TITLE buttons, Zen row highlighted, history TABLE +216 x8 / YET +48 x8 / EMPTY +224 x7 / DOE +24 x6 / ROUND +130 x5 (the final chain's tail, newest first — not the 17-chain tail), log "RUN OVER" / "LIFE LOST" / "CHAIN RESET" / "SCORE -800" / "BOMB E EXPIRED" (02:36) / "BOMB E ARMED" (02:27) — TABLE scrolled off the 6-line log, as in the real game |

All four are ≤256 KiB, long side 1280, short side 720. Every staged number
is a legal replay through the real scoring function (see §1 staging
fixtures and /tmp/chainfall-replay.mjs): the blitz 12-link chain
ASS→SALT→THIS→SCOUT(double C)→THUS→SEAT→TAN→NIGHT→TANGLE→EMBER→REALM→
MUSIC (clocks 88/84/80/76/72/68/62/55/50/45/40/37, total 1,748); the bomb
run is a 4-link chain (ALERT→TAB→BIT→TENT, 170) broken on a wrong start
(-1 life) plus the 15-link chain COMIC→CART→TEST→TEXT→THAT→TIGHT→TOAST→
TAP→PRESS→SCAN→NIGHT→TIMER→RACER→RULER(defuse)→RUSTIC (2,501, RUSTIC at
clock 17 so the C bomb armed at clock 16 is live 8s at the screenshot),
total 2,671, then CIVIC +457 at clock 8 (link 16, x8) = 3,128; the Zen
best chain is FIST→THAT→TIGHT→TOAST→TAP→PART(double P)→TIP→PAST→TOP→
PAT→TRAP→PET→TOWER→RAVEN→NEEDLE→EMBER→RIVER (1,988), and the other 21
accepted words are fully specified (ANGER→ROB→BAT 51, ADD→DAD→DANCE 99,
ASH→HAD→DOES 65, ABLE→EVEN→NEAR 92, ADORE→EASY→YOU→USER→ROUND→DOE→
EMPTY→YET→TABLE 776), run total 1,988 + 1,083 − the 800-point bomb
penalty (100 x multiplier x8) = 2,271. The cover anchor E is an ordinary
tile (TIDE +93 assumes an ordinary E; a double E would score 98).

## 4. main.ts from a clean copy — dossier byte-identical

```sh
$ rm -rf /tmp/chainfall-clean9 /tmp/chainfall-out18 /tmp/chainfall-out19
$ cp -r <package> /tmp/chainfall-clean9
$ cd /tmp/chainfall-clean9
$ MAKEFUN_OUTPUT_DIR=/tmp/chainfall-out18 node main.ts   # exit 0
$ MAKEFUN_OUTPUT_DIR=/tmp/chainfall-out19 node main.ts   # exit 0
$ sha256sum /tmp/chainfall-out18/dossier.json /tmp/chainfall-out19/dossier.json
DOSSIER BYTE-IDENTICAL
```

dossier.json: 864,806 bytes, sha256
`0fc6cf538dc7718f489a5e36be7562a9695a805dedca4f2fd19db33d83c87d73`
(run on the final 27-file tree, 2026-12-03 ~08:11 WIB; plain `node main.ts`
works — no flag needed on Node 24).
Keys: cover, images, schema, text. Snapshot in the kit check: 27 files
(incl. README/TEST_RESULTS/checklist/tests), 925,458 bytes.

## 5. Kit check — 4 pass, 1 expected fail (transcripts at submit time)

Kit freshly re-downloaded before the check (level 94, bundle_sha256
b667a1b4…, CLI b3b28235f8ae — the site rebuilt the CLI twice during the
build; the level never moved from 94). Note: the site has since rebuilt
the CLI again (8772192208d2, same level 94); the check below ran clean on
this copy, no re-download was needed. Run from inside the unpacked kit
against the final clean copy (2026-12-03 ~08:22 WIB):

```sh
$ node cli/makefun.mjs check --kit . --repo /tmp/chainfall-clean9 --worktree
pass  competition_open    now is between 2026-12-02T19:40:12Z and 2026-12-06T20:00:00Z
pass  snapshot            27 files, 925,458 bytes, within intake caps
pass  license_osi         LICENSE declares SPDX-License-Identifier: MIT, OSI-approved
pass  entrypoint          main.ts at the root selects node22
FAIL  transcripts_present no transcripts were uploaded
skip  transcripts_recorded / thinking_* (no transcript session parsed)
at submission  repo_public / repo_owner / repo_created_after_open /
               commit_in_repo / duplicate_snapshot
```

`transcripts_present` fails only because no bundle exists yet — the bundle is
created at submit time by the parent agent (repo creation + push + bundle +
submit are not builder steps). The vendor file is byte-identical to the kit
starter (`sha256 dc671875…`, verified with `diff`).

## 6. Zero-fail QA (clean-environment simulation)

Fresh copy to an empty temp dir, README commands run exactly as written:

```sh
$ cp -r <package> /tmp/chainfall-clean9 && cd /tmp/chainfall-clean9
$ node tests/unit.mjs            # UNIT: 143 passed, 0 failed (re-run 2026-12-03 ~08:11 WIB)
$ node serve.ts --port 8096 &    # CHAINFALL game/ is on http://localhost:8096
$ curl -s http://127.0.0.1:8096/ # HTTP 200, title "CHAINFALL — Keep your last tile · 2,661 words · 3 modes"
$ CHAINFALL_PORT=8099 CHAINFALL_DEBUG_PORT=9342 node tests/headless.mjs all   # PLAYTEST as in §2, CONSOLE ERRORS: none, FAILED REQUESTS: none
```

Note on the headless run: the driver's default port 8091 was held by
another bounty's server (best-racing-game-20261202-2000, EMBERLINE GP —
a different agent's work, not killed). Since round 10 the driver reads
CHAINFALL_PORT / CHAINFALL_DEBUG_PORT, so the run used ports 8099/9342
with no patched copy and ran all green (PLAYTEST as in §2, CONSOLE
ERRORS: none, FAILED REQUESTS: none). The shipped package's screenshots
are the clean run35 set (§3).

Portability: `grep -rInE "/home/|/tmp/"` over the package returns only
documentation references in comments (game/src/shots.js and
tests/unit.mjs cite /tmp/chainfall-replay.mjs as the replay script) — no
hardcoded absolute path in any shipped code file (the headless driver
discovers Chromium via `$CHROME`, the Playwright cache, or PATH, and uses
a fresh `mkdtemp` profile dir).
Secrets: `grep -rInEi
"api[_-]?key|bearer|password|secret|token|wallet|keypair"` returns nothing.
No-network: `grep -rInE "https?://|wss?://|fetch\(|XMLHttpRequest|WebSocket"`
over `game/` returns nothing; the only `Math.random` hit in `game/` is the
word in a comment in `rng.js` (no call exists). No symlinks in the package.
`game/` is 13 files, all static; `index.html` is 844 B (≤1 MiB). Package:
27 files, 896,207 bytes.

## 7. Mode MAX judge critique rounds (SolAPI gpt-6.1-sol, responses-max)

- **Round 1 — 78/100.** Findings: (1) twist familiar, final tile should
  survive as the next starting tile; (2) screenshots show achievement, not
  choices; (3) dashboard look; (4) cover undersells (6/48 tiles); (5) cover
  demo contradicts the target (ANY vs E); (6) 1,200-word lexicon rejects
  common X-words, X has no follow-up; (7) rescue does not guarantee a
  playable word, 4s is long during a 9s fuse. Plus staged histories were
  internally inconsistent (found by the builder while fixing).
  Fixes (all in the builder's own edits): the ANCHOR mechanic (last tile
  stays, gold ring, pinned-row compaction, CLEAR/UNDO keep it, break clears
  it); blitz shows mid-word "CA", bomb shows "CIVI" ending on the bomb
  (CIVIC); HUD hierarchy (dimmed log/history/how-to, 22px preview, 72px
  target); cover board 16 tiles with anchor E; cover target E + DEMO label;
  lexicon 1,210 words with the 10 X-words chaining into XENON; verified
  rescue word drop (bomb-aware, anchor-aware, 3s trigger); all staged
  histories rewritten as valid chains with formula-exact points.
- **Round 2 — 85/100.** Findings: (1) anchor choice still not fully legible
  — show candidate words with resulting next targets, and one committed word
  leaving its anchor behind; (2) bomb example conflicts with the anchor
  rule — if the bomb is consumed, the last non-bomb letter may be I, not the
  target C; (3) cover TIDE points contradict the scoring schedule
  ((5+10)x5+18 = 93, not 143 — judge right); (4) board/keyboard rules
  underspecified — put the rule on screen in one clear sentence; (5)
  interface may still read as a dashboard; no distinctive visual identity
  beyond a colour-coded arcade HUD; (6) lexicon remains a trust/variety
  risk — expand and document it, or make rejection less punishing; (7)
  rescue guarantee weaker than described — must validate a playable
  selection that includes the ACTUAL bomb tile; (8) screenshots show states,
  not feel or mode differences — Zen and Daily play not demonstrated.
  Fixes (all in the builder's own edits): the ENDINGS line (live completions
  with next targets, bomb-filtered, shortest first); a defused bomb converts
  into a normal anchor tile (CIVIC ends on the bomb C and it becomes the
  anchor); all 20 staged points re-verified against the real scoring
  function (TIDE 143→93, MINT 122→82, RUSTIC 227→307); how-to lines now
  state the bomb-anchor rule and "Any tile can follow any tile; SUBMIT
  clears the word."; lexicon expanded to 1,528 words (full audit of the
  3- and 4-letter buckets against common English, ~316 words added) AND
  invalid words now break the chain but cost no life; rescue test plays the
  rescued word through the real selection path using the actual bomb tile;
  end shot restaged as ZEN (RUN OVER, TIME ∞, TIME SURVIVED 02:36);
  board teal frame + 36px tile letters (density kept deliberately — it is
  the screening asset for screenshot-judged games).
- **Round 3 — 83/100.** The judge verified all 20 staged point values
  against the ordinary-tile timed formula, then found three showcase
  contradictions the builder had missed: (1) the blitz history broke the
  chain at EMBER → DREAM (R → D); (2) the Zen history carried timed-mode
  bonuses and JAZZIER +866 was impossible under the formula in any mode;
  (3) the cover's double-E anchor conflicted with TIDE +93 (a double E
  scores 98). Further findings: (4) ENDINGS shows the mapping but not why
  one ending is better; (5) the 5–8 letter buckets (782 of 1,528 words)
  were unaudited; (6) ENDINGS may automate word-finding and shortest-first
  foregrounds safe 3-letter words; (7) the FIX line is stale while a word
  is correctly being built ("FIX: Start with NEXT LETTER." under "CA");
  (8) "SUBMIT clears the word" is ambiguous about tile consumption, and
  the typed/wild/anchor contract is incomplete; (9) the board looks
  spacious at 16/48 occupancy; (10) the rescue test proves one case, not
  the timing/space boundaries; (11) typed input picks a normal tile over
  a live bomb tile with the same letter (a real bug — KIND_ORDER put
  normal before bomb); (12) the bomb shot stops before the defuse payoff;
  (13) the twist tiles are generic additions, not integrated wordplay;
  (14) no repeat-word policy; (15) modes differ mainly by scheduling, and
  Daily is a menu promise; (16) the visual identity is a palette, not a
  motif; (17) goals/end screen emphasise accounting over the wordplay
  decision; (18) feel is unproven in still images; (19) staging
  verification is weaker than "formula-exact" claims — add fixture-level
  assertions. The builder's own audit, while fixing the three
  contradictions, found two more of the same class: the staged run totals
  (8,462 / 12,040 / 13,742) exceeded the theoretical maximum for their
  chain lengths, and the staged levels/speeds did not match the chain
  lengths — both were rebuilt as legal replays too.
  Fixes (all in the builder's own edits): all four states rebuilt as legal
  replays from the real lexicon + scoring function (full chains listed in
  §3; blitz total 1,748, bomb run total 2,671, Zen best chain 1,988, final
  2,868; levels 2/3/7, speeds 39/43/54; best words JAZZIER +874 Blitz /
  +856 Zen; RULER defuses a bomb for +404, shown in the history and log);
  cover anchor E is now an ordinary tile; ENDINGS now lists the best
  immediate endings first (suffix <= 2, value-ordered: CAKE/CAMP/CASH/
  CAVE/CALM) with a contextual TIP line instead of the stale FIX line;
  how-to lines now state the no-repeats rule, wild typing, and tile
  consumption; invalid break line now reads "not in CHAINFALL's 1,722-word
  dictionary"; lexicon expanded to 1,722 words (147 most-common 5–8 letter
  words + 47 common words — 43 four-letter + 4 five-letter: CLONE, CLOSE,
  CLOTH, CURVE; lengths now 3:314, 4:475, 5:350, 6:280, 7:198, 8:105);
  no-repeats rule implemented (repeat breaks the chain, no life) with a
  unit test; typed input now prefers the live bomb tile when it matches
  the typed letter; staging fixture tests added (71 unit tests total) that
  replay the three chains and assert every staged number. NOT fixed in
  this round (judge's own ranking): board-pressure staging (finding 9 —
  the staged boards stay at 16/15/8 tiles; filling upper rows with landed
  tiles would be physically impossible in a falling-tile game), the
  deeper anchor-consequence demonstration (finding 1/4 — the TIP line and
  value-ordered endings are the implemented step; a two-ending trade-off
  showcase is not staged), the rescue timing/space boundary tests
  (finding 10 — one exercised case plus the bomb-aware path test), and
  Daily's distinct play (finding 15 — Daily stays a date-seeded mode row).
- **Round 4 — 82/100.** The judge verified all listed chains and word
  scores, then found: (1) the central hook remains familiar (Shiritori
  structure + standard arcade modifiers; the bomb-to-anchor conversion is
  the strongest integration but its consequence is not the defining
  moment); (2) the "best word" values contradict both complete Blitz
  replays — blitz best is TANGLE +306, bomb best is RULER +404; JAZZIER
  +874/+856 cannot be the best word of either depicted run (totals fully
  accounted for); fix: use the run's actual bests, or clearly label a
  historical record with provenance; (3) the bomb's clock/fuse conflict
  with RUSTIC's acceptance time — bomb live ~8s before the screenshot
  (clock 16) but RUSTIC accepted at clock 15, so RUSTIC should have used
  it; minimal repair: RUSTIC at 00:17, new C bomb at 00:16, screenshot at
  00:08 / fuse 1.0 (RUSTIC stays +307 since floor(17/5)=floor(15/5)=3);
  (4) ENDINGS still performs the main word-finding task while giving weak
  strategic guidance — the five scores are ordered correctly but the list
  shows finished answers, doesn't explain why E/P/H/M is a better next
  anchor, CAKE and CAVE spend two slots on the same destination E, and
  the suffix limit excludes longer plays; fix: make hints optional/delayed,
  distinguish destination letters, expose continuation quality after tile
  consumption; (5) presentation still reads as a dense instrument panel;
  visual identity generic; "39px/s" is weak player-facing information;
  (6) dictionary remains a fairness risk (a chain reset at ×8 destroys
  momentum even without a life) AND the addition summary contains a
  factual error (CLONE/CLOSE/CLOTH/CURVE have five letters, yet were
  listed among the "47 common 4-letter words"); Q/X/Z coverage is a
  minimum check; (7) the control contract still has a direct conflict and
  an omission — "X clears" conflicts with typing X in TEXT/XENON (the
  judge's direction was wrong — see below — but the docs/code conflict is
  real), the seven how-to lines never explicitly state tiles need not be
  adjacent, "GOLD 2x points" should specify letter points, "locks its
  column" should explain what a frozen column prevents; (8) sparse boards
  undersell pressure, and the builder's physical justification is
  incorrect (tiles land on existing stacks); fix: capture one reachable
  state with uneven, substantially taller stacks; (9) "all four states
  are legal replays" is stronger than the evidence — the Zen total uses an
  unnamed 21-word remainder (1,680 points) that cannot be verified as a
  full replay; rescoring a word sequence does not prove tile identities
  were available, mandatory bombs were respected, or the rendered board
  followed; fix: replay fixture inputs through the actual run controller
  with seeded spawning, tile identities, elapsed time, rejected attempts,
  and hazards; the cover should visibly identify its history as a DEMO;
  (10) goals/end screen reward generic accounting; the 5,000-point target
  is unmet in every screenshot; (11) the three-mode claim adds less
  competitive value than the subtitle suggests; Daily is a date-seeded
  timed mode with no distinctive decision shown; a date seed does not by
  itself prove an identical tile stream across different player actions;
  (12) feel remains weakly evidenced in stills; fix: use one screenshot
  to capture a strong readable action consequence — especially the bomb
  becoming the retained anchor; (13) test coverage leaves boundaries
  unresolved — rescue insufficient-space/frozen-column/short-fuse
  boundaries; the no-repeat policy needs to interact correctly with
  ENDINGS and rescue (no assertion establishes that either excludes
  already-played words); the duplicate-letter bomb typing fix should be
  specifically exercised. Also: +874 is correct for the specified JAZZIER
  arrangement but is not a general theoretical Blitz maximum — with two
  doubled Z tiles and a separate bomb tile the same word would score
  (32+20+40+25)×8+18 = 954; the +18 time bonus requires the full 90
  seconds remaining. Top 3 fixes named: (1) make every screenshot state
  consistent (correct the best-word labels, repair the bomb chronology,
  replace the Zen remainder with a complete controller-driven replay);
  (2) make ending selection the demonstrated strategic hook (show an
  immediate-score versus continuation tradeoff after tile consumption,
  reduce the extent to which ENDINGS supplies the whole answer);
  (3) recompose the screenshots around play and consequence (show one
  legitimately crowded board and a resolved bomb-to-anchor transfer,
  enlarge the central word/anchor relationship, reduce competing HUD
  text). Single biggest screening risk named: the four images still sell
  a busy, conventional word-chain game more strongly than a distinctive
  new wordplay experience.
  Fixes (all in the builder's own edits): best words are now the runs'
  own bests (blitz TANGLE +306, bomb CIVIC +457 after the post-CIVIC
  restaging, end NEEDLE +296 as the max over all 38 words); the JAZZIER
  claim is corrected (874 = one double Z + bomb at clock 90, an
  arrangement, not the max; two doubled Zs + bomb = 954, asserted by a
  unit test); RUSTIC moved to clock 17 and the bomb shot restaged as the
  POST-CIVIC moment (CIVIC +457 at clock 8, run total 3,128, chain 16,
  ex-bomb C is the gold anchor, new word "CA" started, "+457" popup, log
  "CIVIC +457 x8" + "ANCHOR C KEPT"); ENDINGS now carries continuation
  counts (CAKE→E 21, CAMP→P 26, CASH→H 23, CAVE→E 3, CALM→M 21 — the two
  20-point endings separated by their counts); the X-clear bug was real
  but in the opposite direction from the judge's diagnosis: the letter
  branch runs before the switch, so 'x' always typed the letter and the
  clear case was dead code (the docs claimed X clears, but it never did)
  — the clear key is now Delete ("DEL CLEAR", how-to "DELETE clears."),
  and the how-to lines now state "any tile, anywhere", "GOLD 2x doubles
  a letter", and the frozen blurb explains the column lock; the blitz
  board now has a real third stack layer (row 3 S O N D R I T, duplicates
  only, stack 23/48); the Zen remainder is fully specified (four 3-link
  chains 51/99/65/92 + the final 9-link chain 776, total 2,271, all 38
  words distinct, best chain still the 17-link 1,988); the dictionary
  wording is corrected (47 = 43 four-letter + 4 five-letter); ENDINGS and
  rescue now exclude played words — fixing this caught two real bugs (the
  bomb path in spawnRescueWord overwrote the candidate list from the full
  pool, bypassing the exclude; playedWords was stored UPPERCASE while
  withoutPlayed/countFormableFrom compared lowercase, so the ENDINGS
  filter would never have fired in live play — now stored lowercase at
  the source); unit tests grew 71 → 93, including input-key tests, the
  rescue-exclude test, the withoutPlayed/continuation tests (counts
  pinned to the rendered numbers), and the corrected staging fixtures.
  NOT fixed in this round (judge's own ranking): the hook's originality
  (finding 1 — a design question, not a fix), the dense-HUD presentation
  (finding 5 — density kept deliberately as the screening asset), the
  goals/end screen (finding 10), Daily's distinct play (finding 11), the
  rescue timing/space boundary tests (finding 13c — one exercised case
  plus the bomb-aware path test), and the controller-driven replay
  (finding 9 — the Zen remainder is a full word-level replay, not a
  controller-driven one; stated honestly in the R5 prompt).
- **Round 5 — 84/100.** The judge verified all listed chains, word scores,
  totals, levels/speeds, the dictionary buckets (sum 1,722), the 43+4
  correction, the 10 X-ending examples, and JAZZIER 874/954. Findings,
  ordered by cost: (1) the demonstrated word decisions still have an
  obvious winner — in the blitz example CAMP dominates the entire menu (20
  pts, 26 continuations; CAKE 20/21, CASH 19/23, CAVE 19/3, CALM 18/21);
  the bomb example repeats the problem (CAKE has the highest immediate
  value AND the highest continuation count). Neither screenshot shows a
  sacrifice, competing priorities, or a disagreement between immediate
  points and future options. Factual correction: ALL FIVE bomb suggestions
  end in E, not four. Fix: show a real dilemma — a valuable word leaving
  few continuations versus a cheaper word opening several useful
  continuations, with a visible consequence involving space, a bomb, or
  scarce letters. (2) The distinctive hook remains buried inside a
  generic, dense presentation — the continuation numbers are underexplained:
  no on-screen wording defines "(26)" as "26 legal words available after
  playing this ending". The subtitle leads with dictionary size and mode
  count (quantity, not distinction). Fix: make the board, retained anchor,
  and next-word consequence the dominant visual sequence; label counts with
  their meaning; replace the inventory-style subtitle with the actual
  interaction. "Density is a screening asset" is not established by the
  judging criteria. (3) The Zen end screen's history contradicts the
  declared replay — the final accepted chain ends …ROUND → DOE → EMPTY →
  YET → TABLE, so the last five words should be TABLE +216 x8, YET +48 x8,
  EMPTY +224 x7, DOE +24 x6, ROUND +130 x5; instead the shot shows RIVER,
  EMBER, NEEDLE, RAVEN, TOWER (the end of the earlier 17-link chain). Fix:
  derive the end-screen history from the final replay sequence, or label
  it as the best chain. (4) The bomb screenshot shows the aftermath
  without unmistakably explaining the conversion — a normal gold-ringed C,
  a green points popup, and "ANCHOR C KEPT" can follow an ordinary accepted
  word. The log says "DEFUSED" for RULER while the more important CIVIC
  event is logged simply as "CIVIC +457 x8". Both gameplay screenshots
  also use C → CA → CAKE-style suggestions; neither shows a dangerously
  crowded board (stack budgets ~48% and ~23% occupied). Fix: capture a
  readable "BOMB DEFUSED → C ANCHOR" consequence, with a fading bomb
  marker or transfer graphic; give the other gameplay image a different
  anchor, word length, decision, and pressure state. (5) The small
  dictionary remains a central fairness and enjoyment risk — 475
  four-letter words out of roughly 4,000 is a substantial restriction for
  a game built around rapidly finding short continuations; a dictionary
  miss still destroys the multiplier and anchor sequence; this strengthens
  the incentive to follow ENDINGS instead of inventing words
  independently. Fix: expose dictionary membership while composing,
  clearly distinguish a valid English word outside the game's list from
  malformed input where feasible, and prioritize common omissions. (6)
  The played-word replacement fix has a concrete truncation hole —
  fetching eight completions, removing played words, and taking five does
  NOT guarantee the best five unplayed completions; if four of the first
  eight have been played, only four suggestions survive; if all eight have
  been played, the menu can appear empty despite available continuations
  farther down the list. Fix: apply the exclusion before the result limit,
  or continue searching until five unplayed completions are collected; add
  a case where at least four of the initial eight candidates are excluded.
  (7) The progression, objectives, and post-run rewards remain generic —
  both gameplay screenshots have already reached x8; chain 12 and chain
  16 show the same multiplier state; every screenshot leaves SCORE 5,000
  unmet; the end screen emphasizes accounting. Fix: use objectives and
  post-run feedback that describe this game's distinctive decisions (a
  difficult anchor escape, a valuable anchor transfer, a costly ending
  choice); show at least one achieved run-level goal; replace the
  player-facing pixels-per-second readout with information that helps
  someone play. (8) Daily still contains an unsupported competitive
  promise — the entry continues to say "same tiles for everyone that day"
  while the rebuild explicitly acknowledges this has not been verified; a
  date seed and absence of Math.random() do not prove an identical tile
  stream when rescue behavior can consume shared randomness conditionally.
  Fix: remove the identical-tiles guarantee until established, or isolate
  the scheduled tile stream from action-dependent randomness and compare
  runs with different actions. (9) Some penalty and input interactions
  remain underspecified — the written rules do not resolve the overlap
  between an invalid word and skipping an armed bomb: if an invalid
  attempt can reset x8 to x1 without a life penalty before detonation,
  the stated bomb charge can fall from 800 to 100. The click/type
  contract also leaves the pointer interaction with a wildcard incomplete
  ("Takes the letter you type" explains keyboard substitution, but does
  not demonstrate a complete pointer path). Fix: define and verify
  rejection priority with an armed bomb; make the wildcard substitution
  interaction explicit when the tile is selected. (10) The Zen replay
  establishes score accounting more strongly than it establishes the
  terminal event — a Zen run starting with three lives needs two earlier
  life losses to end on the bomb expiry; the five rejected attempts can
  accommodate that (two could be wrong starts, with three soft dictionary
  breaks) but the replay does not identify those rejection events or their
  life consequences. The final E bomb also needs to spawn after TABLE is
  accepted (if it were already armed, TABLE would have to use it; an E
  bomb used as the last tile would convert into an anchor rather than
  expire afterward). Smaller unexplained timestamp: CIVIC is accepted at
  00:08, but "ANCHOR C KEPT" is dated 00:07 — if that entry records a
  later clear/undo action, include that action; if it records retention
  during submission, it should share the submission timestamp. Fix:
  specify the five rejection events, the two prior life losses, and the
  final bomb's spawn time. (11) Rescue reliability remains incompletely
  demonstrated at its hardest boundaries — insufficient space, frozen
  columns, and too little fuse time; finding a suitable word in a
  dictionary is different from placing its missing letters where they can
  land and be used before expiry. Fix: verify those boundary states and
  define the fallback when a rescue cannot become playable in time. The
  source split is a strength (no file-organization penalty). Top 3 fixes
  named: (1) demonstrate a consequential ending choice; (2) make that hook
  dominate the screenshots (label continuation counts, explicitly show
  bomb-to-anchor conversion, replace one repeated CA scene with a different
  pressured decision); (3) repair the remaining state defects (correct
  the Zen history and complete its life/bomb chronology; filter played
  words before limiting ENDINGS results). Single biggest screening risk
  named: the judge recognizes "falling letters + last-letter chain +
  supplied answers" before it recognizes an original wordplay decision.
  Fixes (all in the builder's own edits): the blitz shot is restaged to
  the CU tradeoff — CUBE pays the most (18 points) but leaves an E anchor
  with only 6 continuations, while the cheapest ending CURT (16 points)
  opens a T anchor with 98 (2 points vs 92 continuations); the TIP line
  now defines the counts ("TIP: (n) = words you can play next from that
  anchor."); the subtitle is now "Keep your last tile · 1,722 words ·
  3 modes · 90s"; the end history is the C6 tail (TABLE +216 x8, YET +48
  x8, EMPTY +224 x7, DOE +24 x6, ROUND +130 x5, asserted by a unit-test
  fixture); the CIVIC event is logged as "DEFUSED: CIVIC +457 x8" and the
  real game spawns a red DEFUSED float above the anchor (the ANCHOR clock
  is fixed to 00:08, and the staged log order is fixed — the real game
  logs ANCHOR before the word line); the ✓/✗ dictionary indicator appears
  in the preview once the selection is 3+ letters; findCompletions now
  applies the exclude set BEFORE the result limit (excluding 4 of the top
  5 still returns 5 endings — CUE backfills); the LEVEL metric now shows
  words-to-next-level ("2 · 4 TO LVL 3" etc.); the Daily blurb drops the
  identical-tiles guarantee; the bomb-priority rule is defined and tested
  (an invalid or repeat word with an armed bomb holds the chain; the
  expiry penalty is still the full 800); the wild pointer path is stated
  in how-to line 5 ("click it to pick one"); the five rejected attempts
  are specified (2 wrong starts + 3 invalid words) and the final E bomb
  spawns after TABLE at 02:27 and expires at 02:36 (the third life loss);
  the rescue boundaries are tested (frozen column — all letters land in
  the one open column; full board — spawnRescueWord returns null, tickRun
  retries 3s later). The short-fuse rescue boundary is NOT separately
  tested (stated honestly: the fuse is 9s, the rescue triggers after 3s
  with no playable word, and the dropped letters land in well under 9s).
  Unit tests grew 93 → 108. NOT fixed in this round (judge's own
  ranking): the hook's originality (finding 1 — a design question), the
  dense-HUD presentation (finding 2 — density kept deliberately), the
  goals/end screen (finding 7 — SCORE 5,000 still unmet in every shot),
  and the controller-driven replay (finding 9 in R4 — the Zen remainder
  is a full word-level replay, not a controller-driven one; stated
  honestly in the R6 prompt).
- **Round 6 — 85/100.** The judge verified all replay arithmetic, chain
  links, totals, levels, speeds, dictionary buckets (sum 1,722), accuracy
  (38/43 = 88.4%), the Zen history values (216/48/224/24/130), and the
  bomb causal sequence (RUSTIC at 00:17, bomb spawn at 00:16, CIVIC at
  00:08 with 1s of fuse left, conversion to an ordinary C anchor, CIVIC
  (12+20+25)x8+1 = 457). Findings, ordered by cost: (1) the core still
  risks reading as familiar word chaining with falling tiles and standard
  modifiers — keeping the last physical tile gives the chain a material
  consequence, but unrestricted tile selection makes its location largely
  incidental to word construction; fix: make the consequences of retaining
  and spending particular letters the central visible decision; (2) the
  demonstrated strategic dilemma is real but still weak, and the second
  menu remains dominated — the CU menu has two options on the
  points-versus-continuations frontier (CUBE 18 base / 6 next, CURT 16
  base / 98 next; CULT/CURE/CURL match CURT on points with fewer
  continuations), and sacrificing 16 awarded points to gain 92 possible
  continuations looks attractive when preserving x8 matters so much; the
  bomb menu still has an obvious winner on both measures (CAKE 20 base /
  7 next; CAVE 19/1, CAME 18/1, CAPE 18/1, CANE 16/6). Fix: stage a larger,
  credible immediate reward against a clearly valuable future opportunity,
  display the actual awarded scores, and show a subsequent consequence;
  replace the dominated CA menu. Correction: calling the CU tradeoff "two
  points versus 92 continuations" uses base values — at the displayed
  multiplier the awarded-score difference is 16 points. (3) The dense
  dashboard competes with the game's strongest idea — a judge must absorb
  score, links, multiplier, timer, lives, level, target, records,
  objectives, stack, event log, preview, suggestions, continuation counts,
  legend, instructions, and controls; 12px explanatory text is especially
  vulnerable when screenshots are reduced for comparison; "density is a
  screening asset" is an assertion, not evidence. Fix: give the selected
  word, retained anchor, and consequential alternatives the strongest
  visual hierarchy; put more teaching on the cover and give active
  gameplay more room. (4) The dictionary remains a substantial enjoyment
  and fairness weakness — a live rejection indicator improves feedback but
  does not make a familiar, valid English word playable; a soft break still
  loses the chain and multiplier; "1,722 common English words" does not
  establish a predictable inclusion policy. Fix: expand and systematically
  audit coverage against an explicit vocabulary policy; check common
  omissions, inflections, and consistent treatment of related words;
  separate "not in this dictionary" from "already played". (5) The
  continuation numbers still need a more exact explanation — CUBE→E
  showing 6 while CURE→E shows 27 is coherent if the counts use the
  different boards remaining after those words; "Words you can play next
  from that anchor" does not clearly communicate this distinction; the
  counts also need to exclude played words and reflect consumed tiles, the
  retained tile, and wildcard availability. Fix: use wording such as "(n)
  = unplayed words possible on the board left after this move." Validate
  that meaning directly. (6) No gameplay screenshot demonstrates an armed
  bomb decision — the defuse popup communicates success, but both the bomb
  and its fuse have already disappeared; the screenshot cannot show the
  player choosing to include that bomb before its deadline. Fix: use one
  gameplay screenshot with a live bomb, readable fuse, and a selected valid
  word that visibly includes it. (7) The bomb screenshot still contradicts
  the stated event-log behavior — RUSTIC must have logged "ANCHOR C KEPT
  at 00:17" (every accepted word logs ANCHOR before the word line, and the
  log retains the latest six entries), so the six newest entries after
  CIVIC should be DEFUSED: CIVIC (00:08), ANCHOR C KEPT (00:08), BOMB C
  ARMED (00:16), RUSTIC (00:17), ANCHOR C KEPT (00:17), DEFUSED: RULER
  (00:20); the staged list instead omits RUSTIC's anchor event and retains
  RACER at 00:22. Fix: construct staged logs through the actual
  event-writing and truncation path. (8) The new dictionary indicator is
  absent from both described gameplay selections — CU and CA are two
  letters, and the ✓/✗ appears only at three or more letters. Fix: show a
  complete valid selection in at least one screenshot; if repeats receive
  the same green dictionary check, add a separate repeat warning so green
  does not misleadingly suggest submission eligibility. (9) The suggestion
  system may make the game look more like choosing recommendations than
  finding words — five named answers, ordered by value with future-option
  counts, perform a considerable part of the player's search; because
  suggestions only extend the selection by up to two letters, they also
  emphasize near completions while potentially omitting much more
  rewarding longer words. Fix: make the player's contribution evident;
  label the list as short completions rather than implying it contains the
  best possible moves overall. (10) Bomb exceptions add complexity and
  leave a potentially awkward incentive — invalid or repeated submissions
  normally break the chain, but hold it during a bomb; a wrong start still
  costs a life and can let the player buy an escape; that is a defined rule
  rather than the former free exploit, but it can encourage intentional
  errors to protect score. The outline also does not establish whether
  multiple bombs can be armed simultaneously. Fix: make the armed-bomb
  state explicitly say what the next word must include; verify the paid
  escape is an intended, balanced choice; define a single-active-bomb
  policy or clear rules for multiple bombs. (11) The hardest rescue timing
  claim remains unproved — a nine-second fuse with a rescue triggered after
  three seconds leaves six seconds even when unplayability begins
  immediately; "the letters land in well under nine seconds" does not
  establish that they arrive in time; if the board becomes unplayable after
  the fuse has already aged, less time remains. Fix: test against the
  actual remaining fuse, including fall time and selection time; describe
  rescue as assistance rather than a guarantee unless it can meet that
  guarantee. (12) Progression and objectives remain generic and poorly
  demonstrated — words-to-next-level is better than pixels per second, but
  it still amounts to "play more words, make the game faster"; all three
  substantive runs show the same completed chain/twist objectives and the
  same unmet 5,000-point target. Fix: use objectives that encourage
  different word decisions and show progress toward them; establish that
  the score target is sensibly calibrated for each mode. (13) The modes
  add limited visible originality, and Daily's replacement wording feels
  unfinished — Blitz and Zen are conventional score-attack and survival
  variants; a date seed alone does not demonstrate a compelling Daily
  challenge; "The tile stream is not verified identical across different
  play" removes the unsupported promise but exposes an implementation
  uncertainty in player-facing text; the global "90s" subtitle becomes
  ambiguous with Zen selected. Fix: describe the precise Daily feature
  that is guaranteed; give it a distinct challenge objective; make the
  duration subtitle respond to the selected mode. (14) The end screen is
  accurate but still offers generic feedback — "Use the bomb within nine
  seconds" largely repeats the rule after failure; it offers little insight
  into a better word decision. Fix: where supported by the actual final
  board, show a missed legal word using the bomb or identify the decision
  that trapped the run. (15) Feel and polish receive limited credit from
  this evidence — a popup, falling tiles, countdowns, and a synth-audio
  module suggest feedback exists, but they do not establish satisfying
  timing, responsive selection, clear wildcard picking, or smooth recovery
  from mistakes. The source organization earns full credit; the pending
  transcript bundle is a submission prerequisite, separate from the game's
  comparative design score. Two numerical qualifications: the JAZZIER test
  totals 874/954 require the full conditions (one/two doubled Zs, a
  25-point bomb bonus, x8, an 18-point time bonus) when cited. Top 3 fixes
  named: (1) make the word-choice tradeoff the visual centerpiece (actual
  awarded scores, a consequential alternative, understandable differences
  in the resulting board; replace the dominated CA menu); (2) rebuild the
  four-shot evidence (show a live bomb decision and a complete selected
  word with eligibility feedback; generate logs through the real event
  buffer; give the anchor and choices more visual space); (3) improve
  dictionary trust (expand common-word coverage, establish a consistent
  inclusion policy, distinguish dictionary misses from repeats before
  submission). Single biggest screening risk named: a judge's first
  impression remains "a busy falling-letter word-chain game" while a rival
  communicates a fresh wordplay decision immediately.
  Fixes (all in the builder's own edits): the blitz selection is restaged
  to "CUR" (anchor C + falling U + the R in row 3) — the menu is now
  CURVE→E (6) · CURE→E (27) · CURL→L (51) · CURT→T (98), and the tradeoff
  is 112 awarded points at x8 (CURVE 247 vs CURT 135) for 92 more
  continuations, with the green ✓ showing after the preview (CUR is in the
  list); the TIP line now reads "TIP: (n) = unplayed words possible on the
  board left after this move."; the bomb log is corrected to the real
  6-entry buffer (RUSTIC's "ANCHOR C KEPT" at 00:17 replaces RACER) and
  the blitz log likewise (REALM's "ANCHOR M KEPT" at 00:40 replaces
  TANGLE), both pinned by fixture tests that apply the shots and assert the
  exact buffers; the subtitle drops "· 90s" ("Keep your last tile ·
  1,722 words · 3 modes" — mode-agnostic, so it is no longer ambiguous
  with Zen selected) and the Daily blurb is now "Seeded by UTC date. One
  seed a day." (the identical-stream caveat stays in the docs, not the UI);
  the single-active-bomb policy is verified and tested (the twist roll
  returns 'normal' while a bomb is live — only one bomb is ever armed);
  the JAZZIER totals are cited with all four conditions. NOT fixed in this
  round (judge's own ranking): a live-bomb decision shot (finding 6 — the
  bomb shot still shows the post-defuse aftermath; staging a live bomb
  with a readable fuse and a selected word including it would need a fifth
  screenshot, and the bounty allows at most 4); the dense-HUD presentation
  (finding 3 — density kept deliberately); the dictionary expansion (finding
  4 — no new words added; the ✓/✗ indicator and the soft-break rule are
  the implemented mitigations); the rescue remaining-fuse timing test
  (finding 11 — the frozen/full-board boundaries are tested, the fuse-age
  timing is not); the generic objectives/end screen (findings 12/14);
  Daily's distinct challenge (finding 13 — the blurb is now accurate but
  Daily still has no distinct objective shown). Unit tests grew 108 → 113.
- **Round 7 — 86/100.** The judge verified all replay arithmetic, chain
  links, totals, levels, speeds (with a rounding qualification — the exact
  Blitz level-2 speed is 38.5, not 39), dictionary buckets (sum 1,722 at
  the time), accuracy (38/43 = 88.4%), the Zen history values
  (216/48/224/24/130), the CUR calculations (CURVE base 30, CURE/CURL/CURT
  base 16; at x8 with +7 time bonus that is 247 vs 135; the 112-point
  sacrifice is correct), and both JAZZIER arrangements (874/954 with the
  full conditions). Findings, ordered by cost: (1) the physical anchor
  still does too little to establish an original core — keeping the actual
  last tile is clear as a rule, but its strategic distinction from keeping
  the last *letter* remains weak; with unrestricted selection, most
  decisions concern letter inventory, word endings, and chain preservation;
  fix: show a consequential choice between retaining two physical tiles,
  ideally even two bearing the same letter, where their modifier or column
  changes the next turn; explaining the rule more emphatically will not
  close the gap; (2) the dictionary remains the largest gameplay fairness
  risk — a 1,722-word vocabulary is a substantial restriction, and the
  missing four-letter words are particularly damaging because short words
  are essential escape routes under a timer and chain constraint; losing an
  established multiplier is a meaningful penalty despite losing no life;
  the green check still appears on a repeated word; fix: expand the
  vocabulary, state an inclusion policy covering ordinary inflections,
  plurals, and exclusions, give repeats a distinct live warning, and make
  a completed preview communicate whether the word can actually be
  submitted, including the bomb requirement; (3) the improved strategic
  dilemma is still insufficiently expressed on screen — the ENDINGS line
  shows only future-option counts, not the +247 vs +135 payouts; moreover,
  98 continuations are not automatically worth more than six (the counts
  measure branching, not expected future score, achievable chain length,
  or survival probability); fix: display both immediate reward and future
  options, and stage a board where the cheaper ending preserves a clearly
  valuable subsequent play; (4) the recommendation system performs a large
  part of the word search — named answers, ordered by immediate value and
  annotated with future options, let the player outsource both completion
  and part of the strategic evaluation; the suffix limit also creates a
  misleading boundary ("best endings" means best within a short completion
  window); a valid current prefix such as CUR is itself another submission
  option, yet its payoff and resulting R-anchor prospects are absent from
  the comparison; fix: offer strategic feedback after the player forms a
  candidate, or make named completions an explicit hint action; (5) the
  dashboard still gives too many elements similar visual importance, and
  12px text becomes ~6px at half-width presentation — the long TIP
  sentence is especially vulnerable; "no clipping" does not establish
  comfortable reading; fix: give the current word, retained anchor, and
  immediate-versus-future choice the strongest hierarchy, reduce repeated
  information, check the images at screening size; (6) the visual identity
  remains familiar (teal framing, dark panels, Scrabble-style letters, gold
  bonuses, cyan wildcards, red bombs, ice-blue locks resemble established
  arcade conventions); fix: develop a visual treatment around the retained
  tile and the chain it creates; (7) the bomb screenshot still demonstrates
  aftermath rather than the decision — the DEFUSED float, score popup,
  converted anchor, and log communicate a successful outcome, but not the
  live fuse, the mandatory tile, or how the player combines that tile with
  the existing anchor; the claim that this requires a fifth screenshot is
  unconvincing — the existing bomb screenshot can be replaced with a
  pre-submit CIVIC selection showing the old C anchor, the armed C, the
  remaining fuse, and the prospective reward; the unchanged CA menu is also
  strategically weak (all five options leave E, CAKE wins on both displayed
  measures); (8) feel still receives limited evidential credit — the
  screenshots establish selection states but not responsive picking, stable
  typing while tiles move, a comfortable wildcard picker, or smooth
  recovery; the complete Zen word replay does not establish that the actual
  controller, spawning, tile identities, and intervening hazards produce
  that run; fix: extend controller-level verification around moving-tile
  selection, duplicate-letter choice, wildcard input, and error recovery;
  in particular, demonstrate that the falling U selected in the Blitz
  screenshot can be selected through ordinary input in that state; (9) the
  short-fuse rescue guarantee remains unresolved — a rescue triggered after
  three seconds leaves at most six seconds of a fresh nine-second fuse,
  and later detection, unavailable space, or retries can reduce that
  further; the frozen-column and full-board tests do not establish this
  deadline; a useful qualification: if rescue tiles are selectable before
  landing, landing time may not be the relevant boundary — that needs
  verification through the actual input path; (10) bomb exceptions increase
  rule complexity while their balance remains unproved — the best response
  can involve deliberately entering a wrong word to buy an escape; fix:
  make the available bomb responses legible and verify their consequences
  in a concrete scenario; (11) progression and objectives remain generic
  and poorly demonstrated; fix: introduce an objective that rewards the
  anchor mechanic and show meaningful progress; calibrate objectives by
  mode; (12) the modes provide breadth without much visible differentiation
  (Blitz is a timed score attack, Zen removes the timer, Daily supplies a
  date seed; no distinct Daily objective); the absence of a
  controller-driven replay remains an evidence gap for stronger
  reproducibility claims; (13) the end screen records the failure more
  effectively than it teaches recovery — "Use it within nine seconds"
  repeats the rule without identifying whether the player missed a playable
  word, waited too long, or lacked usable letters; fix: provide a concrete
  missed opportunity or timing diagnosis where the recorded state supports
  it. Two corrections to the builder's own account (not the staged shots):
  the round-6 finding-6 rebuttal had an incorrect bomb chronology — RUSTIC
  at 00:17 cannot use a bomb that spawns at 00:16; the coherent sequence
  is RULER defuses the previous bomb at 00:20 and leaves R, RUSTIC uses
  that anchor and leaves C at 00:17, the new C bomb spawns at 00:16, CIVIC
  uses the existing C anchor and ends on the bomb C at 00:08; and the "at
  the screenshot (clock 8)" wording was stale — the final screenshot was
  at 00:07, after defusal, and a 1.0s fuse belongs to the pre-defuse state
  at 00:08. Also: the abbreviated test examples (CAT=12, Double TIDE=39,
  TIDE+bomb=89) needed their clocks, multipliers, and doubled-letter
  arrangements to be auditable; and the headless summary omitted how
  target O is re-established after the GTST reset (an intervening accepted
  word, `prewrong2`, establishes it — a trace omission, not a controller
  bug). The source split remains a strength. Single biggest screening risk
  named: immediate classification as "Shiritori with falling Scrabble
  tiles." Top 3 fixes named: (1) make the physical anchor consequential
  and show the choice — put immediate points and future options together
  in the visible comparison; (2) expand the dictionary and complete live
  eligibility feedback; (3) rework the screenshot hierarchy and replace the
  bomb aftermath shot — enlarge the signature decision, reduce competing
  text, show a live armed bomb in a ready-to-submit word.
  Fixes (all in the builder's own edits): the ENDINGS line now shows the
  awarded points next to the continuation counts (CURVE +247→E (9) ·
  CURE +135→E (34) · CURL +135→L (69) · CURT +135→T (103)) with the TIP
  line defining both numbers ("TIP: +points now · (n) = unplayed words
  possible on the board left after this move."); a complete word with no
  longer ending shows its payoff as READY ("READY: CIVIC +457 — ENTER TO
  SUBMIT"); the bomb shot is restaged as the pre-submit CIVIC decision
  (live bomb C, fuse 1.0s, anchor C from RUSTIC, score 2,671, chain 15,
  best RULER +404, stack 15/48, pre-submit log); the lexicon expands by
  284 common 4-letter words (1,722 → 2,006; the 4-letter bucket 475 →
  759) after an audit of 701 common candidates, with a published inclusion
  policy in README.md; a repeat word now gains an amber REPEAT tag after
  its green check; the bomb chronology, the speed rounding (38.5, not 39),
  the scoring-example conditions, and the headless target-O trace are all
  corrected in the docs. NOT fixed in this round (judge's own ranking):
  the anchor's deeper consequentiality (finding 1 — a design question:
  retaining two physical tiles with different modifiers/columns is not a
  mechanic the game currently has); the dense-HUD presentation (finding 5
  — density kept deliberately); the visual identity (finding 6); the
  recommendation system's scope (finding 4 — the list is still five named
  answers; CUR itself is still not listed with its +47 payoff); the
  controller-level verification gap (finding 8 — the Zen replay is a full
  word-level replay, not a controller-driven one); the rescue short-fuse
  timing test (finding 9 — still untested, stated honestly); the generic
  objectives/end screen (findings 11/13); Daily's distinct challenge
  (finding 12); the bomb-escape balance (finding 10). Unit tests grew
  113 → 130.
- **Round 8 — 87/100.** The judge verified all replay arithmetic, chain
  links, totals, levels, speeds (Blitz 38.5, Bomb 43, Zen 54), the bomb
  chronology (RULER 00:20 → RUSTIC 00:17 → new bomb 00:16 → CIVIC selected
  at 00:08; 8 elapsed seconds leave 1.0s of a 9s fuse), the Zen bookkeeping
  (38 accepted, 5 rejected, 3 life losses, 38/43 = 88.4%), the cover demo,
  the scoring examples (CAT 12, Double TIDE 39, TIDE+bomb 89, JAZZIER
  874/954 with the full conditions), and the lexicon totals (buckets sum
  to 2,006; 1,722+284 = 2,006; 475+284 = 759). Findings, ordered by cost:
  (1) the physical anchor is understandable, but its distinctive gameplay
  value remains weak — the visible decisions still mainly concern available
  letters, word endings, and preserving a multiplier; pinned-row compaction
  could create a meaningful spatial distinction, but no screenshot
  demonstrates its benefit or cost; fix: show a decision where retaining
  one physical tile changes the next turn in a way that retaining its
  letter alone would not; if the existing mechanics cannot produce that
  example, this requires a focused mechanic change rather than stronger
  wording; (2) the recommendation system still supplies too much of the
  wordplay — named answers, ordered by immediate reward, with future-option
  counts, demonstrate a capable solver but weaken the evidence that finding
  and evaluating words is itself engaging; fix: make named completions an
  optional hint, or reveal comparative information for words the player
  proposes; (3) dictionary fairness is improved, not fixed — a 2,006-word
  list remains a restrictive authority, especially with chaining, no
  repeats, and a fuse; a published inclusion policy does not establish
  coverage, nor prove that the stated plurals and inflections are
  consistently included; calling rejection a "soft break" understates its
  cost (losing an established multiplier can matter substantially even
  without losing a life); fix: expand and systematically audit the lexicon,
  including inflection consistency, or make unsupported words cost time or
  an attempt without destroying the chain; (4) screenshot density still
  threatens the actual judging surface — at half-width display, 12px text
  becomes ~6px and the 14px TIP ~7px; the most important new evidence (the
  payout/continuation dilemma) sits inside the text most vulnerable to
  reduction; "dense HUD" is useful only while the judge can comfortably
  distinguish the hierarchy and read the decisive information; fix: give
  the current word, next anchor, and immediate decision substantially more
  space, reduce the simultaneous prominence of objectives, logs, history,
  legends, and instructions, verify the four images at realistic reduced
  display size; (5) the visual identity remains conventional (dark panels,
  teal borders, Scrabble-style values, gold bonuses, cyan wildcards, red
  bombs, ice-blue locks); fix: develop one visual treatment directly tied
  to the retained anchor and its consequences; (6) the strategic comparison
  is still incomplete — CUR is already valid, yet its +47 and resulting
  R-anchor prospects are absent; the suffix limit and maximum number of
  suggestions mean ENDINGS is not a complete account of available plays;
  the counts are branching counts, not survival or achievable score, and
  nine accessible words can be more useful than 103 obscure ones; fix:
  always include "submit current word," label suggestions as a limited set,
  describe counts as legal next words on the remaining board; (7) the
  documented keyboard controls contain an unresolved M conflict — "TYPE"
  and "M MUTE" compete for a letter required by ordinary words; the outline
  explains that X now types correctly but does not explain how M remains
  available during play; fix: use a modifier for mute, or scope the
  shortcut to a context where it cannot consume letter input, and verify
  typing words containing M through the real input handler; (8) dictionary
  membership is still too easily mistaken for submission eligibility — the
  green check can accompany a repeat, the REPEAT tag disappears when it
  does not fit, and a selected dictionary word that omits an armed bomb has
  no separate eligibility indicator; fix: reserve space for an
  always-visible submission status (READY, REPEAT, BOMB REQUIRED); (9) the
  bomb exception matrix is complicated, and deliberate failure remains a
  questionable strategy — if expiry would cost that life anyway,
  intentionally entering a wrong start can avoid a large score penalty,
  which rewards knowledge of an exception rather than word construction;
  fix: give abandoning a bomb an explicit, consistently priced action, or
  remove the rejection-based escape; (10) the short-fuse rescue guarantee
  is still unproved at its critical boundary — frozen-column and full-board
  tests do not establish that rescue becomes actionable before a 9s fuse
  expires under late detection, insufficient usable space, retries, or
  actual selection restrictions; whether falling rescue tiles are
  selectable matters directly; fix: test the real controller across fuse
  ages, capacity limits, locks, and retries; (11) feel and controller
  reachability still receive limited evidence — the live-controller trace
  is meaningful evidence of basic functionality but does not establish
  comfortable wildcard interaction, stable selection while tiles move,
  pointer accuracy, or smooth error recovery; the legal word-level replays
  do not prove that the staged inventories, hazards, timing, and tile
  identities arise through an actual seeded run; fix: add a deterministic
  controller replay that preserves tile identities; (12) progression and
  objectives remain generic and weakly demonstrated — after x8, further
  links have no visible multiplier progression; fix: replace at least one
  objective with an anchor-specific achievement and calibrate it by mode;
  (13) the three modes provide more breadth than differentiation — Daily
  has no distinctive objective shown, and a date seed alone does not
  establish equivalent challenges across different input timing and
  random-number consumption; fix: give Daily a fixed starting puzzle or
  explicit anchor objective; (14) the end screen diagnoses the event, not
  the recoverable mistake — it does not tell the player whether a playable
  escape existed, whether they overlooked it, or whether the board lacked
  usable letters; fix: record the last actionable situation and offer a
  specific recovery lesson when justified; (15) the bomb screenshot now
  proves the live situation, but only a narrow part of the hook — CIVIC
  starts and ends with C, so the next-letter transition is invisible, and
  with the answer already fully selected and READY, the immediate action is
  simply to press Enter; fix: if practical, stage a legal bomb word whose
  starting and ending letters differ, and show the predicted retained tile
  or next target; (16) the cover spends valuable attention advertising
  inventory rather than distinction — "2,006 words · 3 modes" foregrounds
  a restricted dictionary and conventional breadth, and "Keep your last
  tile" explains a rule without explaining why it creates a compelling
  decision; fix: make the hero message and demo communicate the anchor
  decision itself; (17) minor evidence inconsistencies — two definite
  errors in the lexicon audit narrative, plus a date mismatch (the run22
  report is dated December 3, 2026, while the session is dated December 2,
  2026). The source split earns no organization penalty. The transcript
  check is still an unresolved submission gate (deferring bundle generation
  is legitimate; the final bundle must resolve transcripts_present).
  Single biggest screening risk named: insufficient originality at first
  glance — a rival with one distinctive word interaction, immediately
  understandable from its screenshots, can beat this much more extensively
  documented package. Top 3 fixes named: (1) make physical tile retention
  produce a distinctive next-turn consequence, and demonstrate it in a
  screenshot; (2) rework the decision display around player discovery
  (optional named answers, the current word's payoff, clear next-anchor
  consequences, readable hierarchy at reduced size); (3) resolve dictionary
  fairness and submission clarity (broader audited coverage, a less
  destructive response to unsupported words, an always-visible eligibility
  status).
  Corrections to the judge's two "definite errors" (verified by the
  builder): (a) 287 missing candidates minus two exclusions is 284, not
  285, because "flex" appears TWICE in the 287-entry missing list (a
  duplicate in the audit's candidate list) — 287 raw − 1 duplicate − 2
  exclusions ("drea", "docs") = 284, and 1,722 + 284 = 2,006 is confirmed
  by WORDS.length; the judge's arithmetic missed the duplicate. (b) CLEAR,
  CLICK, and COACH ARE five-letter words, and the README wrongly cited
  them as examples of the 284 four-letter additions — they are NOT in the
  lexicon and were NOT among the additions; the README examples are now
  four-letter words only (BALL, BEAR, BLUE, BOAT, CARD, BORN, BOTH,
  CENT…). Timestamp note: the VM clock runs UTC; all times in this file
  are WIB (UTC+7), so a VM timestamp of Dec 2 23:37 UTC is Dec 3 06:37
  WIB. Earlier round records wrote the VM's UTC hour as if it were WIB
  (e.g. run22 was recorded as "~23:37 WIB" but is "~06:37 WIB"); the
  current-state sections (§§1–6) now use the correct WIB hours, and the
  older round records keep their "~" times as recorded.
  Fixes (all in the builder's own edits): the M/P/R scoping is fixed and
  tested — during play, 'm'/'p'/'r' type their letters (the letter branch
  consumes them first) and 'Escape' pauses; 'm' mutes from the title
  screen, 'p' resumes from pause, 'r' restarts from the end screen; writing
  the test caught that the letter branch's `return false` made P/R/M
  unreachable on EVERY screen, so it now falls through to the switch
  off-play; the bottom bar no longer advertises "M MUTE" during play (mute
  in play is the SOUND button); the README key table and the lexicon
  examples are corrected. NOT fixed in this round (judge's own ranking):
  the anchor's deeper consequentiality (finding 1 — a mechanic change),
  the recommendation system's scope (finding 2), the dictionary scale
  (finding 3 — 2,006 words, still restrictive; CLEAR/CLICK/COACH remain
  unadded 5-letter gaps), the dense-HUD presentation (finding 4), the
  visual identity (finding 5), CUR's +47 in the comparison (finding 6),
  the REPEAT tag's fit limit and the bomb-eligibility indicator (finding
  8), the bomb-escape balance (finding 9), the rescue short-fuse timing
  test (finding 10), the controller-driven replay (finding 11), the generic
  objectives/end screen (findings 12/14), Daily's distinct challenge
  (finding 13), the CIVIC same-letter transition (finding 15), the cover's
  inventory-first subtitle (finding 16). Unit tests grew 130 → 137.
- **Round 9 — 87/100 (unchanged from R8).** The judge verified all replay
  arithmetic, chain links, totals, levels, speeds, dictionary buckets
  (sum 2,006), accuracy (38/43 = 88.4%), the Zen history values
  (216/48/224/24/130), the CUR calculations (CURVE base 30, CURE/CURL/CURT
  base 16; at x8 with +7 time bonus that is 247 vs 135; the 112-point
  sacrifice is correct), and both JAZZIER arrangements (874/954 with the
  full conditions). It withdrew its lexicon-arithmetic objection (287 raw
  − 1 duplicate "flex" − 2 exclusions = 284 is correct) and removed the
  M-control finding (consuming letters during play and allowing shortcuts
  off-play is logically consistent, including the corrected fall-through).
  One scoring condition must stay explicit: TIDE+bomb = 89 requires the
  doubled I, x2 multiplier, and 37-second clock; ordinary TIDE with a
  bomb at x2 and 37s would score 87. Findings, ordered by cost: (1) the
  physical anchor still lacks a demonstrated reason to exist beyond
  enforcing the next letter; the "soft break" also weakens commitment
  (a deliberate dictionary miss can release the anchor without losing a
  life or existing score); (2) ENDINGS still performs too much of the
  word construction — named legal completions, rewards, and branching
  counts demonstrate a capable assistant more than satisfying word
  discovery; (3) the dictionary remains a substantial fairness problem —
  CLEAR, CLICK, and COACH are ordinary words a player can reasonably
  expect to work; (4) the screenshot hierarchy still hides the most
  important evidence in small text (objectives, logs, controls, history,
  modes, legend, and strategic explanation compete for visual weight);
  (5) the strategic display is selective but presents highly precise
  numbers — CUR is already playable for +47, yet its payoff and resulting
  R prospects disappear behind the completion menu; the counts are
  branching counts, not survival or achievable score; (6) dictionary
  membership and submission eligibility remain visually conflated — a
  green check can accompany a repeat, the repeat warning can disappear
  when space runs out, and a dictionary-valid word omitting the armed
  bomb lacks a persistent eligibility warning; (7) the visual identity
  remains conventional; (8) the bomb rules remain an exception-heavy
  strategy system; (9) the nine-second rescue boundary remains unproved;
  (10) the evidence supports basic functionality more strongly than
  comfortable play; (11) the bomb screenshot still demonstrates execution
  more than a decision (CIVIC fully selected, READY, C→C hides the
  next-letter transition); (12) progression remains generic after the
  multiplier cap; (13) the cover advertises inventory before appeal
  ("2,006 words · 3 modes" emphasizes a restricted vocabulary);
  (14) the end screen identifies the event but does not diagnose the
  missed decision; (15) the modes provide breadth without much
  demonstrated differentiation; (16) the verification workflow has a small
  reproducibility weakness — the hardcoded CDP port required a patched
  driver for a rerun. Verdict: **the ceiling is principally
  architectural** — reaching 95 requires stronger player-owned wordplay
  and a consequential physical anchor; the fixable items alone will not
  establish a fresh central mechanic. Architectural qualification: the
  assertion that a meaningful same-letter tile choice necessarily
  requires an entirely new mechanic is too strong — clickable tile
  identities and existing modifiers already provide possible
  ingredients; what remains unestablished is whether selecting a
  different same-letter ending tile produces a meaningful retained
  consequence. Single biggest screening risk named: immediate
  classification as a familiar word-chain game with bonuses and an
  answer menu. Top 3 fixes named: (1) make the retained physical tile
  create a consequential next-turn choice; (2) return word discovery to
  the player (optional named completions, always show the current word's
  payoff); (3) expand and audit the dictionary.
  Fixes (all in the builder's own edits, round-10 fix round): the
  5-letter bucket was audited against 980 common candidates and 655 gaps
  were filled (lexicon 2,006 → 2,661; CLEAR, CLICK, COACH now in;
  excluded FAGOT/GOTTA/DUTCH/LATIN/MULTI); the preview now shows the
  current word's own payoff (CUR ✓ +47, CIVIC ✓ +457) and !BOMB instead
  of a payoff when a live bomb is armed and not in the selection
  (implemented in render.js; vision-verified by the finisher's probe
  after the R10 prompt was written — see §1); the headless driver now
  reads CHAINFALL_PORT / CHAINFALL_DEBUG_PORT; the TIDE+bomb conditions
  are explicit in code comments; and a real game bug was found and fixed
  — rejected words left their tiles permanently selected (clearSelection
  helper in state.js, 4 call sites, unit-tested). The continuation
  counts moved to 10/50/76/116 (tradeoff now 112 points for 106 more
  continuations). NOT fixed in this round (judge's own ranking): the
  anchor's deeper consequentiality (finding 1 — a mechanic change), the
  recommendation system's scope (finding 2 — the list is still five
  named answers), the dense-HUD presentation (finding 4), the visual
  identity (finding 7), the bomb-escape balance (finding 8), the rescue
  short-fuse timing test (finding 9), the controller-driven replay
  (finding 10), the CIVIC same-letter transition (finding 11), the
  generic objectives/end screen (findings 12/14), Daily's distinct
  challenge (finding 15), the cover's inventory-first subtitle
  (finding 13). PARTLY fixed: the current-word payoff (finding 5 — CUR's
  +47 is shown; its R-anchor prospects are not), the eligibility
  indicators (finding 6 — !BOMB implemented and now vision-verified; the
  REPEAT fit limit and the missing always-visible status remain), the
  dictionary (finding 3 — 5-letter audit done; the 6–8 letter buckets
  were never systematically audited). Unit tests grew 137 → 143.
- **Round 10 — 88/100.** The judge re-verified all staged arithmetic
  (lexicon buckets sum to 2,661; the increase from 2,006 is exactly 655;
  blitz 1,748; bomb 2,671 pre-CIVIC / 3,128 after; Zen 2,271; levels and
  speeds 2/38.5, 3/43, 7/54; cover demo 25/52/102/82/93; CAT 12, doubled-I
  TIDE 39, doubled-I TIDE+bomb 89, ordinary TIDE+bomb 87, JAZZIER
  874/954 — all consistent) and credited the round-10 fixes (dictionary
  coverage, current-word payoff, the deselect bug fix). Findings, ordered
  by cost: (1) the physical anchor still does not demonstrate a
  consequential retention choice — no screenshot compares two same-letter
  ending tiles whose different modifiers or positions produce
  meaningfully different next turns; the deliberate invalid-word escape
  also weakens commitment; (2) ENDINGS still makes the game look better
  at finding words than the player — showing CUR ✓ +47 closes the
  "current word invisible" complaint but not the answer-supply problem;
  (3) the visual hierarchy makes the distinctive decision harder to read
  than conventional statistics — and the reported HOW TO PLAY clipping
  is a concrete remaining defect (text explaining column freezing and
  accepted-word removal runs off the panel in two screenshots); give the
  current word, retained tile, and next-turn consequence a larger,
  clearer area and wrap the rules; (4) dictionary fairness improves
  substantially, but the stated vocabulary promise remains insufficiently
  supported beyond the audits — especially six through eight letters and
  the promised plurals and inflections; (5) submission eligibility still
  lacks an unconditional, readable status — the implemented !BOMB earns
  credit as a code change but, with no rendered example in the prompt,
  no screenshot evidence credit; the fit-dependent REPEAT tag leaves a
  consequential warning conditional on space; (6) the strategic
  comparison remains selective — CUR's +47 is now visible, but its
  resulting R target and R continuation count are still not presented,
  and the ENDINGS scope (suffix/result limits) has no equally visible
  statement; (7) the visual identity still comes mostly from familiar
  dashboard and tile conventions; (8) bomb strategy still depends on
  exception ordering; (9) the bomb screenshot proves coherent execution
  but offers little evidence of a decision — CIVIC fully selected, READY,
  C→C conceals the transition; (10) the nine-second rescue boundary
  remains unproved; (11) comfortable play remains less established than
  functional correctness (wildcard interaction, crowded-board selection,
  recovery under a short fuse; the 38-word Zen replay verifies
  accounting, not an actual seeded session); (12) progression and rewards
  remain generic after the multiplier cap; (13) the cover still advertises
  inventory before appeal; (14) the end screen reports the event without
  diagnosing the missed opportunity; (15) the modes add breadth more than
  demonstrated variety; (16) the live-playthrough summary contains a
  scoring contradiction — BEE cannot both defuse a bomb and finish at 21
  points; the judge's reconciliation is ordinary BEE +21 followed by
  bomb-defusing EDGE +98 = 119 exactly. Two corrections to the prompt's
  own account: a C→different-letter bomb example does NOT require
  rebuilding the 15-link chain — keep RUSTIC's C anchor, stage COACH
  with a new H bomb as its last tile, and the payoff stays +457 (COACH
  letter sum 12, like CIVIC), total 3,128, leaving the defused H as the
  next anchor and demonstrating C→H (a fully selected COACH would still
  need a visible alternative to close the decision finding); and the
  blitz screenshot lists FOUR ENDINGS entries, so the system should be
  described as showing up to five named endings, not five. Single
  biggest screening risk named: the judge recognizes a complete, polished
  Shiritori-style arcade game before recognizing an original word-game
  decision. Verdict: **the ceiling remains principally architectural.**
  Top 3 fixes named: (1) make retained tile identity consequential;
  (2) return word discovery to the player (optional hints, strategic
  consequences without supplying every answer, keep the current word's
  payoff and next target); (3) make the distinctive decision the dominant
  screenshot evidence (enlarge the word-to-consequence comparison, wrap
  the clipped rules, show alternatives before commitment; a COACH/H-bomb
  restaging can expose the next-letter transition without rebuilding the
  prior chain).
  Fixes (all in the finisher's own edits): the right-panel clipping is
  fixed — the 7 how-to lines are shortened to one wrapped line each
  ("Build 3-8 letter words. No repeats in a run." / "Click or type
  letters; any tile, anywhere." / "ENTER submits. BACKSPACE undoes. DEL
  clears." / "Your last tile stays as ANCHOR for next word." / "? WILD:
  type a letter, or click to pick one." / "! BOMB must be used next — or
  it detonates." / "Played words clear tiles, except the anchor."), the
  FROZEN legend blurb is now "frozen 3s — no new tiles", and legend
  blurbs are fit-capped with fitFont so none can overflow again; the
  BEE/EDGE narrative is corrected in §2 (ordinary BEE +21, bomb-defusing
  EDGE +98 — the trace field w2_defused sits on word2, so the trace data
  was always consistent and only the prose summary was ambiguous); the
  ENDINGS wording is corrected to "up to five named endings" (four shown
  in the blitz shot). Screenshots regenerated (run35) and vision-checked
  by the finisher (blitz + bomb: legend and all 7 how-to lines fully
  legible, CUR ✓ +47, CIVIC ✓ +457, ENDINGS 10/50/76/116); dossier
  re-run byte-identical (864,806 B, sha 0fc6cf53…); kit check re-run
  (4 pass / 1 fail transcripts_present / 14 skipped / 5 at submission).
  NOT fixed in this round (judge's own ranking + task scope): the anchor
  mechanic (finding 1 — a mechanic change, out of scope for this round;
  recorded as the structural ceiling), the ENDINGS answer-supply scope
  (finding 2), the dense-HUD hierarchy beyond the clipping fix
  (finding 3), the dictionary 6–8 letter buckets (finding 4), the
  always-visible submission status (finding 5), the visual identity
  (finding 7), the bomb-exception ordering (finding 8), the COACH/H-bomb
  restage (finding 9 — the judge's exact parameters are recorded above
  as a ready-to-apply staging option for a future round; not applied
  here because a fully selected COACH would still leave the decision
  finding open and the restage needs its fixture tests rebuilt), the
  rescue short-fuse timing test (finding 10), the controller-driven
  replay (finding 11), the generic objectives/end screen (findings
  12/14), Daily's distinct challenge (finding 15), the cover's
  inventory-first subtitle (finding 13). The ≥95 auto-submit gate is NOT
  met (88/100) — the package is paket-siap at 88/100 and waits for the
  council/Ridho decision on the mechanic question.

## 8. Environment

Node v24.22.1. Headless Chromium 159.0.8154.6 via the Playwright cache
(`~/.cache/ms-playwright/chromium-1255/`). SolAPI verified alive 2026-12-03
(R10 critique responses-max HTTP 200, gpt-6.1-sol, 7m46s).
