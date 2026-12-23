import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act, waitFor } from '@testing-library/react';
import { Conversation } from '../types';

// T24 (review S3, Q6). Seam: App receives socket events through
// connectDashboardWebSocket(onEvent, onStatus) and reads a thread through
// fetchMessageThread(chatId) -> { messages, pauseReason? } (new sibling of fetchMessages).
const api = vi.hoisted(() => ({
  fetchConversations: vi.fn(),
  fetchMessageThread: vi.fn(),
  fetchMessages: vi.fn(),
  fetchOrders: vi.fn(),
  fetchSettings: vi.fn(),
  markConversationAsRead: vi.fn(),
  connectDashboardWebSocket: vi.fn(),
}));

vi.mock('../api/client', () => ({
  fetchConversations: api.fetchConversations,
  fetchMessageThread: api.fetchMessageThread,
  fetchMessages: api.fetchMessages,
  fetchOrders: api.fetchOrders,
  fetchSettings: api.fetchSettings,
  markConversationAsRead: api.markConversationAsRead,
  connectDashboardWebSocket: api.connectDashboardWebSocket,
  sendMessage: vi.fn(),
  createInvoice: vi.fn(),
  sendReaction: vi.fn(),
  simulateOrderPaid: vi.fn(),
  updateSettings: vi.fn(),
  getAuthToken: () => 'jwt_test',
  getStoredSeller: () => ({ id: 's1', igUsername: 'shop' }),
  clearAuthSession: vi.fn(),
  exchangeInstagramCode: vi.fn(),
  isDemoMode: () => false,
  DEFAULT_DEMO_SETTINGS: {},
  devLogin: vi.fn(),
  getPrintMarkingUrl: vi.fn(),
}));

import { App } from '../App';

const conv = (id: string, username: string, extra: Partial<Conversation> = {}): Conversation => ({
  id,
  username,
  fullName: `Name ${username}`,
  avatar: 'https://avatar.test/x.jpg',
  unread: 0,
  lastTime: '10:00',
  lastMessageText: 'hi',
  isWithin24hWindow: true,
  ...extra,
});

const emptyOrders = { data: [], totalCount: 0, paidCount: 0, draftCount: 0, totalPaidAmount: 0 };
let emit: (event: unknown) => void;
let setSocketStatus: (connected: boolean) => void;

beforeEach(() => {
  vi.clearAllMocks();
  api.fetchConversations.mockResolvedValue([conv('conv_1', 'olena_k', { pauseReason: null })]);
  api.fetchMessageThread.mockResolvedValue({ messages: [] });
  api.fetchMessages.mockResolvedValue([]);
  api.fetchOrders.mockResolvedValue(emptyOrders);
  api.fetchSettings.mockResolvedValue({ igUsername: 'shop', igConnected: true, monoConnected: false, npConnected: false });
  api.connectDashboardWebSocket.mockImplementation((onEvent: (e: unknown) => void, onStatus?: (c: boolean) => void) => {
    emit = (e) => act(() => onEvent(e));
    setSocketStatus = (c) => act(() => onStatus?.(c));
    onStatus?.(true);
    return () => {};
  });
});

async function renderApp() {
  render(<App />);
  await screen.findAllByText('@olena_k');
  await waitFor(() => expect(api.connectDashboardWebSocket).toHaveBeenCalled());
}

describe('App — opening a thread merges the history pauseReason (review Q6, AC-16/AC-17)', () => {
  it('shows the seller pause in the header when the list says null and the history says seller', async () => {
    api.fetchMessageThread.mockResolvedValue({ messages: [], pauseReason: 'seller' });
    // Later list syncs fail ([]), so only the history merge can put the pause in the header (R2-Q4:
    // a successful sync takes pauseReason from the fresh list instead).
    api.fetchConversations
      .mockResolvedValueOnce([conv('conv_1', 'olena_k', { pauseReason: null })])
      .mockResolvedValue([]);
    await renderApp();

    expect((await screen.findAllByLabelText('Пауза: відповідає продавець')).length).toBeGreaterThan(0);
  });

  it('shows no pause when the history says null', async () => {
    api.fetchMessageThread.mockResolvedValue({ messages: [], pauseReason: null });
    await renderApp();
    await waitFor(() => expect(api.fetchMessageThread).toHaveBeenCalledWith('conv_1'));

    expect(screen.queryByLabelText(/^Пауза/)).not.toBeInTheDocument();
  });
});

