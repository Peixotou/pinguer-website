import { describe, expect, it } from 'vitest';
import { compilerRevision, excerpt, renderExcerpt, renderMarkdown, sourceDocs, sourceText } from '../src/lib/content';
import { pinguerKeywords, pinguerTypes } from '../src/lib/pinguer-language';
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
  it('gives headings the IDs that GitHub gives them, which upstream links use', () => {
    const ids = renderMarkdown('specifications/OPERATORS.md').headings.map(h => h.id);
    expect(ids).toContain('3-power--and--planned');
    expect(ids).toContain('4-optional-member-access--planned');
    expect(ids).toContain('6-pipeline--planned');
    expect(sourceText('specifications/TYPE_SYSTEM.md')).toContain('OPERATORS.md#3-power--and--planned');
  });
  it('quotes exact passages and notices when they change', () => {
    const passage = excerpt('specifications/STANDARD_LIBRARY.md', '* floating-point: the shortest decimal digits', 'settings.');
    expect(passage.startsWith('* floating-point: the shortest decimal digits')).toBe(true);
    expect(passage).toContain('`1e16`');
    expect(passage.trimEnd().endsWith('settings.')).toBe(true);
    expect(() => excerpt('specifications/TYPE_SYSTEM.md', 'a sentence that is not there', 'x')).toThrow(/no longer contains/);
    expect(() => excerpt('specifications/TYPE_SYSTEM.md', '* `float` is an alias for `f64`', 'an ending that is not there')).toThrow(/no longer contains/);
    expect(renderExcerpt('specifications/ERROR_HANDLING.md', '| Kind | Condition |', '| `conversion out of range` |')).toContain('<table>');
  });
  it('registers Pinguer keywords rather than a borrowed language', () => {
    expect(pinguerKeywords).toContain('func');
    expect(pinguerKeywords).toContain('let');
    expect(pinguerKeywords).not.toContain('function');
    for (const name of ['int', 'float', 'void']) expect(pinguerTypes).toContain(name);
    expect(sourceText('specifications/TYPE_SYSTEM.md')).toContain('| `float` | alias for `f64` |');
  });
});
