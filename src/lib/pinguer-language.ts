import type * as Monaco from 'monaco-editor';
export const pinguerKeywords = ['as', 'break', 'const', 'continue', 'else', 'false', 'func', 'if', 'import', 'let', 'return', 'true', 'var', 'while'];
// `int`, `float` and `void` are names of `i64`, `f64` and `()` (TYPE_SYSTEM.md §2).
export const pinguerTypes = ['bool', 'char', 'f32', 'f64', 'float', 'i8', 'i16', 'i32', 'i64', 'int', 'string', 'u8', 'u16', 'u32', 'u64', 'void'];
export const pinguerBuiltins = ['io.print', 'io.println'];
let registered = false;
export function registerPinguer(monaco: typeof Monaco): void {
  if (registered) return;
  registered = true;
  monaco.languages.register({ id: 'pinguer', extensions: ['.pgr'], aliases: ['Pinguer'] });
  monaco.languages.setLanguageConfiguration('pinguer', {
    comments: { lineComment: '//', blockComment: ['/*', '*/'] },
    brackets: [['{', '}'], ['[', ']'], ['(', ')']],
    autoClosingPairs: [{ open: '{', close: '}' }, { open: '[', close: ']' }, { open: '(', close: ')' }, { open: '"', close: '"' }, { open: "'", close: "'" }],
    surroundingPairs: [{ open: '{', close: '}' }, { open: '[', close: ']' }, { open: '(', close: ')' }, { open: '"', close: '"' }]
  });
  monaco.languages.setMonarchTokensProvider('pinguer', {
    keywords: pinguerKeywords,
    types: pinguerTypes,
    tokenizer: {
      root: [
        [/\/\*/, 'comment', '@comment'],
        [/\/\/.*/, 'comment'],
        [/"/, 'string', '@string'],
        [/'(?:[^'\\]|\\.)'/, 'string'],
        [/\b(?:0x[\da-fA-F_]+|0b[01_]+|\d[\d_]*(?:\.\d[\d_]*)?)\b/, 'number'],
        [/[a-zA-Z_][\w]*/, { cases: { '@keywords': 'keyword', '@types': 'type', '@default': 'identifier' } }],
        [/[{}()\[\]]/, '@brackets'],
        [/[=<>!+\-*\/%&|^~?:.]+/, 'operator']
      ],
      comment: [[/[^/*]+/, 'comment'], [/\*\//, 'comment', '@pop'], [/[/*]/, 'comment']],
      string: [[/[^\\"]+/, 'string'], [/\\./, 'string.escape'], [/"/, 'string', '@pop']]
    }
  });
  monaco.editor.defineTheme('pinguer-light', { base: 'vs', inherit: true, rules: [{ token: 'keyword', foreground: '0878F9', fontStyle: 'bold' }, { token: 'type', foreground: '296987' }, { token: 'comment', foreground: '7C91A7' }, { token: 'string', foreground: '17633E' }, { token: 'number', foreground: 'AA5C11' }], colors: { 'editor.background': '#F8FAFC', 'editor.foreground': '#0B1428', 'editorLineNumber.foreground': '#9AAEC3' } });
  monaco.editor.defineTheme('pinguer-dark', { base: 'vs-dark', inherit: true, rules: [{ token: 'keyword', foreground: '66B7FF', fontStyle: 'bold' }, { token: 'type', foreground: '9ADBE6' }, { token: 'comment', foreground: '849DB4' }, { token: 'string', foreground: '98D9B3' }, { token: 'number', foreground: 'FFBB76' }], colors: { 'editor.background': '#0E1B30', 'editor.foreground': '#EEF6FF', 'editorLineNumber.foreground': '#64788E' } });
  monaco.languages.registerCompletionItemProvider('pinguer', {
    provideCompletionItems(model, position) {
      const range = model.getWordUntilPosition(position);
      const replacement = { startLineNumber: position.lineNumber, endLineNumber: position.lineNumber, startColumn: range.startColumn, endColumn: range.endColumn };
      const keywords = pinguerKeywords.map(label => ({ label, kind: monaco.languages.CompletionItemKind.Keyword, insertText: label, range: replacement, detail: 'v0.1 keyword · checked and compiled by the compiler' }));
      const types = pinguerTypes.map(label => ({ label, kind: monaco.languages.CompletionItemKind.TypeParameter, insertText: label, range: replacement, detail: 'v0.1 type · checked and compiled by the compiler' }));
      return { suggestions: [...keywords, ...types] };
    }
  });
  monaco.languages.registerHoverProvider('pinguer', {
    provideHover(model, position) {
      const word = model.getWordAtPosition(position)?.word;
      if (!word) return null;
      if (!pinguerKeywords.includes(word) && !pinguerTypes.includes(word)) return null;
      const kind = pinguerKeywords.includes(word) ? 'keyword' : 'specified primitive type';
      return { contents: [{ value: `**${word}** · Pinguer ${kind}\n\nSee the documentation panel for official source links. The compiler checks and compiles it; the compiler does not run in the browser.` }] };
    }
  });
}
