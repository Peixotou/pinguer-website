export type SearchItem = { title: string; path: string; href: string; category: string; text: string };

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
  u8: ['integer', 'primitive']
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
