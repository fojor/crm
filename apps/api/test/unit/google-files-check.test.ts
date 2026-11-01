import { describe, it, expect, vi } from 'vitest';
import {
  checkGoogleFile,
  consumeLinkCheck,
  checkLinkedFile,
  LINK_CHECK_TIMEOUT_MS,
  LINK_CHECKS_PER_MINUTE,
} from '../../src/services/google-files';

/*
 * R1/R2 spike (2026-11-01, unauthenticated curl, redirects not followed):
 *   GET https://docs.google.com/document/d/<nonexistent id>/export?format=txt     → 404, no Location
 *   GET https://docs.google.com/spreadsheets/d/<nonexistent id>/export?format=csv → 404, no Location
 * Consistent with ADR-0006 («404 → not shared»). Not yet observed — needs the owner's real files:
 * a shared Doc, a shared Sheet, a private file, and an uploaded .xlsx/.docx opened in Google (R2).
 */

const ID = '1AbC-dEf_GhIjKlMnOpQrStUvWxYz0123456789';

function response(status: number, init: { location?: string; body?: string } = {}) {
  const headers = new Headers(init.location ? { location: init.location } : {});
  return new Response(status === 204 || (status >= 300 && status < 400) ? null : (init.body ?? 'x'), { status, headers });
}

function fakeRedis(opts: { failWith?: Error } = {}) {
  const counts = new Map<string, number>();
  const expiries = new Map<string, number>();
  return {
    counts,
    expiries,
    incr: vi.fn(async (key: string) => {
      if (opts.failWith) throw opts.failWith;
      const n = (counts.get(key) ?? 0) + 1;
      counts.set(key, n);
      return n;
    }),
    expire: vi.fn(async (key: string, seconds: number) => {
      expiries.set(key, seconds);
      return 1;
    }),
  };
}

