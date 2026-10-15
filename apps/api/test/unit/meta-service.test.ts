import { describe, it, expect } from 'vitest';
import crypto from 'crypto';
import { MetaService } from '../../src/services/meta';

describe('MetaService', () => {
  const testSecret = 'secret_test_key_12345';
  const meta = new MetaService(testSecret);

  describe('verifyWebhookSignature', () => {
    it('returns true for a valid HMAC SHA256 signature', () => {
      const rawBody = Buffer.from(JSON.stringify({ object: 'instagram', entry: [] }));
      const validHash = crypto.createHmac('sha256', testSecret).update(rawBody).digest('hex');
      const signatureHeader = `sha256=${validHash}`;

      const isValid = meta.verifyWebhookSignature(rawBody, signatureHeader);
      expect(isValid).toBe(true);
    });

    it('returns false when signature header is missing or empty', () => {
      const rawBody = Buffer.from('{}');
      expect(meta.verifyWebhookSignature(rawBody, '')).toBe(false);
    });

    it('returns false when signature hash does not match payload', () => {
      const rawBody = Buffer.from('{"hello":"world"}');
      const tamperedBody = Buffer.from('{"hello":"hacked"}');
      const hash = crypto.createHmac('sha256', testSecret).update(rawBody).digest('hex');

      const isValid = meta.verifyWebhookSignature(tamperedBody, `sha256=${hash}`);
      expect(isValid).toBe(false);
    });

    it('returns false when header format is invalid (no sha256= prefix)', () => {
      const rawBody = Buffer.from('{}');
      const hash = crypto.createHmac('sha256', testSecret).update(rawBody).digest('hex');

      expect(meta.verifyWebhookSignature(rawBody, hash)).toBe(false);
      expect(meta.verifyWebhookSignature(rawBody, `md5=${hash}`)).toBe(false);
    });
  });

  describe('sendDirectMessage', () => {
    it('returns a mock message ID when token is mock or missing', async () => {
      const result = await meta.sendDirectMessage('mock-token', 'cust_123', 'Тестове повідомлення');
      expect(result.recipientId).toBe('cust_123');
      expect(result.messageId).toMatch(/^mid\.mock\./);
    });
  });
});
