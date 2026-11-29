import manifest from '../data/upstream/manifest.json';

export type CompilerCapabilities = {
  browserCompiler: boolean;
  tokens: boolean;
  ast: boolean;
  check: boolean;
  build: boolean;
  run: boolean;
  version: string;
  sourceRevision: string;
};
export type SourceSpan = { start: number; end: number; line: number; column: number };
export type TokenResult = { kind: string; lexeme: string; span: SourceSpan };
export type AstNode = { kind: string; nodeId: number; span: SourceSpan; children: AstNode[] };
export type Diagnostic = { code: string; message: string; span?: SourceSpan };
export type CompilerResult<T> = { value: T; diagnostics: Diagnostic[] };
export interface CompilerAdapter {
  capabilities(): Promise<CompilerCapabilities>;
  version(): Promise<string>;
  tokens(code: string): Promise<CompilerResult<TokenResult[]>>;
  ast(code: string): Promise<CompilerResult<AstNode>>;
  check(code: string): Promise<CompilerResult<void>>;
  build(code: string): Promise<CompilerResult<{ artifactName: string }>>;
  run(code: string): Promise<CompilerResult<{ stdout: string; stderr: string; exitCode: number }>>;
}
export const unavailableReason = 'No compiler is integrated in this browser build. The upstream CLI offers debug tokens and debug ast locally; check, build, and run are not implemented yet.';
export const capabilities: CompilerCapabilities = {
  browserCompiler: false,
  tokens: false,
  ast: false,
  check: false,
  build: false,
  run: false,
  version: manifest.compilerVersion,
  sourceRevision: manifest.revision
};
export class UnavailableCompiler implements CompilerAdapter {
  async capabilities() { return capabilities; }
  async version() { return capabilities.version; }
  async tokens(_code: string): Promise<CompilerResult<TokenResult[]>> { throw new Error(unavailableReason); }
  async ast(_code: string): Promise<CompilerResult<AstNode>> { throw new Error(unavailableReason); }
  async check(_code: string): Promise<CompilerResult<void>> { throw new Error(unavailableReason); }
  async build(_code: string): Promise<CompilerResult<{ artifactName: string }>> { throw new Error(unavailableReason); }
  async run(_code: string): Promise<CompilerResult<{ stdout: string; stderr: string; exitCode: number }>> { throw new Error(unavailableReason); }
}
export const compilerAdapter: CompilerAdapter = new UnavailableCompiler();
