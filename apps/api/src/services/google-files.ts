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

  const [prefix, d, fileId] = url.pathname.split('/').slice(1);
  if (prefix !== PATH_PREFIX[expected] || d !== 'd') return wrongKind;
  if (!fileId || fileId === 'e' || !FILE_ID.test(fileId)) return wrongKind;

  return { ok: true, fileId };
}
