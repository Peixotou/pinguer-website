import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { search, sitePages, withSitePages, type SearchItem } from '../src/lib/search';

const index = JSON.parse(readFileSync('public/search-index.json', 'utf8')) as SearchItem[];
describe('official documentation index', () => {
  it('contains only imported public source paths with live internal targets', () => {
    expect(index.length).toBeGreaterThan(50);
    expect(index.every(item => !item.path.includes('..') && item.href.startsWith('/'))).toBe(true);
    expect(index.some(item => item.path === 'specifications/LANGUAGE_SPECIFICATION.md')).toBe(true);
  });
  it('finds titles, aliases, prefix matches, and one-character typos', () => {
    expect(search(index, 'type syst')[0]?.path).toBe('specifications/TYPE_SYSTEM.md');
    expect(search(index, 'ast').some(item => item.path.includes('CLI.md'))).toBe(true);
    expect(search(index, 'grammr').some(item => item.path.endsWith('GRAMMAR.ebnf'))).toBe(true);
    expect(search(index, 'overflow').length).toBeGreaterThan(0);
  });
  it('finds the documents of the native toolchain and the runtime', () => {
    const top = (query: string, count = 5) => search(index, query).slice(0, count).map(item => item.path);
    expect(top('pir')).toContain('docs/adr/0038-pir.md');
    expect(top('code generation')).toContain('docs/adr/0039-code-generation.md');
    expect(top('clang')).toContain('docs/adr/0026-locating-and-invoking-clang.md');
    expect(top('runtime')).toContain('docs/adr/0036-runtime-architecture.md');
    expect(top('driver')).toContain('docs/adr/0037-compiler-driver.md');
    expect(top('trap', 8)).toContain('specifications/ERROR_HANDLING.md');
    expect(top('building')).toContain('docs/BUILDING.md');
    for (const query of ['abi', 'llvm', 'build', 'run', 'linker', 'executable', 'exit status', 'division by zero', 'shift', 'conversion', 'void', 'float']) {
      expect(search(index, query).length, query).toBeGreaterThan(0);
    }
  });
  it('finds diagnostic codes by code and by message', () => {
    const [first] = search(index, 'P6005');
    expect(first?.category).toBe('Diagnostics');
    expect(first?.href).toBe('/docs/diagnostic-codes/#p6005');
    expect(search(index, 'runtime library not found').some(item => item.title.startsWith('P6006'))).toBe(true);
  });
  it('finds the guide pages of the site', () => {
    const all = withSitePages(index);
    expect(search(all, 'explorer')[0]?.href).toBe('/explorer/');
    expect(search(all, 'cli reference')[0]?.href).toBe('/docs/cli/');
    expect(search(all, 'language decisions')[0]?.href).toBe('/docs/decisions/');
    expect(new Set(all.map(item => item.path)).size).toBe(all.length);
    expect(sitePages.every(page => page.href.startsWith('/'))).toBe(true);
  });
  it('returns no invented result for missing terms', () => {
    expect(search(index, 'zzznotpinguerzzz')).toEqual([]);
  });
});
