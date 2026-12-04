import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import manifest from '../src/data/upstream/manifest.json';
import diagnostics from '../src/data/upstream/diagnostics.json';

const root = process.cwd();
const upstream = path.join(root, 'src', 'data', 'upstream');
const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');
type IndexItem = { title: string; path: string; href: string; category: string };
const searchIndex = JSON.parse(readFileSync(path.join(root, 'public', 'search-index.json'), 'utf8')) as IndexItem[];

describe('documentation synchronization', () => {
  it('pins the revision that the synchronization script imports by default', () => {
    const script = readFileSync(path.join(root, 'scripts', 'sync-docs.mjs'), 'utf8');
    expect(manifest.revision).toMatch(/^[a-f0-9]{40}$/);
    expect(script).toContain(`process.env.PINGUER_REVISION || '${manifest.revision}'`);
  });

  it('imports every listed file unchanged', () => {
    const files = Object.entries(manifest.files);
    expect(files.length).toBeGreaterThan(60);
    for (const [file, hash] of files) {
      expect(sha256(readFileSync(path.join(upstream, file), 'utf8')), file).toBe(hash);
    }
    expect(sha256(readFileSync(path.join(root, 'public', 'pinguer-logo.png')))).toBe(manifest.logoSha256);
  });

  it('records figures consistent with the imported files', () => {
    const adrs = Object.keys(manifest.files).filter(file => /^docs\/adr\/\d{4}-[a-z0-9-]+\.md$/.test(file));
    expect(manifest.adrCount).toBe(adrs.length);
    // Each ADR was added by a commit of its own: a history cut short by a
    // shallow fetch would count fewer commits than ADRs.
    expect(manifest.commitCount).toBeGreaterThan(manifest.adrCount);
    expect(manifest.testFunctions).toBeGreaterThan(0);
    expect(manifest.compilerVersion).toMatch(/^\d+\.\d+\.\d+(-[a-z0-9.]+)?$/);
  });

  it('imports the diagnostic registry in order and without gaps in its fields', () => {
    expect(diagnostics.length).toBe(manifest.diagnosticRegistry.count);
    const codes = diagnostics.map(item => item.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect([...codes].sort()).toEqual(codes);
    for (const item of diagnostics) {
      expect(item.code).toMatch(/^P\d{4}$/);
      expect(item.name).toMatch(/^[A-Z][A-Z0-9_]*$/);
      expect(item.summary.length).toBeGreaterThan(0);
    }
  });

  it('indexes every document but the license and every diagnostic code', () => {
    const indexed = new Set(searchIndex.map(item => item.path));
    for (const file of Object.keys(manifest.files)) {
      if (file !== 'LICENSE') expect(indexed.has(file), file).toBe(true);
    }
    for (const item of diagnostics) {
      const entry = searchIndex.find(candidate => candidate.path === `${manifest.diagnosticRegistry.path}#${item.code}`);
      expect(entry?.href, item.code).toBe(`/docs/diagnostic-codes/#${item.code.toLowerCase()}`);
      expect(entry?.category).toBe('Diagnostics');
    }
  });
});
