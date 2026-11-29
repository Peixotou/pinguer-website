import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { search, type SearchItem } from '../src/lib/search';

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
  it('returns no invented result for missing terms', () => {
    expect(search(index, 'zzznotpinguerzzz')).toEqual([]);
  });
});
