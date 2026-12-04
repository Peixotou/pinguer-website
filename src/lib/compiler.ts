import manifest from '../data/upstream/manifest.json';

/** The compiler operations that the website could offer on code that a visitor writes. */
export const compilerActions = ['check', 'tokens', 'ast', 'pir', 'llvm', 'build', 'run'] as const;
export type CompilerAction = typeof compilerActions[number];

export type CompilerCapabilities = Record<CompilerAction, boolean> & {
  /** Whether any compiler is reachable from this site. */
  browserCompiler: boolean;
  version: string;
  sourceRevision: string;
};
export type SourceSpan = { start: number; end: number; line: number; column: number };
export type TokenResult = { kind: string; lexeme: string; span: SourceSpan };
export type AstNode = { kind: string; nodeId: number; span: SourceSpan; children: AstNode[] };
export type Diagnostic = { code: string; message: string; span?: SourceSpan };
export type CompilerResult<T> = { value: T; diagnostics: Diagnostic[] };
export type CommandOutput = { stdout: string; stderr: string; exitCode: number };
export interface CompilerAdapter {
  capabilities(): Promise<CompilerCapabilities>;
  version(): Promise<string>;
  tokens(code: string): Promise<CompilerResult<TokenResult[]>>;
  ast(code: string): Promise<CompilerResult<AstNode>>;
  check(code: string): Promise<CompilerResult<void>>;
  pir(code: string): Promise<CompilerResult<string>>;
  llvm(code: string): Promise<CompilerResult<string>>;
  build(code: string): Promise<CompilerResult<{ artifactName: string }>>;
  run(code: string): Promise<CompilerResult<CommandOutput>>;
}

/**
 * Why the site cannot run the compiler on a visitor's code. The compiler
 * itself checks, builds and runs programs, but only as a native program
 * on the visitor's machine.
 */
export const unavailableReason = 'This site does not run the Pinguer compiler: the compiler has no WebAssembly backend, and no isolated compilation service is connected. Build the compiler locally to check, build and run programs; the Compiler Explorer shows recorded output of the official examples.';

/** What each action would be, for the reasons shown on disabled controls. */
export const actionDescriptions: Record<CompilerAction, { label: string; command: string }> = {
  check: { label: 'Check', command: 'pinguer check' },
  tokens: { label: 'Tokens', command: 'pinguer debug tokens' },
  ast: { label: 'AST', command: 'pinguer debug ast' },
  pir: { label: 'PIR', command: 'pinguer debug pir' },
  llvm: { label: 'LLVM IR', command: 'pinguer debug llvm' },
  build: { label: 'Build', command: 'pinguer build' },
  run: { label: 'Run', command: 'pinguer run' }
};

export const capabilities: CompilerCapabilities = {
  browserCompiler: false,
  check: false,
  tokens: false,
  ast: false,
  pir: false,
  llvm: false,
  build: false,
  run: false,
  version: manifest.compilerVersion,
  sourceRevision: manifest.revision
};

/** The compiler of a site without one: every operation fails with the reason. */
export class UnavailableCompiler implements CompilerAdapter {
  async capabilities() { return capabilities; }
  async version() { return capabilities.version; }
  async tokens(_code: string): Promise<CompilerResult<TokenResult[]>> { throw new Error(unavailableReason); }
  async ast(_code: string): Promise<CompilerResult<AstNode>> { throw new Error(unavailableReason); }
  async check(_code: string): Promise<CompilerResult<void>> { throw new Error(unavailableReason); }
  async pir(_code: string): Promise<CompilerResult<string>> { throw new Error(unavailableReason); }
  async llvm(_code: string): Promise<CompilerResult<string>> { throw new Error(unavailableReason); }
  async build(_code: string): Promise<CompilerResult<{ artifactName: string }>> { throw new Error(unavailableReason); }
  async run(_code: string): Promise<CompilerResult<CommandOutput>> { throw new Error(unavailableReason); }
}
export const compilerAdapter: CompilerAdapter = new UnavailableCompiler();
