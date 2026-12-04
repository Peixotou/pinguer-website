export type SearchItem = { title: string; path: string; href: string; category: string; text: string };

/** The site's own guide pages, which the imported documents do not include. */
export const sitePages: SearchItem[] = [
  { title: 'Getting Started', path: 'site:/docs/getting-started/', href: '/docs/getting-started/', category: 'Guides', text: 'Install and build the compiler from source: requirements Rust clang runtime library; run a program, build an executable, how pinguer finds clang, tested platforms.' },
  { title: 'CLI Reference', path: 'site:/docs/cli/', href: '/docs/cli/', category: 'Guides', text: 'Commands of pinguer: check, build, run, debug tokens, debug ast, debug pir, debug llvm; options and exit status.' },
  { title: 'Compiler Explorer', path: 'site:/explorer/', href: '/explorer/', category: 'Guides', text: 'Recorded output of the compiler for the official examples: source, tokens, AST, diagnostics, PIR, LLVM IR and program output.' },
  { title: 'Language Decisions', path: 'site:/docs/decisions/', href: '/docs/decisions/', category: 'Guides', text: 'void and float aliases, identity conversions, while true loops, floating-point output, string ordering, runtime traps, exit status 101 and 74.' },
  { title: 'Diagnostic Codes', path: 'site:/docs/diagnostic-codes/', href: '/docs/diagnostic-codes/', category: 'Guides', text: 'Every diagnostic code of the compiler registry, from P0001 to P6009, by stage, with build errors.' }
];

/** The imported index with the site's own pages. */
export const withSitePages = (items: SearchItem[]): SearchItem[] => [...sitePages, ...items];

const aliases: Record<string, string[]> = {
  let: ['immutable', 'binding', 'mutability'],
  var: ['mutable', 'binding', 'mutability'],
  const: ['compile-time', 'constant'],
  func: ['function', 'parameters', 'return'],
  ast: ['abstract syntax tree', 'parser'],
  'std.io': ['print', 'println', 'standard library'],
  overflow: ['checked arithmetic', 'integer'],
  diagnostics: ['error', 'codes'],
  compiler: ['architecture', 'lexer', 'parser'],
  int: ['integer', 'type'],
  u8: ['integer', 'primitive'],
  runtime: ['runtime library', 'trap', 'pinguer_rt'],
  abi: ['application binary interface', 'runtime interface'],
  pir: ['pinguer ir', 'intermediate representation', 'lowering'],
  llvm: ['llvm ir', 'code generation'],
  clang: ['pinguer_clang', 'llvm', 'linker'],
  build: ['pinguer build', 'executable', 'clang'],
  run: ['pinguer run', 'executable', 'exit status'],
  driver: ['compiler driver', 'pipeline'],
  linker: ['link', 'clang', 'runtime library'],
  executable: ['native executable', 'pinguer build'],
  trap: ['traps', 'integer overflow', 'exit status 101'],
  traps: ['trap', 'integer overflow', 'exit status 101'],
  'exit status': ['101', '74', 'status'],
  'division by zero': ['remainder by zero', 'trap'],
  shift: ['shift amount out of range', 'trap'],
  conversion: ['conversions', 'as', 'conversion out of range'],
  void: ['unit type', '()'],
  float: ['f64', 'alias']
};
function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const rows = Array.from({ length: a.length + 1 }, (_, i) => i);
  for (let j = 1; j <= b.length; j++) {
    let previous = rows[0]!;
    rows[0] = j;
    for (let i = 1; i <= a.length; i++) {
      const hold = rows[i]!;
      rows[i] = Math.min(rows[i]! + 1, rows[i - 1]! + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = hold;
    }
  }
  return rows[a.length]!;
}
export function search(items: SearchItem[], query: string): SearchItem[] {
  const term = query.trim().toLowerCase();
  if (!term) return [];
  const terms = [term, ...(aliases[term] || [])];
  return items.map(item => {
    const title = item.title.toLowerCase();
    const path = item.path.toLowerCase();
    const text = item.text.toLowerCase();
    let score = 0;
    for (const needle of terms) {
      if (title === needle) score += 120;
      else if (title.startsWith(needle)) score += 80;
      else if (title.includes(needle)) score += 50;
      if (path.includes(needle)) score += 32;
      const count = text.split(needle).length - 1;
      score += Math.min(count, 8) * 3;
    }
    if (!score && term.length > 3) {
      const words = title.split(/[^a-z0-9]+/);
      if (words.some(word => distance(term, word) <= 1)) score = 6;
    }
    return { item, score };
  }).filter(result => result.score > 0).sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title)).map(result => result.item);
}
