import { describe, expect, it } from 'vitest';
import { parseRegistry } from '../scripts/registry.mjs';

const registry = (entries: string) => `pub const X: u8 = 1;

define_codes! {
${entries}
}

#[cfg(test)]
mod tests {
    FAKE = 9999, "not an entry";
}
`;

describe('diagnostic registry parsing', () => {
  it('reads codes, summaries and doc comments in order', () => {
    const codes = parseRegistry(registry(`    /// A source file could not be read from disk.
    CANNOT_READ_FILE = 1, "source file could not be read";

    /// \`clang\` or the linker it runs reported an error,
    /// with its standard error.
    CLANG_FAILED = 6005, "\`clang\` failed to \\"link\\" the program";`));
    expect(codes).toEqual([
      { code: 'P0001', name: 'CANNOT_READ_FILE', summary: 'source file could not be read', description: 'A source file could not be read from disk.' },
      { code: 'P6005', name: 'CLANG_FAILED', summary: '`clang` failed to "link" the program', description: '`clang` or the linker it runs reported an error, with its standard error.' }
    ]);
  });

  it('stops at the end of the block', () => {
    const codes = parseRegistry(registry('    ONLY = 4, "one";'));
    expect(codes.map(code => code.code)).toEqual(['P0004']);
  });

  it('rejects a change of format instead of dropping codes', () => {
    expect(() => parseRegistry(registry('    MULTI = 7,\n        "on two lines";'))).toThrow(/Unexpected line/);
    expect(() => parseRegistry('no registry here')).toThrow(/not found/);
    expect(() => parseRegistry(registry(''))).toThrow(/empty/);
    expect(() => parseRegistry(registry('    B = 2, "b";\n    A = 1, "a";'))).toThrow(/out of order/);
  });
});
