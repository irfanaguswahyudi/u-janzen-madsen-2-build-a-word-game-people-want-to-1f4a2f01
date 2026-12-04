// CHAINFALL — main.ts (the program that hands the game in).
//
// Node 22, standard library only. It copies this repository's game/ and
// screenshots/ into the output directory (the grader's /output, or
// MAKEFUN_OUTPUT_DIR when run locally) and writes /output/dossier.json with
// buildDossier from the vendored make.fun library.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The dossier is byte-identical across runs: buildDossier reads only the
// files handed in, so re-running on the same tree reproduces it exactly.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// The scorer's caps for this bounty (RULES.txt, "The gate"): the dossier text
// is capped at 160 KiB, at most 4 screenshots of 256 KiB each, game/ holds at
// most 993 files and directories and 48 MiB, and no path under game/ exceeds
// 1,000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

// Walk a directory tree and report every file that breaks a cap, so a local
// run prints all of them instead of stopping at buildDossier's first refusal.
function findCapBreaches(root: string, relBase: string): string[] {
  const breaches: string[] = [];
  let files = 0;
  let bytes = 0;
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      const rel = relative(relBase, path);
      if (Buffer.byteLength(rel, 'utf8') > caps.game_path_max_bytes) {
        breaches.push(`dossier: game/${rel} path is over the 1,000-byte cap`);
      }
      if (entry.isDirectory()) {
        files += 1;
        walk(path);
      } else if (entry.isFile()) {
        files += 1;
        bytes += statSync(path).size;
      } else {
        breaches.push(`dossier: game/${rel} is not a plain file or directory`);
      }
    }
  };
  walk(root);
  if (files > caps.game_max_files) {
    breaches.push(`dossier cap: game/ holds ${files} files and directories, over ${caps.game_max_files}`);
  }
  if (bytes > caps.game_max_bytes) {
    breaches.push(`dossier cap: game/ is ${bytes} bytes, over ${caps.game_max_bytes}`);
  }
  const shotsDir = join(outDir, 'screenshots');
  if (existsSync(shotsDir)) {
    for (const name of readdirSync(shotsDir)) {
      const size = statSync(join(shotsDir, name)).size;
      if (size > caps.screenshots.max_bytes) {
        breaches.push(`dossier cap: screenshots/${name} is ${size} bytes, over ${caps.screenshots.max_bytes}`);
      }
    }
  }
  return breaches;
}

mkdirSync(outDir, { recursive: true });
copyTree(join(here, 'game'), join(outDir, 'game'));
if (existsSync(join(here, 'screenshots'))) {
  copyTree(join(here, 'screenshots'), join(outDir, 'screenshots'));
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const breaches = findCapBreaches(join(outDir, 'game'), outDir);
  console.error(`dossier refused: ${err.message}`);
  for (const line of breaches) console.error(line);
  process.exitCode = 1;
}
