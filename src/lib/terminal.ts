import { actionDescriptions, capabilities, compilerActions, type CompilerAction } from './compiler';
export type TerminalEntry = { text: string; kind: 'input' | 'output' | 'error' };
export const allowedCommands = ['help', 'clear', 'version', 'explorer', ...compilerActions] as const;
export type TerminalCommand = typeof allowedCommands[number];
const isAction = (command: string): command is CompilerAction => (compilerActions as readonly string[]).includes(command);
export function runTerminalCommand(input: string): TerminalEntry[] {
  const command = input.trim().toLowerCase();
  if (command === 'clear') return [];
  if (command === 'help') return [{ kind: 'output', text: `Available here: help, clear, version, explorer.\nCompiler commands: ${compilerActions.join(', ')}. They need the Pinguer compiler, which does not run in this browser; run them locally on a file, for example: pinguer run main.pgr\nThis is a closed command interface, not a system shell.` }];
  if (command === 'version') return [{ kind: 'output', text: `Documentation of Pinguer ${capabilities.version} at revision ${capabilities.sourceRevision.slice(0, 12)}.\nCompiler in this browser: not available (no WebAssembly backend, no compilation service).` }];
  if (command === 'explorer') return [{ kind: 'output', text: 'Recorded output of every compiler stage for the official examples: /explorer/' }];
  if (isAction(command)) {
    return [{ kind: 'error', text: `${command}: unavailable in this browser. Locally, the compiler does this with: ${actionDescriptions[command].command} main.pgr\nRecorded output of the official examples: type explorer.` }];
  }
  return [{ kind: 'error', text: `Unknown command: ${input.trim() || '(empty)'}. Type help for the allowlist.` }];
}
