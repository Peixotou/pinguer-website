import { describe, expect, it } from 'vitest';
import manifest from '../src/data/upstream/manifest.json';
import recording from '../src/data/recorded/examples.json';
import { sourceText } from '../src/lib/content';

const stages = ['tokens', 'ast', 'check', 'pir', 'llvm', 'run'];
const sample = (id: string) => recording.samples.find(item => item.id === id)!;
const output = (id: string, stage: string) => sample(id).outputs.find(item => item.stage === stage)!;

describe('recorded compiler output', () => {
  it('is labelled and recorded at the synchronized revision', () => {
    expect(recording.label).toBe('Recorded Example Output');
    expect(recording.revision).toBe(manifest.revision);
    expect(recording.compiler).toBe(`pinguer ${manifest.compilerVersion}`);
    expect(recording.target).toMatch(/^[a-z0-9_]+-[a-z0-9_]+-[a-z0-9_]+(-[a-z0-9_]+)?$/);
    expect(Date.parse(recording.recordedAt)).not.toBeNaN();
  });

  it('records the official examples as they are in the compiler repository', () => {
    expect(sample('hello').source).toBe(sourceText('examples/hello.pgr'));
    expect(sample('fibonacci').source).toBe(sourceText('examples/fibonacci.pgr'));
    expect(sourceText('README.md')).toContain('let x: bool = 1');
    expect(sample('type-error').source).toContain('let x: bool = 1');
  });

  it('records every stage with the command that produced it', () => {
    for (const item of recording.samples) {
      expect(item.outputs.map(entry => entry.stage)).toEqual(stages);
      for (const entry of item.outputs) expect(entry.command).toBe(`pinguer ${entry.stage === 'check' || entry.stage === 'run' ? entry.stage : `debug ${entry.stage}`} ${item.file}`);
    }
  });

  it('records programs that ran and a program that was refused', () => {
    expect(output('hello', 'run')).toMatchObject({ status: 0, stdout: 'Hello, Pinguer!\n', stderr: '' });
    expect(output('fibonacci', 'run').stdout).toMatch(/^0: 0\n1: 1\n[\s\S]*\n20: 6765\ntrue\n$/);
    expect(output('type-error', 'check').status).toBe(1);
    expect(output('type-error', 'check').stderr).toContain('error[P4001]: expected `bool`, found `i64`');
    expect(output('type-error', 'run').status).toBe(1);
    expect(output('type-error', 'pir').stdout).toBe('');
    expect(output('hello', 'llvm').stdout).toContain(`target triple = "${recording.target}"`);
  });
});
