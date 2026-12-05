// Completions of the playground editor, as an editor suggests them while
// typing: the members of `io` after `io.`, and elsewhere the keywords,
// types, the functions of `std.io`, the names the program declares and
// snippets of common statements. Accepting one with Tab or Enter inserts
// it; `$1` and `$0` are the snippet's cursor stops.

import { pinguerKeywords, pinguerTypes } from './pinguer-language';

export type CompletionKind = 'keyword' | 'type' | 'function' | 'variable' | 'module' | 'snippet';
export type Completion = {
  label: string;
  kind: CompletionKind;
  insertText: string;
  /** Whether `insertText` has snippet stops such as `$1`. */
  snippet: boolean;
  detail: string;
  documentation?: string;
  /** The text matched against what is typed, when it differs from the label. */
  filterText?: string;
  sortText: string;
};

const ioMembers: Completion[] = [
  { label: 'println', kind: 'function', insertText: 'println($1)', snippet: true, detail: 'io.println(value)', documentation: 'Writes the textual representation of `value` to standard output, followed by a line feed. `value` may have any v0.1 primitive type except `()`.', sortText: '0' },
  { label: 'print', kind: 'function', insertText: 'print($1)', snippet: true, detail: 'io.print(value)', documentation: 'Writes the textual representation of `value` to standard output. `value` may have any v0.1 primitive type except `()`.', sortText: '1' }
];

const snippets: Completion[] = [
  { label: 'func main', kind: 'snippet', insertText: 'func main() {\n\t$0\n}', snippet: true, detail: 'The entry point', filterText: 'main', sortText: '2a' },
  { label: 'func', kind: 'snippet', insertText: 'func ${1:name}(${2}) {\n\t$0\n}', snippet: true, detail: 'A function', sortText: '2b' },
  { label: 'func ->', kind: 'snippet', insertText: 'func ${1:name}(${2}) -> ${3:int} {\n\t$0\n}', snippet: true, detail: 'A function that returns a value', filterText: 'func', sortText: '2c' },
  { label: 'if', kind: 'snippet', insertText: 'if ${1:condition} {\n\t$0\n}', snippet: true, detail: 'if statement', sortText: '2d' },
  { label: 'if else', kind: 'snippet', insertText: 'if ${1:condition} {\n\t$2\n} else {\n\t$0\n}', snippet: true, detail: 'if statement with else', filterText: 'if', sortText: '2e' },
  { label: 'while', kind: 'snippet', insertText: 'while ${1:condition} {\n\t$0\n}', snippet: true, detail: 'while loop', sortText: '2f' },
  { label: 'let', kind: 'snippet', insertText: 'let ${1:name} = $0', snippet: true, detail: 'Immutable binding', sortText: '2g' },
  { label: 'var', kind: 'snippet', insertText: 'var ${1:name} = $0', snippet: true, detail: 'Mutable binding', sortText: '2h' },
  { label: 'const', kind: 'snippet', insertText: 'const ${1:NAME} = $0', snippet: true, detail: 'Compile-time constant', sortText: '2i' },
  { label: 'import std.io', kind: 'snippet', insertText: 'import std.io', snippet: false, detail: 'Import the I/O module', filterText: 'import', sortText: '2j' }
];

/** Whether `offset` is inside a string, a character literal or a comment. */
function inLiteralOrComment(text: string, offset: number): boolean {
  let state: 'code' | 'string' | 'char' | 'line' | 'block' = 'code';
  for (let i = 0; i < offset; i++) {
    const char = text[i]!;
    const next = text[i + 1];
    if (state === 'code') {
      if (char === '/' && next === '/') { state = 'line'; i++; }
      else if (char === '/' && next === '*') { state = 'block'; i++; }
      else if (char === '"') state = 'string';
      else if (char === "'") state = 'char';
    } else if (state === 'string' || state === 'char') {
      if (char === '\\') i++;
      else if ((state === 'string' && char === '"') || (state === 'char' && char === "'") || char === '\n') state = 'code';
    } else if (state === 'line') {
      if (char === '\n') state = 'code';
    } else if (char === '*' && next === '/') {
      state = 'code';
      i++;
    }
  }
  return state !== 'code';
}

/** The functions, bindings and parameters that the program declares. */
function declaredNames(text: string): { functions: Set<string>; values: Set<string> } {
  const functions = new Set<string>();
  const values = new Set<string>();
  for (const match of text.matchAll(/\bfunc\s+([A-Za-z_]\w*)\s*\(([^)]*)\)/g)) {
    functions.add(match[1]!);
    for (const param of match[2]!.matchAll(/([A-Za-z_]\w*)\s*:/g)) values.add(param[1]!);
  }
  for (const match of text.matchAll(/\b(?:let|var|const)\s+([A-Za-z_]\w*)/g)) values.add(match[1]!);
  return { functions, values };
}

/** The completions offered at `offset` in the source `text`. */
export function completionsAt(text: string, offset: number): Completion[] {
  if (inLiteralOrComment(text, offset)) return [];
  const before = text.slice(0, offset);
  const member = before.match(/\b([A-Za-z_]\w*)\.(\w*)$/);
  if (member) return member[1] === 'io' ? ioMembers : [];
  const typed = before.match(/[A-Za-z_]\w*$/)?.[0] ?? '';
  // A name is not suggested where it is being declared.
  if (/\b(?:func|let|var|const)\s+[A-Za-z_]*$/.test(before)) return [];
  const { functions, values } = declaredNames(text.slice(0, offset - typed.length) + text.slice(offset));
  const items: Completion[] = [
    ...ioMembers.map(item => ({ ...item, label: `io.${item.label}`, insertText: `io.${item.insertText}`, filterText: item.label, sortText: '1' + item.sortText })),
    { label: 'io', kind: 'module' as const, insertText: 'io', snippet: false, detail: 'std.io', sortText: '1z' },
    ...[...functions].filter(name => name !== 'main').map(name => ({ label: name, kind: 'function' as const, insertText: `${name}($1)`, snippet: true, detail: 'Function of this program', sortText: '0' + name })),
    ...[...values].map(name => ({ label: name, kind: 'variable' as const, insertText: name, snippet: false, detail: 'Declared in this program', sortText: '0' + name })),
    ...snippets,
    ...pinguerKeywords.map(label => ({ label, kind: 'keyword' as const, insertText: label, snippet: false, detail: 'Keyword', sortText: '3' + label })),
    ...pinguerTypes.map(label => ({ label, kind: 'type' as const, insertText: label, snippet: false, detail: 'Type', sortText: '4' + label }))
  ];
  const seen = new Set<string>();
  return items.filter(item => !seen.has(item.label) && seen.add(item.label));
}
