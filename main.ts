// Rimba Rumble — hand-in program.
//
// Copies game/ and screenshots/ into the output directory and writes the
// dossier the make.fun scorer expects, using the kit library vendored at
// vendor/makefun-game.ts. Runs twice with byte-identical output: entries
// are copied in sorted order, no timestamps are recorded anywhere, and the
// dossier itself is deterministic for a fixed input tree.
//
// Usage (outside the grader): MAKEFUN_OUTPUT_DIR=out node main.ts
// The grader sets /output for us; MAKEFUN_OUTPUT_DIR only stands in for it.

import { createHash as makeHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const DOSSIER_LIMITS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

function sha256Hex(bytes: Uint8Array): string {
  return makeHash('sha256').update(bytes).digest('hex');
}

function countTree(root: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  const walk = (dir: string): void => {
    const entries = readdirSorted(dir);
    for (const entry of entries) {
      const full = join(dir, entry);
      const info = statSync(full);
      if (info.isDirectory()) walk(full);
      else if (info.isFile()) {
        files++;
        bytes += info.size;
      }
    }
  };
  walk(root);
  return { files, bytes };
}

function readdirSorted(dir: string): string[] {
  return readdirSync(dir).sort();
}

function main(): void {
  const outDir = resolve(OUTPUT_DIR);
  const gameDir = join(REPO_ROOT, 'game');
  const shotsDir = join(REPO_ROOT, 'screenshots');
  for (const [label, dir] of [
    ['game/', gameDir],
    ['screenshots/', shotsDir],
  ] as const) {
    if (!existsSync(dir) || !statSync(dir).isDirectory()) {
      throw new Error(`missing ${label} directory next to main.ts: ${dir}`);
    }
  }

  if (existsSync(outDir)) rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  // Copy in a fixed order so two runs cannot differ by directory order.
  cpSync(gameDir, join(outDir, 'game'), { recursive: true });
  cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

  const dossierFirst = buildDossier(outDir, DOSSIER_LIMITS);
  const dossierAgain = buildDossier(outDir, DOSSIER_LIMITS);
  if (sha256Hex(dossierFirst) !== sha256Hex(dossierAgain)) {
    throw new Error('dossier is not deterministic across two builds');
  }
  writeFileSync(join(outDir, 'dossier.json'), dossierFirst);

  const game = countTree(join(outDir, 'game'));
  const shots = countTree(join(outDir, 'screenshots'));
  const dossierBytes = readFileSync(join(outDir, 'dossier.json'));
  console.log(`Rimba Rumble handed in to ${outDir}`);
  console.log(`game/: ${game.files} files, ${game.bytes} bytes`);
  console.log(`screenshots/: ${shots.files} files, ${shots.bytes} bytes`);
  console.log(`dossier.json: ${dossierBytes.length} bytes, sha256 ${sha256Hex(dossierBytes)}`);
}

main();
