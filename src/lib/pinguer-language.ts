import type * as Monaco from 'monaco-editor';
import { completionsAt, type CompletionKind } from './completions';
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
  const kinds: Record<CompletionKind, Monaco.languages.CompletionItemKind> = {
    keyword: monaco.languages.CompletionItemKind.Keyword,
    type: monaco.languages.CompletionItemKind.TypeParameter,
    function: monaco.languages.CompletionItemKind.Function,
    variable: monaco.languages.CompletionItemKind.Variable,
    module: monaco.languages.CompletionItemKind.Module,
    snippet: monaco.languages.CompletionItemKind.Snippet
  };
  monaco.languages.registerCompletionItemProvider('pinguer', {
    // `io.` opens the members of the module as it is typed.
    triggerCharacters: ['.'],
    provideCompletionItems(model, position) {
      const word = model.getWordUntilPosition(position);
      const range = { startLineNumber: position.lineNumber, endLineNumber: position.lineNumber, startColumn: word.startColumn, endColumn: word.endColumn };
      const suggestions = completionsAt(model.getValue(), model.getOffsetAt(position)).map(item => ({
        label: item.label,
        kind: kinds[item.kind],
        insertText: item.insertText,
        insertTextRules: item.snippet ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet : undefined,
        detail: item.detail,
        documentation: item.documentation ? { value: item.documentation } : undefined,
        filterText: item.filterText,
        sortText: item.sortText,
        range
      }));
      return { suggestions };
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
