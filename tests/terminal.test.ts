import { describe, expect, it } from 'vitest';
import { allowedCommands, runTerminalCommand } from '../src/lib/terminal';
import { capabilities, compilerActions, unavailableReason } from '../src/lib/compiler';
import manifest from '../src/data/upstream/manifest.json';
describe('closed playground command interface', () => {
  it('reports the documented version and that no compiler runs in the browser', () => {
    const version = runTerminalCommand('version')[0]?.text;
    expect(version).toContain('0.1.0-dev');
    expect(version).toContain(manifest.revision.slice(0, 12));
    expect(version).toContain('not available');
    expect(capabilities.browserCompiler).toBe(false);
    for (const action of compilerActions) expect(capabilities[action], action).toBe(false);
    expect(unavailableReason).toContain('no WebAssembly backend');
  });
  it('explains every compiler command without claiming a result', () => {
    for (const action of compilerActions) {
      const [entry] = runTerminalCommand(action);
      expect(entry?.kind, action).toBe('error');
      expect(entry?.text, action).toContain('unavailable in this browser');
      expect(entry?.text, action).toMatch(/pinguer (debug )?[a-z]+ main\.pgr/);
      expect(entry?.text, action).not.toMatch(/success|compiled|finished/i);
    }
    expect(runTerminalCommand('pir')[0]?.text).toContain('pinguer debug pir main.pgr');
    expect(runTerminalCommand('explorer')[0]?.text).toContain('/explorer/');
  });
  it('does not execute or claim success for arbitrary shell commands', () => {
    expect(allowedCommands).not.toContain('rm');
    expect(runTerminalCommand('rm -rf /')[0]?.text).toContain('Unknown command');
    expect(runTerminalCommand('pinguer run main.pgr')[0]?.text).toContain('Unknown command');
    expect(runTerminalCommand('clear')).toEqual([]);
  });
});
