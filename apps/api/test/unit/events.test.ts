import { describe, it, expect } from 'vitest';
import {
  buildNewMessageEvent,
  buildConversationUpdatedEvent,
} from '../../src/services/events';

const createdAt = new Date('2026-10-31T10:01:00.000Z');
const aiMessage = { id: 'm_ai_1', senderType: 'AI_AGENT' as const, text: 'Доставка — за тарифами НП.', createdAt };

describe('Autopilot event payloads (events.md)', () => {
  describe('NEW_MESSAGE', () => {
    it('AC-15: carries sender ai while Autopilot is available, in the existing envelope', () => {
      const event = buildNewMessageEvent('sell_1', 'conv_1', aiMessage, true);
      expect(event).toEqual({
        type: 'NEW_MESSAGE',
        sellerId: 'sell_1',
        data: {
          conversationId: 'conv_1',
          message: { id: 'm_ai_1', sender: 'ai', text: 'Доставка — за тарифами НП.', time: expect.any(String), type: 'text' },
        },
      });
    });

    it('AC-07: shows the bot message as seller while not available', () => {
      expect(buildNewMessageEvent('sell_1', 'conv_1', aiMessage, false).data.message.sender).toBe('seller');
    });

    it('maps CUSTOMER and SELLER as before', () => {
      expect(buildNewMessageEvent('s', 'c', { ...aiMessage, senderType: 'CUSTOMER' }, true).data.message.sender).toBe('customer');
      expect(buildNewMessageEvent('s', 'c', { ...aiMessage, senderType: 'SELLER' }, true).data.message.sender).toBe('seller');
    });
  });

  describe('CONVERSATION_UPDATED', () => {
    it('AC-16 / AC-17: carries pauseReason while available', () => {
      expect(buildConversationUpdatedEvent('s', 'c', { lastMessageText: 'x' }, 'NEEDS_PERSON', true).data).toEqual({
        conversationId: 'c',
        lastMessageText: 'x',
        pauseReason: 'needs_person',
      });
      expect(buildConversationUpdatedEvent('s', 'c', {}, 'SELLER', true).data.pauseReason).toBe('seller');
    });

    it('null means resumed', () => {
      expect(buildConversationUpdatedEvent('s', 'c', {}, null, true).data).toHaveProperty('pauseReason', null);
    });

    it('absent when the write did not touch the pause', () => {
      expect(buildConversationUpdatedEvent('s', 'c', { unread: 2 }, undefined, true).data).not.toHaveProperty('pauseReason');
    });

    it('AC-07: absent while not available', () => {
      expect(buildConversationUpdatedEvent('s', 'c', {}, 'SELLER', false).data).not.toHaveProperty('pauseReason');
    });
  });
});
