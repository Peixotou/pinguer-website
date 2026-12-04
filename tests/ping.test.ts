import { describe, expect, it } from 'vitest';
import manifest from '../src/data/upstream/manifest.json';
import { topicFor, topicHref, topics } from '../src/lib/ping';
import { sourceText } from '../src/lib/content';

const required = [
  'runtime', 'ABI', 'PIR', 'LLVM', 'clang', 'build', 'run', 'compiler driver', 'linker',
  'native executable', 'runtime traps', 'exit status', 'overflow', 'division by zero',
  'invalid shift', 'explicit conversion', 'void', 'float'
];

describe('Ping assistant', () => {
  it('answers every topic of the native toolchain and the runtime', () => {
    for (const keyword of required) {
      const topic = topicFor(keyword);
      expect(topic, keyword).not.toBeNull();
      expect(topic!.summary.length, keyword).toBeGreaterThan(40);
    }
  });

  it('cites only documents imported at the synchronized revision', () => {
    for (const [key, topic] of Object.entries(topics)) {
      expect(Object.hasOwn(manifest.files, topic.path), `${key}: ${topic.path}`).toBe(true);
      expect(topicHref(topic), key).toMatch(/^\/specification\/[a-z0-9-]+\/$/);
    }
  });

  it('links related topics only to topics it knows', () => {
    for (const [key, topic] of Object.entries(topics)) {
      for (const related of topic.related) expect(topicFor(related), `${key} → ${related}`).not.toBeNull();
    }
  });

  it('describes implemented features as implemented', () => {
    for (const [key, topic] of Object.entries(topics)) {
      expect(topic.status, key).not.toMatch(/pending|not implemented|not yet/i);
    }
    expect(topicFor('run')!.status).toContain('does not run in this browser');
    expect(topicFor('runtime traps')!.summary).toContain('101');
    // The example of a trap report is the specification's own.
    expect(sourceText('specifications/ERROR_HANDLING.md')).toContain(topicFor('runtime traps')!.code!);
    expect(topicFor('overflow')!.summary).toContain('certain to execute');
    expect(topicFor('exit status')!.summary).toContain('74');
    expect(topicFor('float')!.summary).toContain('f64');
    expect(topicFor('void')!.summary).toContain('()');
  });

  it('explains diagnostic codes from the registry', () => {
    const topic = topicFor('p6005');
    expect(topic?.title).toBe('P6005');
    expect(topic?.summary).toContain('`clang` failed');
    expect(topic && topicHref(topic)).toBe('/docs/diagnostic-codes/#p6005');
    expect(topicFor('P9999')).toBeNull();
    for (const number of ['1', '4', '6005']) expect(topicFor(number), number).toBeNull();
    expect(topicFor('nothing like this')).toBeNull();
  });
});
