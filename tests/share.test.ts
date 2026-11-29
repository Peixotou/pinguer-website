import { describe, expect, it } from 'vitest';
import { decodeSnippet, encodeSnippet, MAX_SNIPPET_BYTES, snippetFromHash } from '../src/lib/share';
describe('private URL-fragment sharing', () => {
  it('round trips UTF-8 source without a query string', () => {
    const code = 'func main() {\n    io.println("Olá, 🐧")\n}\n';
    const encoded = encodeSnippet(code);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(snippetFromHash('#code=' + encoded)).toBe(code);
    expect(decodeSnippet(encoded)).toBe(code);
  });
  it('rejects oversized and malformed snippets', () => {
    expect(() => encodeSnippet('x'.repeat(MAX_SNIPPET_BYTES + 1))).toThrow(/limit/);
    expect(() => decodeSnippet('<script>')).toThrow(/Invalid/);
    expect(snippetFromHash('#section')).toBeNull();
  });
});
