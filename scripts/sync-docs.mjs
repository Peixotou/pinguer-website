import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const upstream = 'https://github.com/Peixotou/pinguer.git';
const revision = process.env.PINGUER_REVISION || 'da41c6db98d6cdd0bcd9404a5c7894c9fc8786e3';
if (!/^[a-f0-9]{40}$/.test(revision)) throw new Error('PINGUER_REVISION must be a full Git commit SHA.');

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const destination = join(root, 'src', 'data', 'upstream');
let source = process.env.PINGUER_SOURCE_DIR ? resolve(process.env.PINGUER_SOURCE_DIR) : null;
let temporary = null;

try {
  if (!source) {
    temporary = mkdtempSync(join(tmpdir(), 'pinguer-docs-'));
    execFileSync('git', ['clone', '--filter=blob:none', '--no-checkout', upstream, temporary], { stdio: 'pipe' });
    source = temporary;
  }
  const head = execFileSync('git', ['-C', source, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  if (head !== revision) {
    execFileSync('git', ['-C', source, 'fetch', '--depth=1', 'origin', revision], { stdio: 'pipe' });
  }
  execFileSync('git', ['-C', source, 'cat-file', '-e', `${revision}^{commit}`]);
  const tracked = execFileSync('git', ['-C', source, 'ls-tree', '-r', '--name-only', revision], { encoding: 'utf8' }).trim().split(/\r?\n/);
  const selected = tracked.filter(path =>
    /^(README|ROADMAP|CHANGELOG|CONTRIBUTING|LICENSE)\.md$/.test(path) ||
    path === 'LICENSE' ||
    /^specifications\/[A-Z0-9_]+\.(md|ebnf)$/.test(path) ||
    /^docs\/architecture\/[A-Z0-9_]+\.md$/.test(path) ||
    /^docs\/adr\/(README|\d{4}-[a-z0-9-]+)\.md$/.test(path) ||
    /^examples\/[a-z0-9_-]+\.(pgr|md)$/.test(path)
  );
  const required = ['README.md', 'ROADMAP.md', 'CHANGELOG.md', 'LICENSE', 'specifications/LANGUAGE_SPECIFICATION.md', 'specifications/FEATURE_MATRIX.md', 'specifications/GRAMMAR.ebnf', 'specifications/TYPE_SYSTEM.md', 'examples/hello.pgr'];
  for (const path of required) if (!selected.includes(path)) throw new Error(`Required source missing: ${path}`);
  if (selected.length < required.length || selected.length > 100) throw new Error('Unexpected source document count.');
  mkdirSync(destination, { recursive: true });
  const previousManifest = join(destination, 'manifest.json');
  if (existsSync(previousManifest)) {
    const previous = JSON.parse(readFileSync(previousManifest, 'utf8'));
    for (const stale of Object.keys(previous.files || {})) {
      if (!selected.includes(stale)) {
        if (!trackedPath(stale)) throw new Error(`Unsafe previous import path: ${stale}`);
        const target = resolve(destination, stale);
        if (!target.startsWith(destination + '\\') && !target.startsWith(destination + '/')) throw new Error(`Unsafe previous import path: ${stale}`);
        if (existsSync(target)) unlinkSync(target);
      }
    }
  }
  const files = {};
  for (const path of selected) {
    const content = execFileSync('git', ['-C', source, 'show', `${revision}:${path}`], { encoding: 'utf8', maxBuffer: 1024 * 1024 });
    if (content.length === 0 || content.length > 250_000 || content.includes('\u0000')) throw new Error(`Invalid source content: ${path}`);
    const target = join(destination, path);
    mkdirSync(resolve(target, '..'), { recursive: true });
    writeFileSync(target, content);
    files[path] = createHash('sha256').update(content).digest('hex');
  }
  const logo = execFileSync('git', ['-C', source, 'show', `${revision}:assets/logo.png`], { maxBuffer: 2 * 1024 * 1024 });
  if (logo.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error('Official logo is not a PNG.');
  writeFileSync(join(root, 'public', 'pinguer-logo.png'), logo);
  const manifest = {
    repository: upstream,
    revision,
    synchronizedAt: new Date().toISOString(),
    files,
    logoSha256: createHash('sha256').update(logo).digest('hex')
  };
  writeFileSync(join(destination, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  const routeFor = path => {
    if (path === 'ROADMAP.md') return '/roadmap/';
    if (path === 'CHANGELOG.md') return '/changelog/';
    if (path === 'CONTRIBUTING.md' || path === 'LICENSE') return '/contributing/';
    if (path === 'README.md') return '/docs/';
    if (path === 'examples/hello.pgr') return '/docs/getting-started/#hello-pinguer';
    if (path.startsWith('specifications/')) return '/specification/' + path.slice('specifications/'.length).replace(/\.(md|ebnf)$/i, '').toLowerCase().replaceAll('_', '-') + '/';
    if (path.startsWith('docs/adr/')) return '/specification/adr-' + path.slice('docs/adr/'.length).replace(/\.md$/i, '').toLowerCase() + '/';
    if (path.startsWith('docs/architecture/')) return '/specification/' + path.slice('docs/architecture/'.length).replace(/\.md$/i, '').toLowerCase().replaceAll('_', '-') + '/';
    return '/docs/';
  };
  const searchIndex = selected.filter(path => path !== 'LICENSE').map(path => {
    const raw = execFileSync('git', ['-C', source, 'show', `${revision}:${path}`], { encoding: 'utf8', maxBuffer: 1024 * 1024 });
    const title = raw.match(/^#\s+(.+)$/m)?.[1] || path.split('/').pop().replace(/\.(pgr|md|ebnf)$/i, '').replaceAll('_', ' ');
    const text = raw.replace(/\[[^\]]+\]\([^)]*\)/g, '$&').replace(/[#*_`>|]/g, ' ').replace(/\s+/g, ' ').trim();
    const category = path.startsWith('docs/adr/') ? 'ADRs' : path.startsWith('docs/architecture/') ? 'Compiler internals' : path.startsWith('examples/') ? 'Examples' : path.startsWith('specifications/') ? 'Specification' : 'Project';
    return { title, path, href: routeFor(path), category, text: text.slice(0, 20000) };
  });
  writeFileSync(join(root, 'public', 'search-index.json'), JSON.stringify(searchIndex));
  console.log(`Imported ${selected.length} public files from ${revision}`);
} finally {
  if (temporary) rmSync(temporary, { recursive: true, force: true });
}

function trackedPath(path) {
  return /^(README|ROADMAP|CHANGELOG|CONTRIBUTING|LICENSE)\.md$/.test(path) ||
    path === 'LICENSE' ||
    /^specifications\/[A-Z0-9_]+\.(md|ebnf)$/.test(path) ||
    /^docs\/architecture\/[A-Z0-9_]+\.md$/.test(path) ||
    /^docs\/adr\/(README|\d{4}-[a-z0-9-]+)\.md$/.test(path) ||
    /^examples\/[a-z0-9_-]+\.(pgr|md)$/.test(path);
}
