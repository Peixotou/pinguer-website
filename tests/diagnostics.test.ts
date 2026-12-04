import { describe, expect, it } from 'vitest';
import { sourceText } from '../src/lib/content';
import { diagnosticCodes, diagnosticRanges, findDiagnostic } from '../src/lib/diagnostics';

describe('diagnostic code reference', () => {
  it('finds a code however it is written', () => {
    for (const query of ['P6005', 'p6005', '6005', ' P6005 ']) {
      expect(findDiagnostic(query)?.name, query).toBe('CLANG_FAILED');
    }
    expect(findDiagnostic('P0001')?.code).toBe('P0001');
    expect(findDiagnostic('1')?.code).toBe('P0001');
    expect(findDiagnostic('P9999')).toBeUndefined();
    expect(findDiagnostic('overflow')).toBeUndefined();
  });

  it('includes the build and run codes of the native toolchain', () => {
    const codes = diagnosticCodes.map(item => item.code);
    for (let number = 6001; number <= 6009; number++) expect(codes).toContain(`P${number}`);
  });

  it('groups every code under a stage of the documented ranges', () => {
    const ranges = diagnosticRanges(sourceText('docs/architecture/DIAGNOSTICS.md'));
    expect(ranges.map(range => range.stage)).toContain('Code generation, linking');
    expect(ranges.reduce((sum, range) => sum + range.codes.length, 0)).toBe(diagnosticCodes.length);
    const codegen = ranges.find(range => range.first === 6000);
    expect(codegen?.codes.every(item => item.code.startsWith('P6'))).toBe(true);
  });
});
