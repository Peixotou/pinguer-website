import { describe, expect, it } from 'vitest';
import { allowedCommands, runTerminalCommand } from '../src/lib/terminal';
import { capabilities } from '../src/lib/compiler';
describe('closed playground command interface', () => {
  it('reports the actual version and unavailable compiler capabilities', () => {
    expect(runTerminalCommand('version')[0]?.text).toContain('0.1.0-dev');
    expect(capabilities.tokens).toBe(false);
    expect(capabilities.ast).toBe(false);
    expect(capabilities.check).toBe(false);
    expect(capabilities.run).toBe(false);
    expect(runTerminalCommand('run')[0]?.kind).toBe('error');
    expect(runTerminalCommand('tokens')[0]?.text).toContain('no browser compiler');
  });
  it('does not execute or claim success for arbitrary shell commands', () => {
    expect(allowedCommands).not.toContain('rm');
    expect(runTerminalCommand('rm -rf /')[0]?.text).toContain('Unknown command');
    expect(runTerminalCommand('check')[0]?.text).not.toContain('Compilation successful');
    expect(runTerminalCommand('clear')).toEqual([]);
  });
});
