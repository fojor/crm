import { describe, it, expect } from 'vitest';
import {
  ukrainianPhoneSchema,
  createQuickLinkSchema,
  checkoutFormSchema,
  updateSellerSettingsSchema,
} from '../index';

describe('packages/validation', () => {
  describe('ukrainianPhoneSchema', () => {
    it('normalizes valid Ukrainian mobile numbers to +380XXXXXXXXX', () => {
      expect(ukrainianPhoneSchema.parse('+380971234567')).toBe('+380971234567');
      expect(ukrainianPhoneSchema.parse('380971234567')).toBe('+380971234567');
      expect(ukrainianPhoneSchema.parse('0971234567')).toBe('+380971234567');
      expect(ukrainianPhoneSchema.parse('097-123-45-67')).toBe('+380971234567');
      expect(ukrainianPhoneSchema.parse('+38 (097) 123 45 67')).toBe('+380971234567');
    });

    it('rejects invalid or foreign numbers', () => {
      expect(() => ukrainianPhoneSchema.parse('12345')).toThrow();
      expect(() => ukrainianPhoneSchema.parse('+14155552671')).toThrow();
      expect(() => ukrainianPhoneSchema.parse('+48123456789')).toThrow();
      expect(() => ukrainianPhoneSchema.parse('097123456')).toThrow(); // only 9 digits
      expect(() => ukrainianPhoneSchema.parse('')).toThrow();
    });
  });

  describe('createQuickLinkSchema', () => {
    it('validates correct quick link inputs', () => {
      const valid = {
        amount: 1500,
        description: 'Светр беж оверсайз M',
        igRecipientId: 'cust_12345',
        conversationId: 'conv_123',
      };
      const result = createQuickLinkSchema.parse(valid);
      expect(result.amount).toBe(1500);
      expect(result.description).toBe('Светр беж оверсайз M');
    });

    it('rejects invalid amount or empty description', () => {
      expect(() =>
        createQuickLinkSchema.parse({
          amount: 0,
          description: 'Худі',
          igRecipientId: 'cust_1',
        })
      ).toThrow();

      expect(() =>
        createQuickLinkSchema.parse({
          amount: -50,
          description: 'Худі',
          igRecipientId: 'cust_1',
        })
      ).toThrow();

      expect(() =>
        createQuickLinkSchema.parse({
          amount: 100,
          description: ' ',
          igRecipientId: 'cust_1',
        })
      ).toThrow();
    });
  });

  describe('checkoutFormSchema', () => {
    it('validates a complete checkout form', () => {
      const form = {
        customerName: 'Олена Ковальчук',
        customerPhone: '0671234567',
        deliveryCityRef: '8d5a980d-391c-11dd-90d9-001a92567626',
        deliveryCityName: 'Київ',
        deliveryWarehouseRef: 'wh_1_kyiv',
        deliveryWarehouseNum: '1',
      };
      const parsed = checkoutFormSchema.parse(form);
      expect(parsed.customerPhone).toBe('+380671234567');
      expect(parsed.customerName).toBe('Олена Ковальчук');
    });

    it('rejects when required delivery fields are missing', () => {
      expect(() =>
        checkoutFormSchema.parse({
          customerName: 'Олена',
          customerPhone: '0671234567',
          deliveryCityRef: '',
          deliveryCityName: '',
          deliveryWarehouseRef: '',
          deliveryWarehouseNum: '',
        })
      ).toThrow();
    });
  });

  describe('updateSellerSettingsSchema', () => {
    it('parses valid optional settings', () => {
      const settings = {
        npApiKey: 'np_key_123',
        monoToken: 'mono_token_456',
      };
      const parsed = updateSellerSettingsSchema.parse(settings);
      expect(parsed.npApiKey).toBe('np_key_123');
      expect(parsed.monoToken).toBe('mono_token_456');
    });
  });
});
