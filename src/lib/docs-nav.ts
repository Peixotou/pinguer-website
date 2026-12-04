export const docsNav = [
  { slug: '', title: 'Overview', group: 'Start here' },
  { slug: 'getting-started', title: 'Getting Started', group: 'Start here' },
  { slug: 'language', title: 'Language Guide', group: 'Language' },
  { slug: 'standard-library', title: 'Standard Library', group: 'Language' },
  { slug: 'decisions', title: 'Language Decisions', group: 'Language' },
  { slug: 'cli', title: 'CLI Reference', group: 'Compiler' },
  { slug: 'compiler', title: 'Compiler Internals', group: 'Compiler' },
  { slug: 'diagnostics', title: 'Diagnostics', group: 'Compiler' },
  { slug: 'diagnostic-codes', title: 'Diagnostic Codes', group: 'Compiler' }
] as const;
export type DocSlug = typeof docsNav[number]['slug'];
export const docHref = (slug: string) => slug ? `/docs/${slug}/` : '/docs/';
