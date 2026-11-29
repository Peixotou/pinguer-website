import { capabilities } from './compiler';
export type TerminalEntry = { text: string; kind: 'input' | 'output' | 'error' };
export const allowedCommands = ['help', 'clear', 'version', 'check', 'tokens', 'ast', 'build', 'run'] as const;
export type TerminalCommand = typeof allowedCommands[number];
export function runTerminalCommand(input: string): TerminalEntry[] {
  const command = input.trim().toLowerCase();
  if (command === 'clear') return [];
  if (command === 'help') return [{ kind: 'output', text: 'Available here: help, clear, version.\nUnavailable until a browser compiler is integrated: tokens, ast.\nUnavailable in the upstream compiler: check, build, run.\nThis is a closed command interface, not a system shell.' }];
  if (command === 'version') return [{ kind: 'output', text: `Upstream source: Pinguer ${capabilities.version} · revision ${capabilities.sourceRevision.slice(0, 12)}\nBrowser compiler: not integrated.` }];
  if (['tokens', 'ast'].includes(command)) return [{ kind: 'error', text: `${command}: the upstream CLI supports this locally, but no browser compiler is integrated. See Getting Started for local commands.` }];
  if (['check', 'build', 'run'].includes(command)) return [{ kind: 'error', text: `${command}: unavailable in Pinguer 0.1.0-dev. See the roadmap for the planned compiler phase.` }];
  return [{ kind: 'error', text: `Unknown command: ${input.trim() || '(empty)'}. Type help for the allowlist.` }];
}
