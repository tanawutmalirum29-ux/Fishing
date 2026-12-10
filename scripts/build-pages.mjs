import { access, cp, mkdir, readdir, readFile, rm } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = join(root, 'dist');
const pages = ['index.html', 'shop.html', 'storage.html', 'museum.html', 'tournament.html'];
const files = [...pages, 'game.js', 'auth.js', 'tournament.js', 'favicon.ico', 'favicon-32.png', 'apple-touch-icon.png', '_headers', '_redirects'];
const directories = ['assets', 'css', 'js'];

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const name of [...files, ...directories]) {
  await cp(join(root, name), join(output, name), { recursive: true });
}

// Validate the relative URLs linked by each top-level HTML entrypoint.
for (const page of pages) {
  const html = await readFile(join(output, page), 'utf8');
  for (const [, reference] of html.matchAll(/\b(?:src|href)\s*=\s*["'](\.[^"']*)["']/g)) {
    const local = decodeURIComponent(reference.split(/[?#]/, 1)[0]);
    const target = resolve(output, local);
    if (!target.startsWith(output + sep)) {
      throw new Error(`${page}: path escapes the published directory: ${reference}`);
    }
    try {
      await access(target);
    } catch {
      throw new Error(`${page}: missing local asset ${reference}`);
    }
  }
}

// Published paths must stay portable, including asset names and the redirect destinations.
for (const path of await readdir(output, { recursive: true })) {
  if (/[^\x20-\x7e]/.test(path)) throw new Error(`Non-ASCII published path: ${path}`);
}
const redirects = await readFile(join(output, '_redirects'), 'utf8');
for (const line of redirects.trim().split(/\r?\n/)) {
  const [, target] = line.split(/\s+/);
  if (!pages.includes(target.slice(1))) throw new Error(`Unknown redirect destination: ${target}`);
}

console.log(`Cast Club single-page app is ready in dist/ (${pages.length} HTML pages).`);
