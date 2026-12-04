import registry from '../data/upstream/diagnostics.json';

export type DiagnosticCode = { code: string; name: string; summary: string; description: string };
export type DiagnosticRange = { first: number; stage: string; codes: DiagnosticCode[] };

/** The compiler's registry of diagnostic codes, at the synchronized revision. */
export const diagnosticCodes: DiagnosticCode[] = registry;

/** The registry entry of `code`, written `P6005`, `p6005` or `6005`. */
export function findDiagnostic(code: string): DiagnosticCode | undefined {
  const match = code.trim().match(/^p?(\d{1,4})$/i);
  if (!match) return undefined;
  const normalized = 'P' + match[1]!.padStart(4, '0');
  return diagnosticCodes.find(item => item.code === normalized);
}

/**
 * Groups the codes by the ranges of the registry table in DIAGNOSTICS.md
 * (`| P1001–P1999 | Lexical analysis | … |`), so that the stage names are
 * the compiler's own.
 */
export function diagnosticRanges(diagnosticsDoc: string): DiagnosticRange[] {
  const ranges = [...diagnosticsDoc.matchAll(/^\| P(\d)00[01]–P\d999 \| ([^|]+?) \|/gm)].map(match => ({
    first: Number(match[1]) * 1000,
    stage: match[2]!.trim(),
    codes: [] as DiagnosticCode[]
  }));
  for (const item of diagnosticCodes) {
    const number = Number(item.code.slice(1));
    const range = ranges.find(candidate => number >= Math.max(candidate.first, 1) && number <= candidate.first + 999);
    if (!range) throw new Error(`${item.code} is outside every documented range.`);
    range.codes.push(item);
  }
  return ranges;
}