describe('App — unknown conversation in a socket event refetches the list once (review S3)', () => {
  const messageEvent = (conversationId: string) => ({
    type: 'NEW_MESSAGE',
    data: { conversationId, message: { id: 'm_new', sender: 'customer', text: 'hello', time: '10:05', type: 'text' } },
  });

  it('NEW_MESSAGE for an unknown conversation: one list refetch, then it appears without reload', async () => {
    await renderApp();
    const before = api.fetchConversations.mock.calls.length;
    api.fetchConversations.mockResolvedValue([conv('conv_2', 'new_buyer'), conv('conv_1', 'olena_k')]);

    await emit(messageEvent('conv_2'));

    expect((await screen.findAllByText('@new_buyer')).length).toBeGreaterThan(0);
    expect(api.fetchConversations.mock.calls.length - before).toBe(1);
  });

  it('CONVERSATION_UPDATED for an unknown conversation: one list refetch, then it appears', async () => {
    await renderApp();
    const before = api.fetchConversations.mock.calls.length;
    api.fetchConversations.mockResolvedValue([conv('conv_2', 'new_buyer'), conv('conv_1', 'olena_k')]);

    await emit({ type: 'CONVERSATION_UPDATED', data: { conversationId: 'conv_2', lastMessageText: 'hello', lastTime: '10:05', unread: 1 } });

    expect((await screen.findAllByText('@new_buyer')).length).toBeGreaterThan(0);
    expect(api.fetchConversations.mock.calls.length - before).toBe(1);
  });

  it('the real event pair for one unknown conversation shares one in-flight list refetch (review R2-Q1)', async () => {
    await renderApp();
    const before = api.fetchConversations.mock.calls.length;
    let resolveList!: (list: Conversation[]) => void;
    api.fetchConversations.mockReturnValue(new Promise<Conversation[]>((r) => (resolveList = r)));

    await emit(messageEvent('conv_2'));
    await emit({ type: 'CONVERSATION_UPDATED', data: { conversationId: 'conv_2', lastMessageText: 'hello', lastTime: '10:05', unread: 1 } });
    await act(async () => resolveList([conv('conv_2', 'new_buyer'), conv('conv_1', 'olena_k')]));

    expect((await screen.findAllByText('@new_buyer')).length).toBeGreaterThan(0);
    expect(api.fetchConversations.mock.calls.length - before).toBe(1);
  });

  it('a refetch that comes back empty (network error, 401, non-OK) keeps the chat list (review R2-Q1)', async () => {
    await renderApp();
    api.fetchConversations.mockResolvedValue([]);

    await emit(messageEvent('conv_2'));
    await waitFor(() => expect(api.fetchConversations).toHaveBeenLastCalledWith());
    await new Promise((r) => setTimeout(r, 50));

    expect(screen.getAllByText('@olena_k').length).toBeGreaterThan(0);
  });

  it('events for a known conversation trigger no list refetch', async () => {
    await renderApp();
    const before = api.fetchConversations.mock.calls.length;

    await emit(messageEvent('conv_1'));
    await emit({ type: 'CONVERSATION_UPDATED', data: { conversationId: 'conv_1', lastMessageText: 'x', lastTime: '10:06', unread: 1 } });
    await new Promise((r) => setTimeout(r, 50));

    expect(api.fetchConversations.mock.calls.length).toBe(before);
  });
});

describe('App — a reconnect/poll sync takes pauseReason from the list (review R2-Q4)', () => {
  it('does not re-fetch the open thread history, and the list pauseReason reaches the header', async () => {
    await renderApp();
    await waitFor(() => expect(api.fetchMessageThread).toHaveBeenCalledWith('conv_1'));
    const threadCalls = api.fetchMessageThread.mock.calls.length;
    const listCalls = api.fetchConversations.mock.calls.length;
    api.fetchConversations.mockResolvedValue([conv('conv_1', 'olena_k', { pauseReason: 'seller' })]);

    await setSocketStatus(false);
    await setSocketStatus(true);

    await waitFor(() => expect(api.fetchConversations.mock.calls.length).toBeGreaterThan(listCalls));
    expect((await screen.findAllByLabelText('Пауза: відповідає продавець')).length).toBeGreaterThan(0);
    expect(api.fetchMessageThread.mock.calls.length).toBe(threadCalls);
  });
});
