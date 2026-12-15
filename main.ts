// Double Take — make.fun entry program (Node 22, standard library only).
//
// Hands the game in: copies this repository's game/ and screenshots/ into
// the output directory ($MAKEFUN_OUTPUT_DIR, or /output in the grader),
// byte-verifies every copied file against its source with a sha256
// compare, then writes dossier.json with buildDossier from the vendored
// make.fun game library. Paths resolve from this file's own location,
// never from the process working directory. The output directory itself
// is never deleted — only its contents are cleared, so the run works
// when /output is a mount whose parent is read-only.

import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this competition: at most 4 screenshots of at
// most 256 KiB each, at most 993 entries under game/, 48 MiB of game
// files in all, and no path under game/ longer than 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function sha256(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function listFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...listFiles(full));
    else if (entry.isFile()) found.push(full);
  }
  return found;
}

// Clear the output directory's CONTENTS, never the directory itself:
// in the grader /output is a mount whose parent is read-only, so
// removing the directory would fail with EACCES. The directory is
// created first in case it does not exist yet.
function clearOutputContents(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(dir)) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

function copyTreeVerified(from: string, to: string): number {
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
  let verified = 0;
  for (const src of listFiles(from)) {
    const rel = relative(from, src);
    const dst = join(to, rel);
    if (!existsSync(dst)) throw new Error(`copy missing: ${rel}`);
    if (statSync(src).size !== statSync(dst).size || sha256(src) !== sha256(dst)) {
      throw new Error(`copy differs from source: ${rel}`);
    }
    verified++;
  }
  return verified;
}

// Build the dossier for the copied output and write it as
// dossier.json, returning its sha256 so main() can report the exact
// bytes handed in. A DossierError (a cap exceeded) is reported and
// turned into exit code 1 here, keeping main() a straight-line script.
function writeDossierFile(outDir: string): string | null {
  let dossier: string;
  try {
    dossier = buildDossier(outDir, caps);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`dossier refused: ${err.message}`);
      process.exitCode = 1;
      return null;
    }
    throw err;
  }
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  return createHash('sha256').update(dossier).digest('hex');
}

// Byte size of the dossier.json on disk in the output directory, so
// main() logs the size of the file actually handed in rather than the
// size of the string it was written from.
function dossierSizeBytes(outDir: string): number {
  return statSync(join(outDir, 'dossier.json')).size;
}

function main(): void {
  const gameSrc = join(repoRoot, 'game');
  const shotsSrc = join(repoRoot, 'screenshots');
  if (!existsSync(join(gameSrc, 'index.html'))) throw new Error('game/index.html is missing');
  if (!existsSync(shotsSrc)) throw new Error('screenshots/ is missing');

  // Start from an empty output directory (contents only — see
  // clearOutputContents) so the two grader runs write the same bytes.
  clearOutputContents(outDir);
  const gameFiles = copyTreeVerified(gameSrc, join(outDir, 'game'));
  const shotFiles = copyTreeVerified(shotsSrc, join(outDir, 'screenshots'));

  // Write the dossier through the helper above so the sha256 logged
  // here is always the hash of the bytes actually on disk.
  const dossierSha = writeDossierFile(outDir);
  if (dossierSha === null) return;
  // Report the on-disk size via the helper above (see dossierSizeBytes).
  const dossierBytes = dossierSizeBytes(outDir);
  console.log(`handed in ${gameFiles} game file(s), ${shotFiles} screenshot(s), dossier.json ${dossierBytes} bytes sha256 ${dossierSha.slice(0, 16)}`);
}

main();
