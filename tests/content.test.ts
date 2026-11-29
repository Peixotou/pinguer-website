import { describe, expect, it } from 'vitest';
import { compilerRevision, renderMarkdown, sourceDocs, sourceText } from '../src/lib/content';
import { pinguerKeywords } from '../src/lib/pinguer-language';
describe('pinned compiler content', () => {
  it('keeps source-linked docs at an identifiable revision', () => {
    expect(compilerRevision).toMatch(/^[a-f0-9]{40}$/);
    expect(sourceDocs.length).toBeGreaterThan(40);
    expect(sourceText('examples/hello.pgr')).toContain('io.println("Hello, Pinguer!")');
  });
  it('rewrites internal links into the local formal source viewer', () => {
    const result = renderMarkdown('specifications/LANGUAGE_SPECIFICATION.md');
    expect(result.html).toContain('/specification/grammar/');
    expect(result.headings.some(h => h.id === '3-program-structure-normative-v01')).toBe(true);
    expect(result.html).toContain('token-keyword');
    expect(result.html).not.toMatch(/<script/i);
  });
  it('registers Pinguer keywords rather than a borrowed language', () => {
    expect(pinguerKeywords).toContain('func');
    expect(pinguerKeywords).toContain('let');
    expect(pinguerKeywords).not.toContain('function');
  });
});
