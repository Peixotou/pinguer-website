import { readFileSync } from 'node:fs';
import path from 'node:path';
import { Marked } from 'marked';
import sanitizeHtml from 'sanitize-html';
import manifest from '../data/upstream/manifest.json';
import { highlightPinguer } from './highlight';

const dataRoot = path.resolve(process.cwd(), 'src', 'data', 'upstream');
export const compilerRevision = manifest.revision;
export const syncDate = manifest.synchronizedAt;
export type SourceDoc = { path: string; slug: string; title: string; group: string; href: string };

function slugFor(sourcePath: string): string {
  const file = sourcePath.split('/').pop()!.replace(/\.(md|ebnf)$/i, '').toLowerCase().replaceAll('_', '-');
  return sourcePath.startsWith('docs/adr/') ? 'adr-' + file : file;
}

export const sourceDocs: SourceDoc[] = Object.keys(manifest.files)
  .filter(p => p.startsWith('specifications/') || p.startsWith('docs/architecture/') || p.startsWith('docs/adr/'))
  .map(p => ({
    path: p,
    slug: slugFor(p),
    title: titleFor(p),
    group: p.startsWith('specifications/') ? 'Language specification' : p.startsWith('docs/architecture/') ? 'Compiler internals' : 'Architecture decisions',
    href: '/specification/' + slugFor(p) + '/'
  }));

function titleFor(sourcePath: string): string {
  const raw = readFileSync(path.join(dataRoot, sourcePath), 'utf8');
  return raw.match(/^#\s+(.+)$/m)?.[1]?.replace(/\*\*/g, '') ||
    sourcePath.split('/').pop()!.replace(/\.(md|ebnf)$/i, '').replaceAll('_', ' ');
}

export function sourceText(sourcePath: string): string {
  if (!Object.hasOwn(manifest.files, sourcePath)) throw new Error('Unknown imported source: ' + sourcePath);
  return readFileSync(path.join(dataRoot, sourcePath), 'utf8');
}

function linkedPath(from: string, href: string): string {
  if (/^(https?:|mailto:|#)/i.test(href)) return href;
  const [file, anchor] = href.split('#', 2);
  if (!file) return href;
  const target = path.posix.normalize(path.posix.join(path.posix.dirname(from), file));
  if (target === 'ROADMAP.md') return '/roadmap/' + (anchor ? '#' + anchor : '');
  if (target === 'CHANGELOG.md') return '/changelog/' + (anchor ? '#' + anchor : '');
  if (target === 'CONTRIBUTING.md' || target === 'LICENSE') return '/contributing/' + (anchor ? '#' + anchor : '');
  if (target === 'docs/BUILDING.md') return '/docs/getting-started/';
  const doc = sourceDocs.find(item => item.path === target);
  if (doc) return doc.href + (anchor ? '#' + anchor : '');
  return `https://github.com/Peixotou/pinguer/blob/${compilerRevision}/${target}` + (anchor ? '#' + anchor : '');
}

/**
 * Renders an imported document. When it is embedded in a page that has
 * its own headings, `headingOffset` lowers its heading levels and
 * `idPrefix` keeps its heading IDs distinct from the page's.
 */
export function renderMarkdown(sourcePath: string, options: { headingOffset?: number; idPrefix?: string; text?: string } = {}): { html: string; headings: { id: string; text: string; level: number }[] } {
  const { headingOffset = 0, idPrefix = '', text: excerpt } = options;
  const headings: { id: string; text: string; level: number }[] = [];
  const used = new Map<string, number>();
  const marked = new Marked({ gfm: true });
  const renderer = {
    heading(this: { parser: { parseInline(tokens: unknown[]): string } }, { tokens, depth: sourceDepth }: { tokens: unknown[]; depth: number }): string {
      const depth = Math.min(6, sourceDepth + headingOffset);
      const text = this.parser.parseInline(tokens).replace(/<[^>]+>/g, '');
      const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" };
      const plain = text.replace(/&([a-z]+|#\d+);/g, (_, name: string) => entities[name] ?? ' ').trim();
      // As GitHub does, which the imported documents' links are written
      // for: punctuation is removed and each space becomes a hyphen, so
      // "3. Power `**` and `**=` (Planned)" becomes "3-power--and--planned".
      const base = idPrefix + plain.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s/g, '-');
      const count = used.get(base) || 0;
      used.set(base, count + 1);
      const id = base + (count ? '-' + count : '');
      headings.push({ id, text: plain, level: depth });
      return `<h${depth} id="${id}">${text}<a class="heading-link" href="#${id}" aria-label="Link to ${plain.replace(/"/g, '&quot;')}">#</a></h${depth}>`;
    },
    link(this: { parser: { parseInline(tokens: unknown[]): string } }, { href, title, tokens }: { href: string; title?: string | null; tokens: unknown[] }): string {
      const label = this.parser.parseInline(tokens);
      const safeHref = linkedPath(sourcePath, href).replace(/"/g, '&quot;');
      return `<a href="${safeHref}"${title ? ` title="${title.replace(/"/g, '&quot;')}"` : ''}>${label}</a>`;
    },
    code({ text, lang }: { text: string; lang?: string }): string {
      const escape = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
      const language = lang?.toLowerCase().split(/\s+/)[0] || '';
      const code = language === 'pinguer' || language === 'pgr' ? highlightPinguer(text) : escape(text);
      return `<pre><code class="language-${escape(language)}">${code}</code></pre>`;
    }
  };
  marked.use({ renderer: renderer as never });
  const raw = excerpt ?? (sourcePath.endsWith('.ebnf') || sourcePath.endsWith('.pgr')
    ? ['```text', sourceText(sourcePath), '```'].join('\n')
    : sourceText(sourcePath));
  const html = sanitizeHtml(marked.parse(raw) as string, {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, 'img', 'h1', 'h2', 'del'],
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      '*': ['id', 'class'],
      a: ['href', 'title', 'aria-label'],
      img: ['src', 'alt', 'width', 'height']
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: { img: ['https'] }
  });
  return { html, headings };
}

/**
 * The lines of an imported document from the first one containing `from`
 * to the first one at or after it containing `to`, without their common
 * indentation. Fails if either is missing, so that a page quoting a
 * passage notices when the passage changes.
 */
export function excerpt(sourcePath: string, from: string, to: string): string {
  const lines = sourceText(sourcePath).split('\n');
  const start = lines.findIndex(line => line.includes(from));
  if (start < 0) throw new Error(`${sourcePath} no longer contains "${from}".`);
  const end = lines.findIndex((line, index) => index >= start && line.includes(to));
  if (end < 0) throw new Error(`${sourcePath} no longer contains "${to}" after "${from}".`);
  const chosen = lines.slice(start, end + 1);
  const indent = Math.min(...chosen.filter(line => line.trim()).map(line => line.match(/^ */)![0].length));
  return chosen.map(line => line.slice(indent)).join('\n');
}

/** Renders a passage of an imported document, as `excerpt` selects it. */
export function renderExcerpt(sourcePath: string, from: string, to: string): string {
  return renderMarkdown(sourcePath, { text: excerpt(sourcePath, from, to) }).html;
}
