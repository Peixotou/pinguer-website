// The protocol of an isolated compilation service, for a future
// integration. No such service exists, and nothing in the site reads its
// URL or calls this module yet: an integration would read the URL from
// PUBLIC_PINGUER_COMPILER_SERVICE, accept it only through `serviceUrl`,
// and offer only the actions that the service declares for the
// synchronized compiler revision. Every response is validated; nothing is
// assumed.
//
//   GET  <base>/v1/info            → ServiceInfo
//   POST <base>/v1/execute         ServiceRequest → ServiceResponse
//
// The service, not this site, must isolate each request: no network, no
// file system beyond a scratch directory, and limits on CPU time, memory,
// processes and output.

import { capabilities, compilerActions, type CompilerAction, type CompilerCapabilities } from './compiler';

export const serviceLimits = {
  /** The largest source a request carries, in UTF-8 bytes. */
  sourceBytes: 64 * 1024,
  /** The largest standard output or error accepted in a response. */
  outputChars: 1024 * 1024,
  /** The largest response body read, in bytes, before it is decoded. */
  responseBytes: 4 * 1024 * 1024,
  /** How long a request may take before it is abandoned. */
  timeoutMs: 20_000
};

export type ServiceInfo = { revision: string; version: string; actions: CompilerAction[] };
export type ServiceRequest = { action: CompilerAction; source: string };
export type ServiceResponse = { revision: string; action: CompilerAction; exitCode: number; stdout: string; stderr: string };

/**
 * The base URL of a service: an https URL without credentials, query or
 * fragment, or none. Its path ends with `/`, so that `v1/info` is resolved
 * under it rather than beside it.
 */
export function serviceUrl(value: string | undefined): URL | null {
  if (!value) return null;
  let url: URL;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return null;
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url;
}

/** Reads a JSON body of at most `limit` bytes, stopping as soon as it is exceeded. */
async function readJson(response: Response, limit: number): Promise<unknown> {
  const declared = Number(response.headers.get('content-length'));
  if (declared > limit) throw new Error('The compilation service sent an oversized response.');
  const reader = response.body?.getReader();
  if (!reader) return JSON.parse('');
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw new Error('The compilation service sent an oversized response.');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isAction = (value: unknown): value is CompilerAction => typeof value === 'string' && (compilerActions as readonly string[]).includes(value);

export function parseInfo(value: unknown): ServiceInfo {
  if (!isObject(value)) throw new Error('Invalid service information.');
  const { revision, version, actions } = value;
  if (typeof revision !== 'string' || !/^[a-f0-9]{40}$/.test(revision)) throw new Error('The service did not report a full compiler revision.');
  if (typeof version !== 'string' || version.length > 40) throw new Error('The service did not report a compiler version.');
  if (!Array.isArray(actions) || !actions.every(isAction)) throw new Error('The service reported unknown actions.');
  return { revision, version, actions: [...new Set(actions)] };
}

export function parseResponse(value: unknown, request: ServiceRequest, revision: string): ServiceResponse {
  if (!isObject(value)) throw new Error('Invalid service response.');
  const { action, exitCode, stdout, stderr } = value;
  if (value.revision !== revision) throw new Error('The service answered with another compiler revision.');
  if (action !== request.action) throw new Error('The service answered another action.');
  if (typeof exitCode !== 'number' || !Number.isInteger(exitCode)) throw new Error('The service did not report an exit status.');
  for (const stream of [stdout, stderr]) {
    if (typeof stream !== 'string' || stream.length > serviceLimits.outputChars) throw new Error('The service returned invalid or oversized output.');
  }
  return { revision, action: request.action, exitCode, stdout: stdout as string, stderr: stderr as string };
}

/** The capabilities of a service for the synchronized revision: none if it runs another. */
export function serviceCapabilities(info: ServiceInfo): CompilerCapabilities {
  const matches = info.revision === capabilities.sourceRevision;
  const offered = Object.fromEntries(compilerActions.map(action => [action, matches && info.actions.includes(action)])) as Record<CompilerAction, boolean>;
  return { ...capabilities, ...offered, browserCompiler: matches && info.actions.length > 0 };
}

export class ServiceClient {
  constructor(
    private readonly base: URL,
    private readonly fetcher: typeof fetch = fetch,
    private readonly timeoutMs: number = serviceLimits.timeoutMs
  ) {}

  private async request(path: string, init: RequestInit): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetcher(new URL(path, this.base), { ...init, signal: controller.signal, credentials: 'omit', redirect: 'error' });
      if (!response.ok) throw new Error(`The compilation service answered ${response.status}.`);
      return await readJson(response, serviceLimits.responseBytes);
    } finally {
      clearTimeout(timer);
    }
  }

  async info(): Promise<ServiceInfo> {
    return parseInfo(await this.request('v1/info', { method: 'GET' }));
  }

  async execute(request: ServiceRequest, info: ServiceInfo): Promise<ServiceResponse> {
    if (!serviceCapabilities(info)[request.action]) throw new Error(`The service does not offer ${request.action}.`);
    if (new TextEncoder().encode(request.source).length > serviceLimits.sourceBytes) throw new Error('The source exceeds the 64 KiB limit of the service.');
    const body = JSON.stringify({ action: request.action, source: request.source });
    return parseResponse(await this.request('v1/execute', { method: 'POST', headers: { 'content-type': 'application/json' }, body }), request, info.revision);
  }
}
