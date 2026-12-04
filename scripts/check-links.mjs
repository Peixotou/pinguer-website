// Checks the links of the built site in `dist`: every internal link must
// lead to a page or file of the build, and every fragment to an element
// of the page it names. External links are not fetched.

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = resolve(fileURLToPath(new URL('..', import.meta.url)), process.argv[2] || 'dist');
if (!existsSync(dist)) throw new Error(`No build at ${dist}: run the build first.`);

const pages = [];
const walk = dir => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (name.endsWith('.html')) pages.push(path);
  }
};
walk(dist);
if (pages.length === 0) throw new Error(`No pages in ${dist}: the build is empty.`);

const ids = new Map();
const idsOf = file => {
  if (!ids.has(file)) {
    const html = readFileSync(file, 'utf8');
    ids.set(file, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1])));
  }
  return ids.get(file);
};
// The file that serves a URL path, as the static host would.
const target = path => {
  const clean = decodeURIComponent(path);
  const candidates = clean.endsWith('/') ? [join(dist, clean, 'index.html')] : [join(dist, clean), join(dist, clean, 'index.html'), join(dist, clean + '.html')];
  return candidates.find(candidate => existsSync(candidate) && statSync(candidate).isFile()) || null;
};

const broken = [];
let checked = 0;
for (const page of pages) {
  const html = readFileSync(page, 'utf8');
  const route = '/' + relative(dist, page).replaceAll('\\', '/').replace(/index\.html$/, '');
  for (const match of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const link = match[1].replaceAll('&amp;', '&');
    if (/^(https?:|mailto:|data:|javascript:)/i.test(link) || link.startsWith('//')) continue;
    checked++;
    const [path, fragment] = link.split('#', 2);
    const file = path ? target(path.startsWith('/') ? path.split('?')[0] : new URL(path, 'https://site' + route).pathname) : page;
    if (!file) {
      broken.push(`${route}: ${link} (no such page)`);
    } else if (fragment && file.endsWith('.html') && !idsOf(file).has(decodeURIComponent(fragment))) {
      broken.push(`${route}: ${link} (no element with id "${fragment}")`);
    }
  }
}
if (broken.length) {
  console.error(broken.join('\n'));
  console.error(`${broken.length} broken links of ${checked} in ${pages.length} pages.`);
  process.exit(1);
}
console.log(`${checked} internal links in ${pages.length} pages lead to existing pages and elements.`);
