import { describe, expect, it } from 'vitest';
import { completionsAt } from '../src/lib/completions';

/** The completions where `|` is in `source`. */
const at = (source: string) => completionsAt(source.replace('|', ''), source.indexOf('|'));
const labels = (source: string) => at(source).map(item => item.label);

describe('playground completions', () => {
  it('completes the members of io after a dot, with the call', () => {
    const items = at('import std.io\n\nfunc main() {\n    io.pri|\n}\n');
    expect(items.map(item => item.label)).toEqual(['println', 'print']);
    expect(items[0]).toMatchObject({ insertText: 'println($1)', snippet: true, detail: 'io.println(value)' });
    expect(items[0]!.documentation).toContain('line feed');
  });

  it('offers nothing for members of anything but io', () => {
    expect(at('func main() {\n    std.|\n}')).toEqual([]);
    expect(at('func main() {\n    x.pr|\n}')).toEqual([]);
  });

  it('offers io.println for a bare prefix, matched by the function name', () => {
    const item = at('func main() {\n    pri|\n}').find(entry => entry.label === 'io.println');
    expect(item).toMatchObject({ insertText: 'io.println($1)', filterText: 'println' });
  });

  it('offers the names the program declares, with calls for functions', () => {
    const source = 'func square(x: i64, y: i64) -> i64 {\n    let total = x * y\n    return to|\n}\n\nfunc main() {\n}';
    const items = at(source);
    expect(items.find(item => item.label === 'square')).toMatchObject({ kind: 'function', insertText: 'square($1)' });
    for (const name of ['x', 'y', 'total']) expect(items.find(item => item.label === name)?.kind, name).toBe('variable');
    expect(items.some(item => item.label === 'main')).toBe(false);
    // The word being typed is not offered as a name of its own.
    expect(items.some(item => item.label === 'to')).toBe(false);
  });

  it('offers keywords, types and snippets of statements', () => {
    const all = labels('|');
    for (const label of ['while', 'let', 'func', 'int', 'float', 'void', 'func main', 'if else', 'import std.io']) expect(all, label).toContain(label);
    const main = at('|').find(item => item.label === 'func main');
    expect(main).toMatchObject({ insertText: 'func main() {\n\t$0\n}', snippet: true });
    expect(new Set(all).size).toBe(all.length);
  });

  it('stays silent in strings, characters, comments and new names', () => {
    expect(at('io.println("io.pri|")')).toEqual([]);
    expect(at("let c = 'a|'")).toEqual([]);
    expect(at('// io.pri|')).toEqual([]);
    expect(at('/* while | */')).toEqual([]);
    expect(at('let tot|')).toEqual([]);
    expect(at('func squ|')).toEqual([]);
    // Code after a closed string or comment completes again.
    expect(labels('let s = "x" // done\nwh|')).toContain('while');
    expect(labels('/* note */ wh|')).toContain('while');
  });
});
