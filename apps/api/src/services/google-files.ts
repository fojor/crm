export type GoogleFileKind = 'doc' | 'sheet';
export type ExpectedFile = 'google_doc' | 'google_sheet';

export type ParsedGoogleLink =
  | { ok: true; fileId: string }
  | { ok: false; code: 'wrong_kind'; expected: ExpectedFile };

const PATH_PREFIX: Record<GoogleFileKind, string> = {
  doc: 'document',
  sheet: 'spreadsheets',
};

const EXPECTED: Record<GoogleFileKind, ExpectedFile> = {
  doc: 'google_doc',
  sheet: 'google_sheet',
};

const FILE_ID = /^[A-Za-z0-9_-]+$/;

/**
 * Turns a pasted link into a native Google Doc/Sheet file id (ADR-0006).
 * Anything else — other hosts, internal addresses, «published to the web», Drive uploads,
 * the other kind — is `wrong_kind`. Runs before any outbound request, so only an id built
 * from this result is ever fetched (SSRF guard, QG-2).
 */
export function parseGoogleLink(raw: string, expected: GoogleFileKind): ParsedGoogleLink {
  const wrongKind = { ok: false, code: 'wrong_kind', expected: EXPECTED[expected] } as const;

  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return wrongKind;
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') return wrongKind;
  if (url.username || url.password || url.port) return wrongKind;
  if (url.hostname !== 'docs.google.com') return wrongKind;

  const segments = url.pathname.split('/').slice(1);
  const prefix = segments.shift();
  // optional account-switcher segment: /u/<digits>/
  if (segments[0] === 'u' && /^\d+$/.test(segments[1] ?? '')) segments.splice(0, 2);
  const [d, fileId] = segments;
  if (prefix !== PATH_PREFIX[expected] || d !== 'd') return wrongKind;
  if (!fileId || fileId === 'e' || !FILE_ID.test(fileId)) return wrongKind;

  return { ok: true, fileId };
}

export const LINK_CHECK_TIMEOUT_MS = 4000;
export const LINK_CHECKS_PER_MINUTE = 10;
const MAX_BODY_BYTES = 4 * 1024;

const EXPORT_FORMAT: Record<GoogleFileKind, string> = {
  doc: 'txt',
  sheet: 'csv',
};

export type CannotCheckReason = 'rate_limited' | 'upstream_unavailable';

export type LinkCheckOutcome =
  | { status: 'readable' }
  | { status: 'not_shared' }
  | { status: 'cannot_check'; reason: CannotCheckReason };

interface CheckOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/** The subset of ioredis the per-Shop counter needs. */
interface LinkCheckCounter {
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<unknown>;
}

const cannotCheck = (reason: CannotCheckReason): LinkCheckOutcome => ({ status: 'cannot_check', reason });

/** Reads at most the first kilobytes, then drops the rest; the content is never kept. */
async function readFirstBytes(res: Response): Promise<void> {
  const reader = res.body?.getReader();
  if (!reader) return;
  let read = 0;
  while (read < MAX_BODY_BYTES) {
    const { done, value } = await reader.read();
    if (done) return;
    read += value.byteLength;
  }
  await reader.cancel();
}

/**
 * GETs the public export of a parsed file id (ADR-0006). The address is always built here,
 * on the fixed host — never the pasted string. Redirects are not followed, no credentials sent.
 */
export async function checkGoogleFile(
  kind: GoogleFileKind,
  fileId: string,
  { fetchImpl = fetch, timeoutMs = LINK_CHECK_TIMEOUT_MS }: CheckOptions = {}
): Promise<LinkCheckOutcome> {
  const url = `https://docs.google.com/${PATH_PREFIX[kind]}/d/${fileId}/export?format=${EXPORT_FORMAT[kind]}`;
  try {
    const res = await fetchImpl(url, {
      redirect: 'manual',
      credentials: 'omit',
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (res.status === 200) {
      await readFirstBytes(res);
      return { status: 'readable' };
    }
    if (res.status === 401 || res.status === 403 || res.status === 404) return { status: 'not_shared' };
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location') ?? '';
      if (location.startsWith('https://accounts.google.com/')) return { status: 'not_shared' };
      // A shared file answers 307 to its content host; the hop is never followed (SSRF rule).
      try {
        const target = new URL(location);
        if (target.protocol === 'https:' && target.hostname.endsWith('.googleusercontent.com')) {
          return { status: 'readable' };
        }
      } catch {
        // unparseable Location falls through to cannot_check
      }
      return cannotCheck('upstream_unavailable');
    }
    return cannotCheck('upstream_unavailable');
  } catch {
    return cannotCheck('upstream_unavailable');
  }
}

/** One link check against the Shop's per-minute budget; fails closed when Redis is unavailable. */
export async function consumeLinkCheck(
  redis: LinkCheckCounter,
  sellerId: string,
  now: number = Date.now()
): Promise<{ ok: true } | { ok: false; reason: CannotCheckReason }> {
  const key = `rate:autopilot-link-check:${sellerId}:${Math.floor(now / 60_000)}`;
  try {
    const count = await redis.incr(key);
    if (count === 1) await redis.expire(key, 60);
    return count > LINK_CHECKS_PER_MINUTE ? { ok: false, reason: 'rate_limited' } : { ok: true };
  } catch {
    return { ok: false, reason: 'upstream_unavailable' };
  }
}

/** The rate limit first, then the outbound check — a refused check makes no request. */
export async function checkLinkedFile(
  redis: LinkCheckCounter,
  sellerId: string,
  kind: GoogleFileKind,
  fileId: string,
  options: CheckOptions = {}
): Promise<LinkCheckOutcome> {
  const budget = await consumeLinkCheck(redis, sellerId);
  if (!budget.ok) return cannotCheck(budget.reason);
  return checkGoogleFile(kind, fileId, options);
}
