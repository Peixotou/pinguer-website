import { describe, expect, it } from 'vitest';
import manifest from '../src/data/upstream/manifest.json';
import { ServiceClient, parseInfo, parseResponse, serviceCapabilities, serviceLimits, serviceUrl } from '../src/lib/compiler-service';

const revision = manifest.revision;
const info = { revision, version: '0.1.0-dev', actions: ['check', 'run'] as const };

describe('compilation service protocol', () => {
  it('is off unless an https URL without credentials is configured', () => {
    expect(serviceUrl(undefined)).toBeNull();
    expect(serviceUrl('')).toBeNull();
    expect(serviceUrl('http://compiler.example')).toBeNull();
    expect(serviceUrl('https://user:secret@compiler.example')).toBeNull();
    expect(serviceUrl('https://compiler.example/?token=x')).toBeNull();
    expect(serviceUrl('not a url')).toBeNull();
    expect(serviceUrl('https://compiler.example/api/')?.href).toBe('https://compiler.example/api/');
    expect(serviceUrl('https://compiler.example/api')?.href).toBe('https://compiler.example/api/');
  });

  it('accepts only well-formed service information', () => {
    expect(parseInfo({ ...info, actions: ['check', 'check'] }).actions).toEqual(['check']);
    expect(() => parseInfo({ ...info, revision: 'a840726' })).toThrow(/full compiler revision/);
    expect(() => parseInfo({ ...info, actions: ['shell'] })).toThrow(/unknown actions/);
    expect(() => parseInfo(null)).toThrow();
  });

  it('offers only the declared actions of the synchronized revision', () => {
    const offered = serviceCapabilities(parseInfo(info));
    expect(offered.check).toBe(true);
    expect(offered.run).toBe(true);
    expect(offered.build).toBe(false);
    expect(offered.browserCompiler).toBe(true);
    const other = serviceCapabilities(parseInfo({ ...info, revision: 'f'.repeat(40) }));
    expect(other.check).toBe(false);
    expect(other.browserCompiler).toBe(false);
  });

  it('rejects responses that do not answer the request', () => {
    const request = { action: 'run' as const, source: 'func main() {}' };
    const good = { revision, action: 'run', exitCode: 0, stdout: 'Hello\n', stderr: '' };
    expect(parseResponse(good, request, revision).stdout).toBe('Hello\n');
    expect(() => parseResponse({ ...good, revision: 'f'.repeat(40) }, request, revision)).toThrow(/another compiler revision/);
    expect(() => parseResponse({ ...good, action: 'check' }, request, revision)).toThrow(/another action/);
    expect(() => parseResponse({ ...good, exitCode: '0' }, request, revision)).toThrow(/exit status/);
    expect(() => parseResponse({ ...good, stdout: 'x'.repeat(serviceLimits.outputChars + 1) }, request, revision)).toThrow(/oversized/);
  });

  it('sends nothing for an action the service does not offer or an oversized source', async () => {
    let calls = 0;
    const fetcher = (async () => { calls++; return new Response('{}'); }) as typeof fetch;
    const client = new ServiceClient(new URL('https://compiler.example/'), fetcher);
    const declared = parseInfo(info);
    await expect(client.execute({ action: 'build', source: '' }, declared)).rejects.toThrow(/does not offer build/);
    await expect(client.execute({ action: 'run', source: 'x'.repeat(serviceLimits.sourceBytes + 1) }, declared)).rejects.toThrow(/64 KiB/);
    expect(calls).toBe(0);
  });

  it('posts the request without credentials and validates the answer', async () => {
    const seen: { url: string; init?: RequestInit }[] = [];
    const fetcher = (async (url: URL | RequestInfo, init?: RequestInit) => {
      seen.push({ url: String(url), init });
      return new Response(JSON.stringify({ revision, action: 'check', exitCode: 1, stdout: '', stderr: 'error[P4001]' }));
    }) as typeof fetch;
    const client = new ServiceClient(new URL('https://compiler.example/api/'), fetcher);
    const result = await client.execute({ action: 'check', source: 'func main() {}' }, parseInfo(info));
    expect(result.exitCode).toBe(1);
    expect(seen[0]?.url).toBe('https://compiler.example/api/v1/execute');
    expect(seen[0]?.init?.credentials).toBe('omit');
    expect(seen[0]?.init?.redirect).toBe('error');
    expect(JSON.parse(String(seen[0]?.init?.body))).toEqual({ action: 'check', source: 'func main() {}' });
  });

  it('fails on an error status, an oversized body and a service that does not answer', async () => {
    const declared = parseInfo(info);
    const request = { action: 'check' as const, source: '' };
    const failing = new ServiceClient(new URL('https://compiler.example/'), (async () => new Response('busy', { status: 503 })) as typeof fetch);
    await expect(failing.execute(request, declared)).rejects.toThrow(/answered 503/);
    const huge = new ServiceClient(new URL('https://compiler.example/'), (async () => new Response('x'.repeat(serviceLimits.responseBytes + 1))) as typeof fetch);
    await expect(huge.execute(request, declared)).rejects.toThrow(/oversized response/);
    const silent = (async (_url: URL | RequestInfo, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
    })) as typeof fetch;
    const slow = new ServiceClient(new URL('https://compiler.example/'), silent, 20);
    await expect(slow.execute(request, declared)).rejects.toThrow(/aborted/);
  });
});
