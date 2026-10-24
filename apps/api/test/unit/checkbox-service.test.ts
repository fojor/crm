import { describe, it, expect } from 'vitest';
import { CheckboxService } from '../../src/services/checkbox';

describe('CheckboxService', () => {
  const service = new CheckboxService();

  describe('validateCredentials', () => {
    it('returns null when credentials are missing or empty', async () => {
      const res = await service.validateCredentials({
        licenseKey: '',
        cashierPin: '',
      });
      expect(res).toBeNull();
    });

    it('returns mock cashier profile for test/mock license key', async () => {
      const res = await service.validateCredentials({
        licenseKey: 'mock_license_123',
        cashierLogin: 'test.cashier@example.com',
        cashierPin: '1234',
      });
      expect(res).not.toBeNull();
      expect(res?.cashierName).toBe('test.cashier@example.com');
      expect(res?.cashierId).toBe('mock_cashier_id_123');
    });

    it('returns demo cashier profile for demo keys', async () => {
      const res = await service.validateCredentials({
        licenseKey: 'demo_license_key',
        cashierPin: '0000',
      });
      expect(res).not.toBeNull();
      expect(res?.shiftStatus).toBe('OPENED');
    });
  });

  describe('createReceipt', () => {
    it('generates a valid fiscal receipt result in mock/dev mode', async () => {
      const result = await service.createReceipt({
        orderId: 'k9x2w1',
        amount: 145000, // 1450.00 грн
        description: 'Лляна сорочка Oversize',
        customerName: 'Олена Коваль',
        customerPhone: '+380971234567',
        paymentType: 'FULL',
        credentials: {
          licenseKey: 'mock_license_key',
          cashierPin: '1234',
        },
      });

      expect(result).not.toBeNull();
      expect(result?.id).toContain('k9x2w1');
      expect(result?.fiscalCode).toBeDefined();
      expect(result?.receiptUrl).toContain('https://check.checkbox.ua/');
      expect(result?.status).toBe('REGISTERED');
      expect(result?.isMock).toBe(true);
    });

    it('handles cash on delivery (COD) order receipt in mock mode', async () => {
      const result = await service.createReceipt({
        orderId: 'm8v3b2',
        amount: 180000,
        description: 'Штани льон Casual',
        paymentType: 'COD',
        advanceAmount: 20000, // 200 грн аванс
        codAmount: 160000, // 1600 грн післяплата
        credentials: {
          licenseKey: 'demo_key',
          cashierPin: '1234',
        },
      });

      expect(result).not.toBeNull();
      expect(result?.receiptUrl).toContain('https://check.checkbox.ua/');
      expect(result?.status).toBe('REGISTERED');
    });
  });

  describe('createReturnReceipt', () => {
    it('returns true when reversing/cancelling mock receipt', async () => {
      const isReturned = await service.createReturnReceipt('cb_mock_receipt_123', {
        licenseKey: 'mock_license',
        cashierPin: '1234',
      });
      expect(isReturned).toBe(true);
    });
  });
});
