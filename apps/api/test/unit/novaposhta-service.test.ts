import { describe, it, expect } from 'vitest';
import { NovaPoshtaService, sanitizeWarehouseSearch } from '../../src/services/nova-poshta';

describe('NovaPoshtaService (Unit & Mock Mode)', () => {
  // Empty apiKey triggers the internal dev/mock directory
  const np = new NovaPoshtaService();

  describe('sanitizeWarehouseSearch', () => {
    it('strips branch and postomat prefixes properly', () => {
      expect(sanitizeWarehouseSearch('відділення №42')).toBe('42');
      expect(sanitizeWarehouseSearch('відділення 150')).toBe('150');
      expect(sanitizeWarehouseSearch('№4401')).toBe('4401');
      expect(sanitizeWarehouseSearch('поштомат №1001')).toBe('1001');
      expect(sanitizeWarehouseSearch('вул. Хрещатик')).toBe('вул. Хрещатик');
      expect(sanitizeWarehouseSearch('')).toBe('');
    });
  });

  describe('searchCities', () => {
    it('returns filtered mock cities for valid search query', async () => {
      const cities = await np.searchCities('Київ');
      expect(cities.length).toBeGreaterThan(0);
      expect(cities[0].name).toBe('Київ');
    });

    it('returns empty array for queries shorter than 2 chars', async () => {
      const cities = await np.searchCities('К');
      expect(cities).toEqual([]);
    });
  });

  describe('getWarehouses filtering', () => {
    const kyivRef = '8d5a980d-391c-11dd-90d9-001a92567626';

    it('returns all warehouses when filterType is all', async () => {
      const all = await np.getWarehouses(kyivRef, 'all');
      expect(all.length).toBe(5);
      const types = new Set(all.map((w) => w.type));
      expect(types.has('branch')).toBe(true);
      expect(types.has('postomat')).toBe(true);
    });

    it('returns only branches when filterType is branch', async () => {
      const branches = await np.getWarehouses(kyivRef, 'branch');
      expect(branches.length).toBeGreaterThan(0);
      expect(branches.every((w) => w.type === 'branch')).toBe(true);
    });

    it('returns only postomats when filterType is postomat', async () => {
      const postomats = await np.getWarehouses(kyivRef, 'postomat');
      expect(postomats.length).toBeGreaterThan(0);
      expect(postomats.every((w) => w.type === 'postomat')).toBe(true);
    });

    it('filters warehouses by search query (number or street name)', async () => {
      const filteredByNumber = await np.getWarehouses(kyivRef, 'branch', '2');
      expect(filteredByNumber.length).toBeGreaterThan(0);
      expect(filteredByNumber.some((w) => w.number.includes('2'))).toBe(true);

      const filteredByStreet = await np.getWarehouses(kyivRef, 'all', 'Хрещатик');
      expect(filteredByStreet.length).toBeGreaterThan(0);
      expect(filteredByStreet[0].name.toLowerCase()).toContain('хрещатик');
    });
  });

  describe('getPrintMarkingUrl', () => {
    it('generates the correct PDF marking URL', () => {
      const url = np.getPrintMarkingUrl('20451234567890', 'test_key');
      expect(url).toBe(
        'https://my.novaposhta.ua/orders/printMarking85x85/orders[]/20451234567890/type/pdf/apiKey/test_key'
      );
    });
  });

  describe('getSenderProfile', () => {
    it('returns null for empty apiKey', async () => {
      const profile = await np.getSenderProfile('');
      expect(profile).toBeNull();
    });

    it('returns mock sender profile for test or mock keys', async () => {
      const profile = await np.getSenderProfile('test_key');
      expect(profile).toBeDefined();
      expect(profile?.senderCityName).toBe('Київ');
      expect(profile?.senderCityRef).toBe('8d5a980d-391c-11dd-90d9-001a92567626');
      expect(profile?.senderWarehouseRef).toBe('1ec09d88-e1c2-11e3-8c4a-0050568002cf');
      expect(profile?.senderWarehouseName).toBe('Відділення №1: вул. Пирогівський шлях, 135');
    });
  });
});