describe('checkGoogleFile — ADR-0006 outcome mapping', () => {
  it('builds the export URL on docs.google.com from the id, no redirects, no credentials', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(response(200));

    await checkGoogleFile('doc', ID, { fetchImpl });
    await checkGoogleFile('sheet', ID, { fetchImpl });

    const [docUrl, init] = fetchImpl.mock.calls[0];
    expect(docUrl).toBe(`https://docs.google.com/document/d/${ID}/export?format=txt`);
    expect(fetchImpl.mock.calls[1][0]).toBe(`https://docs.google.com/spreadsheets/d/${ID}/export?format=csv`);
    expect(init.redirect).toBe('manual');
    expect(init.credentials).toBe('omit');
    expect(init.headers).toBeUndefined();
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('AC-09 / AC-10: 200 → readable', async () => {
    expect(await checkGoogleFile('doc', ID, { fetchImpl: vi.fn().mockResolvedValue(response(200)) })).toEqual({ status: 'readable' });
  });

  it('reads at most the first kilobytes of a large body', async () => {
    let pulled = 0;
    const body = new ReadableStream({
      pull(controller) {
        pulled += 1;
        controller.enqueue(new Uint8Array(64 * 1024));
        if (pulled > 100) controller.close();
      },
    });
    const fetchImpl = vi.fn().mockResolvedValue(new Response(body, { status: 200 }));

    expect(await checkGoogleFile('sheet', ID, { fetchImpl })).toEqual({ status: 'readable' });
    expect(pulled).toBeLessThanOrEqual(2);
  });

  it.each([
    ['redirect to Google sign-in', response(302, { location: 'https://accounts.google.com/ServiceLogin?continue=x' })],
    ['401', response(401)],
    ['403', response(403)],
    ['404', response(404)],
  ])('AC-11: %s → not_shared (redirect not followed)', async (_label, res) => {
    const fetchImpl = vi.fn().mockResolvedValue(res);
    expect(await checkGoogleFile('doc', ID, { fetchImpl })).toEqual({ status: 'not_shared' });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('T19: 307 to a googleusercontent.com export host (sheet) → readable, no hop followed', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(response(307, { location: 'https://doc-08-4o-sheets.googleusercontent.com/export/abc?format=csv' }));
    expect(await checkGoogleFile('sheet', ID, { fetchImpl })).toEqual({ status: 'readable' });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('T19: 307 to a googleusercontent.com export host (doc) → readable, no hop followed', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(response(307, { location: 'https://doc-0g-3o-docstext.googleusercontent.com/export/abc?format=txt' }));
    expect(await checkGoogleFile('doc', ID, { fetchImpl })).toEqual({ status: 'readable' });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['non-https googleusercontent', 'http://doc-x.googleusercontent.com/export/abc'],
    ['foreign host with googleusercontent.com in the path', 'https://evil.example.com/googleusercontent.com/export/abc'],
    ['lookalike host', 'https://googleusercontent.com.evil.com/export/abc'],
    ['lookalike suffix', 'https://evilgoogleusercontent.com/export/abc'],
  ])('T19: 307 to %s → cannot_check (upstream_unavailable)', async (_label, location) => {
    const fetchImpl = vi.fn().mockResolvedValue(response(307, { location }));
    expect(await checkGoogleFile('doc', ID, { fetchImpl })).toEqual({
      status: 'cannot_check',
      reason: 'upstream_unavailable',
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('T19: 307 to accounts.google.com still → not_shared', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(response(307, { location: 'https://accounts.google.com/ServiceLogin?continue=x' }));
    expect(await checkGoogleFile('sheet', ID, { fetchImpl })).toEqual({ status: 'not_shared' });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['429', () => Promise.resolve(response(429))],
    ['500', () => Promise.resolve(response(500))],
    ['503', () => Promise.resolve(response(503))],
    ['network error', () => Promise.reject(new TypeError('fetch failed'))],
  ])('AC-11b: %s → cannot_check (upstream_unavailable)', async (_label, impl) => {
    expect(await checkGoogleFile('doc', ID, { fetchImpl: vi.fn(impl) })).toEqual({
      status: 'cannot_check',
      reason: 'upstream_unavailable',
    });
  });

  it('AC-11b: a stalled Google answers cannot_check within the budget', async () => {
    const stalled = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal!.addEventListener('abort', () => reject(init.signal!.reason));
        }),
    );
    const started = Date.now();

    const result = await checkGoogleFile('doc', ID, { fetchImpl: stalled, timeoutMs: 50 });

    expect(result).toEqual({ status: 'cannot_check', reason: 'upstream_unavailable' });
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it('the default budget is ~4 s', () => {
    expect(LINK_CHECK_TIMEOUT_MS).toBe(4000);
  });
});

describe('consumeLinkCheck — 10 per minute per Shop, fail closed', () => {
  it('allows 10 checks in a minute and refuses the 11th as rate_limited', async () => {
    const redis = fakeRedis();
    const now = Date.UTC(2026, 10, 1, 12, 0, 30);
    for (let i = 0; i < LINK_CHECKS_PER_MINUTE; i += 1) {
      expect(await consumeLinkCheck(redis as any, 'sell_1', now)).toEqual({ ok: true });
    }
    expect(await consumeLinkCheck(redis as any, 'sell_1', now)).toEqual({ ok: false, reason: 'rate_limited' });
    expect(LINK_CHECKS_PER_MINUTE).toBe(10);
  });

  it('keys by Shop and minute with a 60 s expiry', async () => {
    const redis = fakeRedis();
    const now = Date.UTC(2026, 10, 1, 12, 0, 30);
    await consumeLinkCheck(redis as any, 'sell_1', now);
    await consumeLinkCheck(redis as any, 'sell_2', now);
    await consumeLinkCheck(redis as any, 'sell_1', now + 60_000);

    expect(redis.counts.size).toBe(3);
    expect([...redis.expiries.values()]).toEqual([60, 60, 60]);
  });

  it('Redis unavailable → upstream_unavailable (the limit is never skipped)', async () => {
    const redis = fakeRedis({ failWith: new Error('Connection is closed.') });
    expect(await consumeLinkCheck(redis as any, 'sell_1')).toEqual({ ok: false, reason: 'upstream_unavailable' });
  });
});

describe('checkLinkedFile — limit first, then the check', () => {
  it('the 11th check makes no outbound request', async () => {
    const redis = fakeRedis();
    const fetchImpl = vi.fn().mockResolvedValue(response(200));
    for (let i = 0; i < 10; i += 1) await checkLinkedFile(redis as any, 'sell_1', 'doc', ID, { fetchImpl });
    fetchImpl.mockClear();

    expect(await checkLinkedFile(redis as any, 'sell_1', 'doc', ID, { fetchImpl })).toEqual({
      status: 'cannot_check',
      reason: 'rate_limited',
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('Redis down makes no outbound request', async () => {
    const fetchImpl = vi.fn();
    expect(
      await checkLinkedFile(fakeRedis({ failWith: new Error('down') }) as any, 'sell_1', 'sheet', ID, { fetchImpl }),
    ).toEqual({ status: 'cannot_check', reason: 'upstream_unavailable' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('a check within the limit returns the Google outcome', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(response(403));
    expect(await checkLinkedFile(fakeRedis() as any, 'sell_1', 'sheet', ID, { fetchImpl })).toEqual({ status: 'not_shared' });
  });
});
