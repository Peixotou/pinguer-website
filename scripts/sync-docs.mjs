import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdtempSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseRegistry } from './registry.mjs';

const upstream = 'https://github.com/Peixotou/pinguer.git';
const revision = process.env.PINGUER_REVISION || 'a840726134d5165f0e4ac53016c99daa0b2ece21';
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
    // A full fetch: a shallow one would cut the history that the commit
    // count is measured from, and make a developer's checkout shallow.
    execFileSync('git', ['-C', source, 'fetch', 'origin', revision], { stdio: 'pipe' });
  }
  execFileSync('git', ['-C', source, 'cat-file', '-e', `${revision}^{commit}`]);
  if (execFileSync('git', ['-C', source, 'rev-parse', '--is-shallow-repository'], { encoding: 'utf8' }).trim() === 'true') {
    throw new Error('The compiler checkout is shallow: its history cannot be counted. Use a full clone.');
  }
  const tracked = execFileSync('git', ['-C', source, 'ls-tree', '-r', '--name-only', revision], { encoding: 'utf8' }).trim().split(/\r?\n/);
  const selected = tracked.filter(trackedPath);
  // Figures of the revision, measured from its history and its sources.
  const commitCount = Number(execFileSync('git', ['-C', source, 'rev-list', '--count', revision], { encoding: 'utf8' }).trim());
  const adrCount = tracked.filter(path => /^docs\/adr\/\d{4}-[a-z0-9-]+\.md$/.test(path)).length;
  const testFunctions = execFileSync('git', ['-C', source, 'grep', '-F', '-c', '#[test]', revision, '--', '*.rs'], { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 })
    .trim().split(/\r?\n/).reduce((sum, line) => sum + Number(line.slice(line.lastIndexOf(':') + 1)), 0);
  for (const [name, value] of Object.entries({ commitCount, adrCount, testFunctions })) {
    if (!Number.isInteger(value) || value < 1) throw new Error(`Could not measure ${name} of the revision.`);
  }
  const required = ['README.md', 'ROADMAP.md', 'CHANGELOG.md', 'LICENSE', 'docs/BUILDING.md', 'specifications/LANGUAGE_SPECIFICATION.md', 'specifications/FEATURE_MATRIX.md', 'specifications/GRAMMAR.ebnf', 'specifications/TYPE_SYSTEM.md', 'examples/hello.pgr'];
  for (const path of required) if (!selected.includes(path)) throw new Error(`Required source missing: ${path}`);
  if (selected.length < required.length || selected.length > 100) throw new Error('Unexpected source document count.');
  const contents = new Map();
  const files = {};
  for (const path of selected) {
    const content = execFileSync('git', ['-C', source, 'show', `${revision}:${path}`], { encoding: 'utf8', maxBuffer: 1024 * 1024 });
    if (content.length === 0 || content.length > 250_000 || content.includes('\u0000')) throw new Error(`Invalid source content: ${path}`);
    contents.set(path, content);
    files[path] = createHash('sha256').update(content).digest('hex');
  }
  const logo = execFileSync('git', ['-C', source, 'show', `${revision}:assets/logo.png`], { maxBuffer: 2 * 1024 * 1024 });
  if (logo.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error('Official logo is not a PNG.');
  const compilerVersion = contents.get('README.md').match(/\b\d+\.\d+\.\d+(?:-[a-z0-9.]+)?\b/i)?.[0];
  if (!compilerVersion) throw new Error('Compiler version missing from README.md.');
  // The official registry of diagnostic codes, read from the compiler's source.
  const registryPath = 'compiler/diagnostics/src/codes.rs';
  const registrySource = execFileSync('git', ['-C', source, 'show', `${revision}:${registryPath}`], { encoding: 'utf8', maxBuffer: 1024 * 1024 });
  const diagnostics = parseRegistry(registrySource);
  const manifest = {
    repository: upstream,
    revision,
    compilerVersion,
    commitCount,
    adrCount,
    testFunctions,
    synchronizedAt: new Date().toISOString(),
    files,
    diagnosticRegistry: {
      path: registryPath,
      sha256: createHash('sha256').update(registrySource).digest('hex'),
      count: diagnostics.length
    },
    logoSha256: createHash('sha256').update(logo).digest('hex')
  };
  const routeFor = path => {
    if (path === 'ROADMAP.md') return '/roadmap/';
    if (path === 'CHANGELOG.md') return '/changelog/';
    if (path === 'CONTRIBUTING.md' || path === 'LICENSE') return '/contributing/';
    if (path === 'README.md') return '/docs/';
    if (path === 'docs/BUILDING.md') return '/docs/getting-started/';
    if (path.startsWith('examples/')) return '/docs/examples/' + (path.endsWith('.pgr') ? '#' + path.split('/').pop().replace('.pgr', '') : '');
    if (path.startsWith('specifications/')) return '/specification/' + path.slice('specifications/'.length).replace(/\.(md|ebnf)$/i, '').toLowerCase().replaceAll('_', '-') + '/';
    if (path.startsWith('docs/adr/')) return '/specification/adr-' + path.slice('docs/adr/'.length).replace(/\.md$/i, '').toLowerCase() + '/';
    if (path.startsWith('docs/architecture/')) return '/specification/' + path.slice('docs/architecture/'.length).replace(/\.md$/i, '').toLowerCase().replaceAll('_', '-') + '/';
    return '/docs/';
  };
  const searchIndex = selected.filter(path => path !== 'LICENSE').map(path => {
    const raw = contents.get(path);
    const title = raw.match(/^#\s+(.+)$/m)?.[1] || path.split('/').pop().replace(/\.(pgr|md|ebnf)$/i, '').replaceAll('_', ' ');
    const text = raw.replace(/\[[^\]]+\]\([^)]*\)/g, '$&').replace(/[#*_`>|]/g, ' ').replace(/\s+/g, ' ').trim();
    const category = path.startsWith('docs/adr/') ? 'ADRs' : path.startsWith('docs/architecture/') ? 'Compiler internals' : path.startsWith('examples/') ? 'Examples' : path.startsWith('specifications/') ? 'Specification' : 'Project';
    return { title, path, href: routeFor(path), category, text: text.slice(0, 20000) };
  });
  for (const diagnostic of diagnostics) {
    searchIndex.push({
      title: `${diagnostic.code} ${diagnostic.summary}`,
      path: `${registryPath}#${diagnostic.code}`,
      href: `/docs/diagnostic-codes/#${diagnostic.code.toLowerCase()}`,
      category: 'Diagnostics',
      text: `${diagnostic.description} ${diagnostic.name}`
    });
  }
  const nonce = randomUUID();
  const stagedDocs = join(root, 'src', 'data', `.upstream-stage-${nonce}`);
  const stagedLogo = join(root, 'public', `.pinguer-logo-${nonce}.png`);
  const stagedIndex = join(root, 'public', `.search-index-${nonce}.json`);
  const replacements = [
    [destination, stagedDocs],
    [join(root, 'public', 'pinguer-logo.png'), stagedLogo],
    [join(root, 'public', 'search-index.json'), stagedIndex]
  ];
  const completed = [];
  try {
    mkdirSync(stagedDocs, { recursive: true });
    for (const [path, content] of contents) {
      const target = join(stagedDocs, path);
      mkdirSync(resolve(target, '..'), { recursive: true });
      writeFileSync(target, content);
    }
    writeFileSync(join(stagedDocs, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    writeFileSync(join(stagedDocs, 'diagnostics.json'), JSON.stringify(diagnostics, null, 2) + '\n');
    writeFileSync(stagedLogo, logo);
    writeFileSync(stagedIndex, JSON.stringify(searchIndex));
    for (const [target, staged] of replacements) {
      const backup = `${target}.previous-${nonce}`;
      const existed = existsSync(target);
      if (existed) renameSync(target, backup);
      try {
        renameSync(staged, target);
        completed.push({ target, backup, existed });
      } catch (error) {
        if (existed) renameSync(backup, target);
        throw error;
      }
    }
  } catch (error) {
    for (const { target, backup, existed } of completed.reverse()) {
      if (existsSync(target)) rmSync(target, { recursive: true, force: true });
      if (existed) renameSync(backup, target);
    }
    throw error;
  } finally {
    for (const staged of [stagedDocs, stagedLogo, stagedIndex]) {
      if (existsSync(staged)) rmSync(staged, { recursive: true, force: true });
    }
  }
  for (const { backup, existed } of completed) if (existed) rmSync(backup, { recursive: true, force: true });
  console.log(`Imported ${selected.length} public files from ${revision}`);
} finally {
  if (temporary) rmSync(temporary, { recursive: true, force: true });
}

function trackedPath(path) {
  return /^(README|ROADMAP|CHANGELOG|CONTRIBUTING|LICENSE)\.md$/.test(path) ||
    path === 'LICENSE' ||
    /^specifications\/[A-Z0-9_]+\.(md|ebnf)$/.test(path) ||
    /^docs\/architecture\/[A-Z0-9_]+\.md$/.test(path) ||
    path === 'docs/BUILDING.md' ||
    /^docs\/adr\/(README|\d{4}-[a-z0-9-]+)\.md$/.test(path) ||
    /^examples\/[a-z0-9_-]+\.(pgr|md)$/.test(path);
}

