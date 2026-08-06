/**
 * Fails when an HTML or CSS file points at a local file that does not exist with
 * exactly that name. Case matters on Linux hosting, so `SNB21.JPG` and
 * `SNB21.jpg` are different files even though they resolve on Windows and macOS.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = new Set(['.git', 'node_modules', '.wrangler']);
const REFERENCE = /(?:src|href)\s*=\s*"([^"]+)"|url\(\s*"([^"]+)"\s*\)/g;

function walk(dir, files = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, files);
    else files.push(path);
  }
  return files;
}

const allFiles = walk(root);
const existing = new Set(
  allFiles.map((path) => path.slice(root.length + 1).split(/[\\/]/).join('/'))
);

const problems = [];

for (const path of allFiles.filter((f) => /\.(html|css)$/.test(f))) {
  const relative = path.slice(root.length + 1).split(/[\\/]/).join('/');
  const base = posix.dirname(relative);
  const source = readFileSync(path, 'utf8');

  for (const match of source.matchAll(REFERENCE)) {
    const reference = match[1] ?? match[2];
    if (/^(https?:|mailto:|tel:|data:|#|\/\/|\/)/.test(reference)) continue;

    const target = posix.normalize(posix.join(base, reference.split(/[?#]/)[0]));
    if (target === '' || existing.has(target)) continue;

    const caseInsensitive = [...existing].find(
      (file) => file.toLowerCase() === target.toLowerCase()
    );
    problems.push(
      caseInsensitive
        ? `${relative}: "${reference}" does not exist, the file is "${caseInsensitive}"`
        : `${relative}: "${reference}" does not exist`
    );
  }
}

if (problems.length > 0) {
  console.error(`Broken local references (${problems.length}):`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}

console.log(`No broken local references in ${existing.size} tracked files.`);
