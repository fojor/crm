import { describe, it, expect, vi, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { parseGoogleLink } from '../../src/services/google-files';

const DOC_ID = '1AbC-dEf_GhIjKlMnOpQrStUvWxYz0123456789';
const SHEET_ID = '1ZyX-wVu_TsRqPoNmLkJiHgFeDcBa9876543210';

describe('parseGoogleLink', () => {
  afterEach(() => vi.restoreAllMocks());

  describe('accepts native Google files of the expected kind', () => {
    it.each([
      [`https://docs.google.com/document/d/${DOC_ID}/edit`],
      [`https://docs.google.com/document/d/${DOC_ID}`],
      [`https://docs.google.com/document/d/${DOC_ID}/edit?usp=sharing`],
      [`  https://docs.google.com/document/d/${DOC_ID}/edit  `],
    ])('doc: %s', (raw) => {
      expect(parseGoogleLink(raw, 'doc')).toEqual({ ok: true, fileId: DOC_ID });
    });

    it.each([
      [`https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit`],
      [`https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit#gid=123`],
      [`https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit?usp=sharing#gid=0`],
    ])('sheet: %s', (raw) => {
      expect(parseGoogleLink(raw, 'sheet')).toEqual({ ok: true, fileId: SHEET_ID });
    });
  });

  describe('T19: account-switcher links (/u/<n>/) are accepted', () => {
    it('doc: /document/u/1/d/<id>/edit', () => {
      expect(parseGoogleLink(`https://docs.google.com/document/u/1/d/${DOC_ID}/edit`, 'doc')).toEqual({
        ok: true,
        fileId: DOC_ID,
      });
    });

    it('sheet: /spreadsheets/u/0/d/<id>/edit#gid=0', () => {
      expect(parseGoogleLink(`https://docs.google.com/spreadsheets/u/0/d/${SHEET_ID}/edit#gid=0`, 'sheet')).toEqual({
        ok: true,
        fileId: SHEET_ID,
      });
    });

    it('a non-digit account index is still wrong kind', () => {
      expect(parseGoogleLink(`https://docs.google.com/document/u/x/d/${DOC_ID}`, 'doc')).toEqual({
        ok: false,
        code: 'wrong_kind',
        expected: 'google_doc',
      });
    });
  });

  describe('AC-12: a link of the other kind is refused, naming the expected kind', () => {
    it('a Sheet pasted into the Terms Doc field', () => {
      expect(parseGoogleLink(`https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit`, 'doc')).toEqual({
        ok: false,
        code: 'wrong_kind',
        expected: 'google_doc',
      });
    });

    it('a Doc pasted into the Stock Sheet field', () => {
      expect(parseGoogleLink(`https://docs.google.com/document/d/${DOC_ID}/edit`, 'sheet')).toEqual({
        ok: false,
        code: 'wrong_kind',
        expected: 'google_sheet',
      });
    });
  });

  describe('AC-12 / QG-2: everything that is not a native Doc or Sheet is wrong kind, before any request', () => {
    const corpus = [
      // published to the web
      `https://docs.google.com/document/d/e/2PACX-1vQabc/pub`,
      `https://docs.google.com/spreadsheets/d/e/2PACX-1vQabc/pubhtml`,
      // Drive links to uploaded files
      `https://drive.google.com/file/d/${DOC_ID}/view`,
      `https://drive.google.com/open?id=${DOC_ID}`,
      // host tricks
      `https://docs.google.com.evil.example/document/d/${DOC_ID}`,
      `https://docs.google.com@evil.example/document/d/${DOC_ID}`,
      `https://user:pass@docs.google.com/document/d/${DOC_ID}`,
      `https://evil.example/docs.google.com/document/d/${DOC_ID}`,
      `https://xdocs.google.com/document/d/${DOC_ID}`,
      `https://docs.google.com:8443/document/d/${DOC_ID}`,
      // internal addresses
      `http://169.254.169.254/latest/meta-data/`,
      `http://localhost:3001/document/d/${DOC_ID}`,
      `http://127.0.0.1/document/d/${DOC_ID}`,
      `http://[::1]/document/d/${DOC_ID}`,
      `http://10.0.0.5/spreadsheets/d/${SHEET_ID}`,
      // other schemes
      `file:///etc/passwd`,
      `ftp://docs.google.com/document/d/${DOC_ID}`,
      `javascript:alert(1)`,
      // malformed / incomplete
      ``,
      `   `,
      `not a url`,
      `docs.google.com/document/d/${DOC_ID}`,
      `https://docs.google.com/document/d/`,
      `https://docs.google.com/document/`,
      `https://docs.google.com/forms/d/${DOC_ID}/edit`,
      `https://docs.google.com/presentation/d/${DOC_ID}/edit`,
      `https://docs.google.com/document/d/..%2F..%2Fetc/edit`,
      `https://docs.google.com/document/d/abc%2F..%2Fx/edit`,
    ];

    it.each(corpus)('doc field: %s', (raw) => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch');
      expect(parseGoogleLink(raw, 'doc')).toEqual({ ok: false, code: 'wrong_kind', expected: 'google_doc' });
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it.each(corpus)('sheet field: %s', (raw) => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch');
      expect(parseGoogleLink(raw, 'sheet')).toEqual({ ok: false, code: 'wrong_kind', expected: 'google_sheet' });
      expect(fetchSpy).not.toHaveBeenCalled();
    });
  });

  it('the parser module imports no network module', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../../src/services/google-files.ts'), 'utf8');
    const imports = [...src.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
    for (const banned of ['http', 'https', 'net', 'dns', 'undici', 'node-fetch', 'axios']) {
      expect(imports.map((i) => i.replace(/^node:/, ''))).not.toContain(banned);
    }
  });
});
