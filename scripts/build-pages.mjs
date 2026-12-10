import { access, cp, mkdir, readFile, rm } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = join(root, 'dist');
const pages = ['index.html', 'indexตกปลา.html', 'storageตกปลา.html', 'museumตกปลา.html'];
const files = [...pages, 'scriptfishing.js', 'auth.js', 'storageตกปลา.js', 'museumตกปลา.js', '_headers'];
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

console.log(`Cloudflare Pages site is ready in dist/ (${pages.length} HTML pages).`);
