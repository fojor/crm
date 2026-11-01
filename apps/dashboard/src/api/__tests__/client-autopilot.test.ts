import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  getAutopilotCard,
  setAutopilotEnabled,
  saveLinkedFile,
  removeLinkedFile,
  isAutopilotDemoEnabled,
  AutopilotApiError,
  fetchMessages,
  fetchMessageThread,
  fetchConversations,
  INITIAL_MOCK_MESSAGES,
} from '../client';
import { AutopilotCard } from '../../types';

let demoFlag = false;
vi.mock('../autopilot-demo', () => ({ isAutopilotDemoEnabled: () => demoFlag }));

const CARD: AutopilotCard = {
  available: true,
  enabled: true,
  instagramConnected: true,
  termsDoc: { status: 'readable', url: 'https://docs.google.com/document/d/doc1/edit', checkedAt: '2026-10-31T10:15:00.000Z' },
  stockSheet: { status: 'not_linked', url: null, checkedAt: null },
};

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function setDemo(on: boolean) {
  window.history.replaceState({}, '', on ? '/?demo=true' : '/');
}

describe('dashboard client — Autopilot card calls', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    localStorage.clear();
    demoFlag = false;
    localStorage.setItem('indirect_auth_token', 'jwt_test');
    setDemo(false);
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('with the API', () => {
    it('getAutopilotCard returns the card and sends the session token, no Shop id', async () => {
      fetchMock.mockResolvedValue(jsonResponse(200, { data: CARD }));

      await expect(getAutopilotCard()).resolves.toEqual(CARD);

      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe('/api/seller/autopilot');
      expect(init.headers.Authorization).toBe('Bearer jwt_test');
    });

    it('getAutopilotCard returns { available: false } when the API says so', async () => {
      fetchMock.mockResolvedValue(jsonResponse(200, { data: { available: false } }));
      await expect(getAutopilotCard()).resolves.toEqual({ available: false });
    });

    it('setAutopilotEnabled PUTs { enabled } and returns the card after the change', async () => {
      fetchMock.mockResolvedValue(jsonResponse(200, { data: { ...CARD, enabled: false } }));

      await expect(setAutopilotEnabled(false)).resolves.toEqual({ ...CARD, enabled: false });

      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe('/api/seller/autopilot/enabled');
      expect(init.method).toBe('PUT');
      expect(JSON.parse(init.body)).toEqual({ enabled: false });
    });

    it('setAutopilotEnabled surfaces code and message on a refused switch', async () => {
      fetchMock.mockResolvedValue(
        jsonResponse(409, {
          statusCode: 409,
          code: 'autopilot.instagram_disconnected',
          error: 'Conflict',
          message: 'Підключіть Instagram',
        }),
      );

      const err = await setAutopilotEnabled(true).catch((e) => e);
      expect(err).toBeInstanceOf(AutopilotApiError);
      expect(err).toMatchObject({ status: 409, code: 'autopilot.instagram_disconnected', message: 'Підключіть Instagram' });
    });

    it.each([
      ['termsDoc', 'terms-doc'],
      ['stockSheet', 'stock-sheet'],
    ] as const)('saveLinkedFile(%s) PUTs { url } to /files/%s', async (field, segment) => {
      fetchMock.mockResolvedValue(jsonResponse(200, { data: CARD }));

      await expect(saveLinkedFile(field, ' https://docs.google.com/x ')).resolves.toEqual(CARD);

      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe(`/api/seller/autopilot/files/${segment}`);
      expect(init.method).toBe('PUT');
      expect(JSON.parse(init.body)).toEqual({ url: 'https://docs.google.com/x' });
    });

    it('saveLinkedFile surfaces code and details on a refused link', async () => {
      fetchMock.mockResolvedValue(
        jsonResponse(400, {
          statusCode: 400,
          code: 'autopilot.wrong_kind',
          error: 'Bad Request',
          message: 'Потрібен Google Документ',
          details: { field: 'termsDoc', expected: 'google_doc' },
        }),
      );

      const err = await saveLinkedFile('termsDoc', 'https://example.com').catch((e) => e);
      expect(err).toBeInstanceOf(AutopilotApiError);
      expect(err).toMatchObject({
        status: 400,
        code: 'autopilot.wrong_kind',
        message: 'Потрібен Google Документ',
        details: { field: 'termsDoc', expected: 'google_doc' },
      });
    });

    it('removeLinkedFile DELETEs the field and returns the card', async () => {
      fetchMock.mockResolvedValue(jsonResponse(200, { data: CARD }));

      await expect(removeLinkedFile('stockSheet')).resolves.toEqual(CARD);

      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe('/api/seller/autopilot/files/stock-sheet');
      expect(init.method).toBe('DELETE');
    });

    it('a network failure still rejects with an AutopilotApiError', async () => {
      fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
      const err = await setAutopilotEnabled(true).catch((e) => e);
      expect(err).toBeInstanceOf(AutopilotApiError);
      expect(err.message).toBeTruthy();
    });
  });

  describe('AC-07: demo mode', () => {
    beforeEach(() => setDemo(true));

    it('flag off: no Autopilot in demo mode and no network call', async () => {
      expect(isAutopilotDemoEnabled()).toBe(false);
      await expect(getAutopilotCard()).resolves.toEqual({ available: false });
      await expect(setAutopilotEnabled(true)).rejects.toMatchObject({ code: 'autopilot.not_available' });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('flag on: a local card that keeps the switch and the links, with no network call', async () => {
      demoFlag = true;
      expect(isAutopilotDemoEnabled()).toBe(true);

      const initial = await getAutopilotCard();
      expect(initial).toMatchObject({ available: true, enabled: false });

      await setAutopilotEnabled(true);
      const saved = await saveLinkedFile('termsDoc', 'https://docs.google.com/document/d/demo/edit');
      expect(saved).toMatchObject({ enabled: true, termsDoc: { status: 'readable', url: 'https://docs.google.com/document/d/demo/edit' } });
      expect(saved.available && saved.termsDoc.checkedAt).toBeTruthy();

      const removed = await removeLinkedFile('termsDoc');
      expect(removed.termsDoc).toEqual({ status: 'not_linked', url: null, checkedAt: null });
      expect(await getAutopilotCard()).toMatchObject({ enabled: true });
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe('AC-15: demo threads carry an ai message only behind the demo flag', () => {
    beforeEach(() => setDemo(true));

    async function demoSenders() {
      const all = await Promise.all(Object.keys(INITIAL_MOCK_MESSAGES).map((id) => fetchMessages(id)));
      return all.flat().map((m) => m.sender);
    }

    it('flag off: no ai message', async () => {
      expect(await demoSenders()).not.toContain('ai');
    });

    it('flag on: an ai message in a demo thread', async () => {
      demoFlag = true;
      expect(await demoSenders()).toContain('ai');
    });
  });

  describe('AC-16 / AC-17: demo chats carry pauses only behind the demo flag', () => {
    beforeEach(() => setDemo(true));

    it('flag off: no pauseReason on any demo chat', async () => {
      for (const c of await fetchConversations()) expect(c).not.toHaveProperty('pauseReason');
    });

    it('flag on: one seller and one needs_person pause', async () => {
      demoFlag = true;
      const reasons = (await fetchConversations()).map((c) => c.pauseReason);
      expect(reasons.filter((r) => r === 'seller')).toHaveLength(1);
      expect(reasons.filter((r) => r === 'needs_person')).toHaveLength(1);
    });

    it('demo chats no longer carry isAutopilotEnabled', async () => {
      for (const c of await fetchConversations()) expect(c).not.toHaveProperty('isAutopilotEnabled');
    });
  });
});


describe('dashboard client — fetchMessageThread exposes the history pauseReason (review Q6)', () => {
  beforeEach(() => {
    localStorage.clear();
    demoFlag = false;
    localStorage.setItem('indirect_auth_token', 'jwt_test');
    setDemo(false);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const MSG = { id: 'm1', sender: 'customer', text: 'hi', time: '10:00', type: 'text' };

  it.each(['seller', 'needs_person', null])('returns messages and pauseReason %s', async (reason) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200, { data: [MSG], pauseReason: reason })));
    await expect(fetchMessageThread('c1')).resolves.toEqual({ messages: [MSG], pauseReason: reason });
  });

  it('omits pauseReason when the response omits it (Autopilot not available)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200, { data: [MSG] })));
    const thread = await fetchMessageThread('c1');
    expect(thread.messages).toEqual([MSG]);
    expect('pauseReason' in thread).toBe(false);
  });

  it('fetchMessages still returns the plain array', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200, { data: [MSG], pauseReason: 'seller' })));
    await expect(fetchMessages('c1')).resolves.toEqual([MSG]);
  });
});
