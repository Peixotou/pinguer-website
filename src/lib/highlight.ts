import { pinguerKeywords, pinguerTypes } from './pinguer-language';

const keywordSet = new Set(pinguerKeywords);
const typeSet = new Set(pinguerTypes);
const tokenPattern = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:0x[\da-fA-F_]+|0b[01_]+|\d[\d_]*(?:\.\d[\d_]*)?)\b|\b[A-Za-z_]\w*\b|[=<>!+*\/%&|^~?:.-]+/g;
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);

export function highlightPinguer(code: string): string {
  let html = '';
  let end = 0;
  for (const match of code.matchAll(tokenPattern)) {
    const start = match.index;
    const value = match[0];
    html += escapeHtml(code.slice(end, start));
    const kind = value.startsWith('//') || value.startsWith('/*') ? 'comment' :
      value.startsWith('"') || value.startsWith("'") ? 'string' :
      /^\d/.test(value) ? 'number' :
      keywordSet.has(value) ? 'keyword' :
      typeSet.has(value) ? 'type' :
      /^[=<>!+*\/%&|^~?:.-]/.test(value) ? 'operator' : null;
    html += kind ? `<span class="token-${kind}">${escapeHtml(value)}</span>` : escapeHtml(value);
    end = start + value.length;
  }
  return html + escapeHtml(code.slice(end));
}
