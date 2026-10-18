import { describe, it, expect } from 'vitest';
import crypto from 'crypto';
import { MonobankService } from '../../src/services/monobank';

describe('MonobankService', () => {
  const mono = new MonobankService();

  describe('verifyWebhookSignature (ECDSA SHA256)', () => {
    // Generate valid EC prime256v1 keypair for testing
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', {
      namedCurve: 'prime256v1',
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });

    const pubKeyBase64 = Buffer.from(publicKey).toString('base64');

    it('returns true for a validly signed payload', () => {
      const rawBody = Buffer.from(
        JSON.stringify({
          invoiceId: 'inv_123',
          status: 'success',
          amount: 150000,
          reference: 'order_test_1',
        })
      );

      const sign = crypto.createSign('SHA256');
      sign.update(rawBody);
      sign.end();
      const signatureBase64 = sign.sign(privateKey, 'base64');

      const isValid = mono.verifyWebhookSignature(rawBody, signatureBase64, pubKeyBase64);
      expect(isValid).toBe(true);
    });

    it('returns false when payload has been tampered with', () => {
      const originalBody = Buffer.from(JSON.stringify({ status: 'failure' }));
      const tamperedBody = Buffer.from(JSON.stringify({ status: 'success' }));

      const sign = crypto.createSign('SHA256');
      sign.update(originalBody);
      sign.end();
      const signatureBase64 = sign.sign(privateKey, 'base64');

      const isValid = mono.verifyWebhookSignature(tamperedBody, signatureBase64, pubKeyBase64);
      expect(isValid).toBe(false);
    });

    it('returns false when signed with a different key', () => {
      const anotherKeypair = crypto.generateKeyPairSync('ec', {
        namedCurve: 'prime256v1',
        privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      });

      const rawBody = Buffer.from('{"status":"success"}');
      const sign = crypto.createSign('SHA256');
      sign.update(rawBody);
      sign.end();
      const signatureBase64 = sign.sign(anotherKeypair.privateKey, 'base64');

      const isValid = mono.verifyWebhookSignature(rawBody, signatureBase64, pubKeyBase64);
      expect(isValid).toBe(false);
    });
  });

  describe('createInvoice (mock mode)', () => {
    it('returns mock pageUrl when no token is configured', async () => {
      const invoice = await mono.createInvoice({
        orderId: 'ord_mock_1',
        amount: 120, // 120.00 UAH
        description: 'Светр беж M',
        redirectUrl: 'https://pay.indirect.biz/status',
        webHookUrl: 'https://api.indirect.biz/api/webhooks/monobank',
      });

      expect(invoice.invoiceId).toMatch(/^mock-inv-/);
      expect(invoice.pageUrl).toContain('https://pay.mbnk.biz/');
    });
  });

  describe('getMerchantDetails', () => {
    it('returns null when no token is provided', async () => {
      const details = await mono.getMerchantDetails('');
      expect(details).toBeNull();
    });

    it('returns merchant details for test tokens', async () => {
      const details = await mono.getMerchantDetails('test_mono_token_123');
      expect(details).not.toBeNull();
      expect(details?.merchantName).toBe('Тестовий Мерчант (Dev)');
      expect(details?.merchantId).toBe('test_merchant_id');
    });
  });
});
