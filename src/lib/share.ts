export const MAX_SNIPPET_BYTES = 4096;

export function encodeSnippet(code: string): string {
  const bytes = new TextEncoder().encode(code);
  if (bytes.length > MAX_SNIPPET_BYTES) throw new Error('Snippet exceeds the 4 KB share limit.');
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function decodeSnippet(encoded: string): string {
  if (!/^[A-Za-z0-9_-]{1,5462}$/.test(encoded)) throw new Error('Invalid share link.');
  const binary = atob(encoded.replace(/-/g, '+').replace(/_/g, '/'));
  if (binary.length > MAX_SNIPPET_BYTES) throw new Error('Snippet exceeds the 4 KB share limit.');
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export function snippetFromHash(hash: string): string | null {
  if (!hash.startsWith('#code=')) return null;
  return decodeSnippet(hash.slice(6));
}
