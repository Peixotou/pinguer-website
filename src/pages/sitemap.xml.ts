import type { APIRoute } from 'astro';
import { sourceDocs } from '../lib/content';
import { docHref, docsNav } from '../lib/docs-nav';
const pages = [
  '/',
  ...docsNav.map(item => docHref(item.slug)),
  '/docs/examples/',
  '/explorer/',
  '/playground/',
  '/specification/',
  '/roadmap/',
  '/changelog/',
  '/contributing/',
  ...sourceDocs.map(doc => doc.href)
];
export const GET: APIRoute = () => new Response(
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
  [...new Set(pages)].map(page => `<url><loc>https://pinguer.com.br${page}</loc></url>`).join('') +
  '</urlset>',
  { headers: { 'Content-Type': 'application/xml; charset=utf-8' } }
);
