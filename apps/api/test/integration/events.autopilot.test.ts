import { describe, it, expect } from 'vitest';
import { publishMessageWrite, registerSellerSocket } from '../../src/services/events';
import { reachable } from '../helpers/db-reachable';

const createdAt = new Date('2026-10-31T10:01:00.000Z');
const aiMessage = { id: 'm_ai_1', senderType: 'AI_AGENT' as const, text: 'Доставка — за тарифами НП.', createdAt };

function fakeSocket() {
  const sent: any[] = [];
  return {
    sent,
    readyState: 1,
    send: (data: string) => sent.push(JSON.parse(data)),
    on: () => {},
  };
}

describe.skipIf(!(await reachable))('Autopilot event publishing (events.md)', () => {
  it('publishes NEW_MESSAGE before CONVERSATION_UPDATED for one write', async () => {
    const socket = fakeSocket();
    registerSellerSocket('sell_order_test', socket);

    await publishMessageWrite({
      sellerId: 'sell_order_test',
      conversationId: 'conv_1',
      message: aiMessage,
      conversation: { lastMessageText: aiMessage.text },
      pauseReason: 'NEEDS_PERSON',
      available: true,
    });

    // The Redis relay may echo an event back to the same local socket (existing behaviour), so
    // compare first deliveries.
    const types = socket.sent.map((e) => e.type);
    expect(types.indexOf('NEW_MESSAGE')).toBe(0);
    expect(types.indexOf('CONVERSATION_UPDATED')).toBeGreaterThan(types.indexOf('NEW_MESSAGE'));
    expect(socket.sent.find((e) => e.type === 'NEW_MESSAGE').data.message.sender).toBe('ai');
    expect(socket.sent.find((e) => e.type === 'CONVERSATION_UPDATED').data.pauseReason).toBe('needs_person');
  });
});
