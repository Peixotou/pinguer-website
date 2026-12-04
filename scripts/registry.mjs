// Parsing of the compiler's diagnostic code registry.

/**
 * Reads the entries of `define_codes!` in the compiler's code registry:
 * each a constant name, a number and a summary, after its doc comment.
 * Anything else in the block is an error, so a change of its format is
 * noticed instead of silently dropping codes.
 */
export function parseRegistry(text) {
  const start = text.indexOf('define_codes! {\n');
  if (start < 0) throw new Error('Diagnostic registry not found.');
  const lines = text.slice(start).split(/\r?\n/).slice(1);
  const codes = [];
  let doc = [];
  for (const line of lines) {
    if (line === '}') break;
    const trimmed = line.trim();
    const comment = trimmed.match(/^\/\/\/ ?(.*)$/);
    const entry = trimmed.match(/^([A-Z][A-Z0-9_]*) = (\d{1,4}), "((?:[^"\\]|\\.)*)";$/);
    if (comment) {
      doc.push(comment[1]);
    } else if (entry) {
      codes.push({
        code: 'P' + entry[2].padStart(4, '0'),
        name: entry[1],
        summary: entry[3].replace(/\\(.)/g, '$1'),
        description: doc.join(' ').trim()
      });
      doc = [];
    } else if (trimmed === '') {
      doc = [];
    } else {
      throw new Error(`Unexpected line in the diagnostic registry: ${trimmed}`);
    }
  }
  if (codes.length === 0) throw new Error('The diagnostic registry is empty.');
  for (let i = 1; i < codes.length; i++) {
    if (codes[i - 1].code >= codes[i].code) throw new Error(`Diagnostic codes out of order: ${codes[i - 1].code}, ${codes[i].code}`);
  }
  return codes;
}
