// Hand-in program for Neon Abyss — Kraken Reef Pinball.
//
// The grader runs this file twice in a sandbox with a read-only repository
// and a writable /output, and both runs must write identical bytes. So this
// program is deliberately boring: it validates the entry it is about to hand
// in, copies game/ and screenshots/ across unchanged, and writes the dossier
// with the kit's own library, whose rebuild at the gate must match ours byte
// for byte. Nothing here reads the clock, the network or a random source, and
// the manifest it prints is sorted, so two runs agree exactly.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output, which is how
// the entry is checked locally before it is submitted.
import {
  cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync,
  statSync, writeFileSync,
} from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The caps the gate holds the hand-in to. Passing them to buildDossier makes
// this program refuse exactly what the scorer would refuse, here first,
// where the refusal can still be fixed.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

interface EntryFile {
  path: string;
  bytes: number;
}

function listFiles(root: string, dir: string = root): EntryFile[] {
  const found: EntryFile[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...listFiles(root, full));
    else if (entry.isFile()) {
      found.push({
        path: relative(root, full).split(sep).join('/'),
        bytes: statSync(full).size,
      });
    } else {
      throw new Error(`neon-abyss: ${full} is not a plain file or directory`);
    }
  }
  return found.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

function requireFile(path: string, what: string): void {
  if (!existsSync(path) || !statSync(path).isFile()) {
    throw new Error(`neon-abyss: missing ${what} at ${path}`);
  }
}

// The game must open offline from its own files: index.html plus the module
// graph it loads, with no reference leaving game/. The gate checks this in
// full; the checks here catch the common accidents (a renamed script, a CDN
// link pasted in) before they cost a submission.
function validateGame(gameDir: string): EntryFile[] {
  requireFile(join(gameDir, 'index.html'), 'game/index.html');
  const files = listFiles(gameDir);
  const paths = new Set(files.map((f) => f.path));
  for (const needed of [
    'index.html', 'style.css', 'src/main.js', 'src/game.js',
    'src/physics.js', 'src/render.js', 'src/table.js',
    'src/audio.js', 'src/config.js',
  ]) {
    if (!paths.has(needed)) throw new Error(`neon-abyss: game/${needed} is missing`);
  }
  for (const file of files) {
    if (!/\.(html|js|css)$/.test(file.path)) continue;
    const text = readFileSync(join(gameDir, file.path), 'utf8');
    if (/https?:\/\//.test(text)) {
      throw new Error(`neon-abyss: game/${file.path} references the network`);
    }
    for (const match of text.matchAll(/(?:from\s+|src=|href=)["'](\.[^"']+)["']/g)) {
      const ref = match[1];
      const fromDir = dirname(file.path);
      const resolved = join(fromDir, ref).split(sep).join('/');
      if (!paths.has(resolved)) {
        throw new Error(`neon-abyss: game/${file.path} loads ${ref}, which is not in game/`);
      }
    }
  }
  return files;
}

function validateScreenshots(shotsDir: string): EntryFile[] {
  const files = listFiles(shotsDir).filter((f) => /\.(png|jpe?g)$/i.test(f.path));
  if (files.length < 3 || files.length > CAPS.screenshots.max) {
    throw new Error(`neon-abyss: screenshots/ holds ${files.length} images, want 3 or 4`);
  }
  for (const file of files) {
    if (file.bytes > CAPS.screenshots.max_bytes) {
      throw new Error(`neon-abyss: screenshots/${file.path} is ${file.bytes} bytes, over the cap`);
    }
    const head = readFileSync(join(shotsDir, file.path)).subarray(0, 3);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8;
    const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e;
    if (!isJpeg && !isPng) {
      throw new Error(`neon-abyss: screenshots/${file.path} is neither PNG nor JPEG`);
    }
  }
  return files;
}

function copyTree(name: string): void {
  const target = join(out, name);
  if (existsSync(target)) rmSync(target, { recursive: true, force: true });
  cpSync(join(here, name), target, { recursive: true });
}

const gameFiles = validateGame(join(here, 'game'));
const shotFiles = validateScreenshots(join(here, 'screenshots'));

mkdirSync(out, { recursive: true });
copyTree('game');
copyTree('screenshots');

const dossier = buildDossier(out, CAPS);
writeFileSync(join(out, 'dossier.json'), dossier);

const gameBytes = gameFiles.reduce((sum, f) => sum + f.bytes, 0);
console.log(
  `neon-abyss: ${gameFiles.length} game files (${gameBytes} bytes), ` +
  `${shotFiles.length} screenshots, dossier.json ${dossier.length} bytes -> ${out}`,
);
for (const file of [...gameFiles, ...shotFiles]) {
  console.log(`  ${file.path}  ${file.bytes}`);
}
