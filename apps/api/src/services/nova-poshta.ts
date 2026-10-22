import Redis from 'ioredis';

export interface CityOption {
  ref: string;
  name: string;
  area: string;
  region?: string;
  present: string;
}

export interface WarehouseOption {
  ref: string;
  name: string;
  number: string;
  type: 'branch' | 'postomat';
}

export interface CreateWaybillParams {
  apiKey: string;
  senderRef: string;
  contactSenderRef: string;
  senderPhone: string;
  senderCityRef: string;
  senderWarehouseRef: string;
  recipientCityRef: string;
  recipientWarehouseRef: string;
  recipientName: string;
  recipientPhone: string;
  cost: number; // in UAH
  description: string;
  weightKg?: number;
  backwardDelivery?: {
    amount: number; // in UAH (післяплата / грошовий переказ)
    payerType?: 'Recipient' | 'Sender';
    cargoType?: 'Money';
  };
}

const NP_API_URL = 'https://api.novaposhta.ua/v2.0/json/';

// Демо-довідник на випадок відсутності API-ключа в режимі розробки
const MOCK_CITIES: CityOption[] = [
  { ref: '8d5a980d-391c-11dd-90d9-001a92567626', name: 'Київ', area: 'Київська', present: 'м. Київ, Київська обл.' },
  { ref: 'db5c88f5-391c-11dd-90d9-001a92567626', name: 'Львів', area: 'Львівська', present: 'м. Львів, Львівська обл.' },
  { ref: 'db5c88d0-391c-11dd-90d9-001a92567626', name: 'Одеса', area: 'Одеська', present: 'м. Одеса, Одеська обл.' },
  { ref: 'db5c88e0-391c-11dd-90d9-001a92567626', name: 'Дніпро', area: 'Дніпропетровська', present: 'м. Дніпро, Дніпропетровська обл.' },
  { ref: 'db5c88c0-391c-11dd-90d9-001a92567626', name: 'Харків', area: 'Харківська', present: 'м. Харків, Харківська обл.' },
  { ref: 'db5c8892-391c-11dd-90d9-001a92567626', name: 'Вінниця', area: 'Вінницька', present: 'м. Вінниця, Вінницька обл.' },
];

const MOCK_WAREHOUSES: Record<string, WarehouseOption[]> = {
  '8d5a980d-391c-11dd-90d9-001a92567626': [
    { ref: 'wh-1-kyiv', name: 'Відділення №1 (до 30 кг): вул. Пирогівський шлях, 135', number: '1', type: 'branch' },
    { ref: 'wh-42-kyiv', name: 'Відділення №42 (до 30 кг): вул. Хрещатик, 22', number: '42', type: 'branch' },
    { ref: 'wh-150-kyiv', name: 'Відділення №150 (до 30 кг): просп. Перемоги, 18', number: '150', type: 'branch' },
    { ref: 'pm-1001-kyiv', name: 'Поштомат №1001: вул. Велика Васильківська, 5', number: '1001', type: 'postomat' },
    { ref: 'pm-1045-kyiv', name: 'Поштомат №1045: вул. Антоновича, 176', number: '1045', type: 'postomat' },
  ],
};

export function sanitizeWarehouseSearch(search?: string): string {
  if (!search) return '';
  let s = search.trim();
  s = s.replace(/^(відділення|поштомат|відділ|пункт)\s*(№|no|#)?\s*/i, '');
  s = s.replace(/^(№|no|#)\s*/i, '');
  return s.trim();
}

export class NovaPoshtaService {
  constructor(
    private readonly defaultApiKey?: string,
    private readonly redis?: Redis
  ) {}

  private async safeCacheSet(key: string, value: string, mode: 'EX', seconds: number): Promise<void> {
    if (!this.redis) return;
    try {
      await this.redis.set(key, value, mode, seconds);
    } catch {
      // Ігноруємо помилки запису в кеш, якщо Redis недоступний
    }
  }

  /**
   * Пошук населених пунктів із кешуванням у Redis на 24 години
   */
  async searchCities(query: string, customApiKey?: string): Promise<CityOption[]> {
    const cleanQuery = query.trim().toLowerCase();
    if (!cleanQuery || cleanQuery.length < 2) {
      return [];
    }

    const cacheKey = `np:v2:cities:${cleanQuery}`;

    if (this.redis) {
      try {
        const cached = await this.redis.get(cacheKey);
        if (cached) {
          return JSON.parse(cached);
        }
      } catch {
        // Fallback silently to direct fetch on Redis errors
      }
    }

    const apiKey = customApiKey || this.defaultApiKey;

    // Якщо ключ не налаштовано — віддаємо локальні мок-дані для розробки
    if (!apiKey) {
      const filtered = MOCK_CITIES.filter((c) =>
        c.name.toLowerCase().includes(cleanQuery) || c.present.toLowerCase().includes(cleanQuery)
      );
      await this.safeCacheSet(cacheKey, JSON.stringify(filtered), 'EX', 60 * 60 * 24);
      return filtered;
    }

    try {
      const fetchCities = async () => {
        const response = await fetch(NP_API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            apiKey,
            modelName: 'Address',
            calledMethod: 'searchSettlements',
            methodProperties: {
              CityName: cleanQuery,
              Limit: '50',
              Page: '1',
            },
          }),
        });
        return (await response.json()) as any;
      };

      let json = await fetchCities();

      // Якщо Nova Poshta повертає "To many requests", робимо паузу 700мс і одну повторну спробу
      if (!json.success && json.errors?.some((e: string) => e.toLowerCase().includes('many requests'))) {
        await new Promise((resolve) => setTimeout(resolve, 700));
        json = await fetchCities();
      }

      if (!json.success || !json.data || !json.data[0]?.Addresses) {
        if (json.errors?.length) {
          console.warn('[NovaPoshta] searchCities API errors, using mock data:', json.errors);
        }
        return MOCK_CITIES.filter((c) =>
          c.name.toLowerCase().includes(cleanQuery) || c.present.toLowerCase().includes(cleanQuery)
        );
      }

      const results: CityOption[] = json.data[0].Addresses.map((addr: any) => ({
        ref: addr.DeliveryCity || addr.Ref,
        name: addr.MainDescription,
        area: addr.Area,
        region: addr.Region,
        present: addr.Present,
      }));

      if (results.length > 0) {
        await this.safeCacheSet(cacheKey, JSON.stringify(results), 'EX', 60 * 60 * 24); // 24 hours
      }

      return results;
    } catch {
      return MOCK_CITIES.filter((c) =>
        c.name.toLowerCase().includes(cleanQuery) || c.present.toLowerCase().includes(cleanQuery)
      );
    }
  }

  /**
   * Отримання списку відділень/поштоматів для обраного міста з кешуванням у Redis на 6 годин
   */
  async getWarehouses(
    cityRef: string,
    filterType?: 'branch' | 'postomat' | 'all',
    searchQuery?: string,
    customApiKey?: string
  ): Promise<WarehouseOption[]> {
    if (!cityRef) {
      return [];
    }

    const cleanSearch = searchQuery ? searchQuery.trim() : '';
    const cacheKey = `np:v2:warehouses:${cityRef}:${filterType || 'all'}:${cleanSearch.toLowerCase()}`;

    if (this.redis) {
      try {
        const cached = await this.redis.get(cacheKey);
        if (cached) {
          return JSON.parse(cached);
        }
      } catch {
        // Fallback silently to direct fetch
      }
    }

    const apiKey = customApiKey || this.defaultApiKey;

    // Якщо ключ не налаштовано — віддаємо мок-відділення (для локальної розробки/тестів)
    if (!apiKey) {
      let warehouses = MOCK_WAREHOUSES[cityRef] || [
        { ref: `wh-1-${cityRef}`, name: 'Відділення №1: вул. Центральна, 1', number: '1', type: 'branch' },
        { ref: `wh-2-${cityRef}`, name: 'Відділення №2: вул. Соборна, 25', number: '2', type: 'branch' },
        { ref: `pm-1-${cityRef}`, name: 'Поштомат №501: вул. Шевченка, 10', number: '501', type: 'postomat' },
      ];

      if (cleanSearch) {
        const lowerSearch = cleanSearch.toLowerCase();
        warehouses = warehouses.filter(
          (w) => w.number.includes(lowerSearch) || w.name.toLowerCase().includes(lowerSearch)
        );
      }

      const results =
        filterType && filterType !== 'all' ? warehouses.filter((w) => w.type === filterType) : warehouses;
      if (results.length > 0) {
        await this.safeCacheSet(cacheKey, JSON.stringify(results), 'EX', 60 * 60 * 6);
      }
      return results;
    }

    const POSTOMAT_TYPE_REF = 'f9316480-5f2d-425d-bc2c-ac7cd29decf0';
    const methodProperties: Record<string, string> = {
      CityRef: cityRef,
      Limit: '500',
      Page: '1',
    };

    if (filterType === 'postomat') {
      methodProperties.TypeOfWarehouseRef = POSTOMAT_TYPE_REF;
    }

    const sanitizedSearch = sanitizeWarehouseSearch(cleanSearch);
    if (sanitizedSearch) {
      methodProperties.FindByString = sanitizedSearch;
    }

    try {
      const fetchWarehousesFromNp = async (props: Record<string, string>) => {
        const response = await fetch(NP_API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            apiKey,
            modelName: 'Address',
            calledMethod: 'getWarehouses',
            methodProperties: props,
          }),
        });
        return (await response.json()) as any;
      };

      let json = await fetchWarehousesFromNp(methodProperties);

      // Якщо Nova Poshta повертає "To many requests", робимо паузу 700мс і одну повторну спробу
      if (!json.success && json.errors?.some((e: string) => e.toLowerCase().includes('many requests'))) {
        await new Promise((resolve) => setTimeout(resolve, 700));
        json = await fetchWarehousesFromNp(methodProperties);
      }

      // Якщо за CityRef нічого не знайдено і немає пошукового запиту, спробуємо SettlementRef
      if ((!json.success || !json.data || json.data.length === 0) && !sanitizedSearch) {
        const fallbackProps = { ...methodProperties };
        delete fallbackProps.CityRef;
        fallbackProps.SettlementRef = cityRef;
        const fallbackJson = await fetchWarehousesFromNp(fallbackProps);
        if (fallbackJson.success && fallbackJson.data && fallbackJson.data.length > 0) {
          json = fallbackJson;
        }
      }

      if (!json.success || !json.data || json.data.length === 0) {
        if (json.errors?.length) {
          console.warn('[NovaPoshta] getWarehouses API errors, using mock data:', json.errors);
        }
        let warehouses = MOCK_WAREHOUSES[cityRef] || [
          { ref: `wh-1-${cityRef}`, name: 'Відділення №1: вул. Центральна, 1', number: '1', type: 'branch' },
          { ref: `wh-2-${cityRef}`, name: 'Відділення №2: вул. Соборна, 25', number: '2', type: 'branch' },
          { ref: `pm-1-${cityRef}`, name: 'Поштомат №501: вул. Шевченка, 10', number: '501', type: 'postomat' },
        ];

        if (sanitizedSearch) {
          const lower = sanitizedSearch.toLowerCase();
          warehouses = warehouses.filter((w) => w.number.includes(lower) || w.name.toLowerCase().includes(lower));
        }

        return filterType && filterType !== 'all' ? warehouses.filter((w) => w.type === filterType) : warehouses;
      }

      let results: WarehouseOption[] = json.data.map((wh: any) => {
        const isPostomat =
          wh.TypeOfWarehouse === POSTOMAT_TYPE_REF ||
          wh.TypeOfWarehouse?.toLowerCase().includes('поштомат') ||
          wh.Description?.toLowerCase().includes('поштомат') ||
          wh.CategoryOfWarehouse === 'Postomat';

        return {
          ref: wh.Ref,
          name: wh.Description,
          number: wh.Number,
          type: isPostomat ? 'postomat' : 'branch',
        };
      });

      if (filterType && filterType !== 'all') {
        results = results.filter((w) => w.type === filterType);
      }

      // Сортуємо відділення та поштомати за зростанням номера
      results.sort((a, b) => {
        const numA = parseInt(a.number, 10);
        const numB = parseInt(b.number, 10);
        if (!isNaN(numA) && !isNaN(numB)) {
          return numA - numB;
        }
        return a.number.localeCompare(b.number);
      });

      if (results.length > 0) {
        await this.safeCacheSet(cacheKey, JSON.stringify(results), 'EX', 60 * 60 * 6); // 6 hours
      }

      return results;
    } catch (err) {
      console.error('[NovaPoshta] getWarehouses unexpected error:', err);
      return [];
    }
  }

  /**
   * Отримання профілю відправника за API-ключем (SenderRef, ContactSenderRef, Phone, City, Warehouse)
   */
  async getSenderProfile(apiKey: string): Promise<{
    senderRef: string;
    contactSenderRef: string;
    senderPhone: string;
    senderCityRef: string;
    senderCityName?: string;
    senderWarehouseRef?: string;
    senderWarehouseName?: string;
  } | null> {
    if (!apiKey) return null;

    if (apiKey.includes('mock') || apiKey.startsWith('test_') || apiKey === 'test') {
      return {
        senderRef: 'mock-sender-ref',
        contactSenderRef: 'mock-contact-sender-ref',
        senderPhone: '380671112233',
        senderCityRef: '8d5a980d-391c-11dd-90d9-001a92567626',
        senderCityName: 'Київ',
        senderWarehouseRef: '1ec09d88-e1c2-11e3-8c4a-0050568002cf',
        senderWarehouseName: 'Відділення №1: вул. Пирогівський шлях, 135',
      };
    }

    try {
      // 1. Отримуємо контрагента відправника (Counterparty.getCounterparties)
      const cpResponse = await fetch(NP_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey,
          modelName: 'Counterparty',
          calledMethod: 'getCounterparties',
          methodProperties: {
            CounterpartyProperty: 'Sender',
          },
        }),
      });
      const cpJson = (await cpResponse.json()) as any;
      if (!cpJson.success || !cpJson.data?.[0]?.Ref) {
        return null;
      }

      const senderRef = cpJson.data[0].Ref;
      let senderCityRef =
        cpJson.data[0].City && cpJson.data[0].City !== '00000000-0000-0000-0000-000000000000'
          ? cpJson.data[0].City
          : '';
      let senderCityName = '';
      let senderWarehouseRef = '';
      let senderWarehouseName = '';

      // 2. Отримуємо контактну особу відправника (Counterparty.getCounterpartyContactPersons)
      const contactResponse = await fetch(NP_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey,
          modelName: 'Counterparty',
          calledMethod: 'getCounterpartyContactPersons',
          methodProperties: {
            Ref: senderRef,
          },
        }),
      });
      const contactJson = (await contactResponse.json()) as any;
      const contactSenderRef = contactJson.data?.[0]?.Ref || '';
      const senderPhone = contactJson.data?.[0]?.Phones || '380671112233';

      // 3. Автоматично підтягуємо місто та відділення відправника з останніх накладних
      // API Нової Пошти обмежує інтервал між DateTimeFrom та DateTimeTo максимум 3 місяцями (до 90 днів)
      const now = new Date();
      const past = new Date(Date.now() - 85 * 24 * 3600 * 1000); // 85 днів (до 3 місяців)
      const formatDate = (d: Date) =>
        String(d.getDate()).padStart(2, '0') +
        '.' +
        String(d.getMonth() + 1).padStart(2, '0') +
        '.' +
        d.getFullYear();

      try {
        const docsRes = await fetch(NP_API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            apiKey,
            modelName: 'InternetDocument',
            calledMethod: 'getDocumentList',
            methodProperties: {
              DateTimeFrom: formatDate(past),
              DateTimeTo: formatDate(now),
              Page: '1',
              GetFullList: '1', // Обов'язково '1' для отримання повної історії відправок за період
            },
          }),
        });
        const docsJson = (await docsRes.json()) as any;
        if (docsJson.success && Array.isArray(docsJson.data) && docsJson.data.length > 0) {
          const doc = docsJson.data.find((d: any) => d.CitySender || d.SenderAddress) || docsJson.data[0];
          if (doc) {
            if (doc.CitySender) senderCityRef = doc.CitySender;
            if (doc.SenderAddress) senderWarehouseRef = doc.SenderAddress;
            if (doc.CitySenderDescription) senderCityName = doc.CitySenderDescription;
            if (doc.SenderAddressDescription) senderWarehouseName = doc.SenderAddressDescription;
          }
        }
      } catch (docErr) {
        console.warn('[NovaPoshta] Could not fetch recent documents for sender profile:', docErr);
      }

      // 4. Якщо відділення не знайдено в накладних, перевіряємо збережені адреси контрагента
      if (!senderWarehouseRef) {
        try {
          const addrRes = await fetch(NP_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              apiKey,
              modelName: 'Counterparty',
              calledMethod: 'getCounterpartyAddresses',
              methodProperties: {
                Ref: senderRef,
                CounterpartyProperty: 'Sender',
              },
            }),
          });
          const addrJson = (await addrRes.json()) as any;
          if (addrJson.success && Array.isArray(addrJson.data) && addrJson.data.length > 0) {
            const addr = addrJson.data[0];
            if (addr.Ref) senderWarehouseRef = addr.Ref;
            if (addr.Description) senderWarehouseName = addr.Description;
            if (addr.CityRef && !senderCityRef) senderCityRef = addr.CityRef;
            if (addr.CityDescription && !senderCityName) senderCityName = addr.CityDescription;
          }
        } catch {
          // ignore
        }
      }

      // 4b. Додатковий fallback: якщо місто відправника не визначено, перевіряємо адресну книгу Одержувача (адреси з мобільного додатку / кабінету)
      if (!senderCityRef) {
        try {
          const recCpRes = await fetch(NP_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              apiKey,
              modelName: 'Counterparty',
              calledMethod: 'getCounterparties',
              methodProperties: {
                CounterpartyProperty: 'Recipient',
              },
            }),
          });
          const recCpJson = (await recCpRes.json()) as any;
          if (recCpJson.success && Array.isArray(recCpJson.data)) {
            for (const recCp of recCpJson.data) {
              const recAddrRes = await fetch(NP_API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  apiKey,
                  modelName: 'Counterparty',
                  calledMethod: 'getCounterpartyAddresses',
                  methodProperties: {
                    Ref: recCp.Ref,
                    CounterpartyProperty: 'Recipient',
                  },
                }),
              });
              const recAddrJson = (await recAddrRes.json()) as any;
              if (recAddrJson.success && Array.isArray(recAddrJson.data) && recAddrJson.data.length > 0) {
                const validAddrs = recAddrJson.data.filter(
                  (a: any) => a.CityRef && a.CityRef !== '00000000-0000-0000-0000-000000000000'
                );
                const bestAddr = validAddrs[validAddrs.length - 1];
                if (bestAddr) {
                  senderCityRef = bestAddr.CityRef;
                  if (bestAddr.CityDescription) senderCityName = bestAddr.CityDescription;
                  break;
                }
              }
            }
          }
        } catch {
          // ignore
        }
      }

      // 5. Якщо WarehouseRef є, але назва відділення порожня або потрібне місто — запитуємо довідник відділень (Address.getWarehouses)
      if (senderWarehouseRef && (!senderWarehouseName || !senderCityName || !senderCityRef)) {
        try {
          const fetchWh = async (props: Record<string, string>) => {
            const res = await fetch(NP_API_URL, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                apiKey,
                modelName: 'Address', // Офіційна назва моделі Nova Poshta
                calledMethod: 'getWarehouses',
                methodProperties: props,
              }),
            });
            return (await res.json()) as any;
          };

          let whJson: any = null;
          if (senderCityRef) {
            whJson = await fetchWh({
              CityRef: senderCityRef,
              Ref: senderWarehouseRef,
            });
          }

          if (!whJson?.success || !whJson?.data?.length) {
            whJson = await fetchWh({
              Ref: senderWarehouseRef,
            });
          }

          if (whJson?.success && Array.isArray(whJson.data) && whJson.data[0]) {
            const wh = whJson.data[0];
            if (wh.Description) senderWarehouseName = wh.Description;
            if (!senderCityRef && wh.CityRef) senderCityRef = wh.CityRef;
            if (!senderCityName && wh.CityDescription) senderCityName = wh.CityDescription;
          }
        } catch (whErr) {
          console.warn('[NovaPoshta] Could not resolve warehouse description:', whErr);
        }
      }

      // 6. Якщо CityRef є, але назва міста порожня — дотягуємо назву з довідника міст (Address.getCities)
      if (senderCityRef && !senderCityName) {
        try {
          const cityRes = await fetch(NP_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              apiKey,
              modelName: 'Address',
              calledMethod: 'getCities',
              methodProperties: {
                Ref: senderCityRef,
              },
            }),
          });
          const cityJson = (await cityRes.json()) as any;
          if (cityJson.success && cityJson.data?.[0]?.Description) {
            senderCityName = cityJson.data[0].Description;
          }
        } catch (cityErr) {
          console.warn('[NovaPoshta] Could not resolve city description from getCities:', cityErr);
        }
      }

      // 7. Fallback для міста через getSettlements (якщо senderCityRef це SettlementRef)
      if (senderCityRef && !senderCityName) {
        try {
          const settlRes = await fetch(NP_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              apiKey,
              modelName: 'AddressGeneral',
              calledMethod: 'getSettlements',
              methodProperties: {
                Ref: senderCityRef,
              },
            }),
          });
          const settlJson = (await settlRes.json()) as any;
          if (settlJson.success && settlJson.data?.[0]?.Description) {
            senderCityName = settlJson.data[0].Description;
          }
        } catch {
          // ignore
        }
      }

      return {
        senderRef,
        contactSenderRef,
        senderPhone,
        senderCityRef,
        senderCityName: senderCityName || undefined,
        senderWarehouseRef: senderWarehouseRef || undefined,
        senderWarehouseName: senderWarehouseName || undefined,
      };
    } catch (err) {
      console.error('[NovaPoshta] Failed to get sender profile:', err);
      return null;
    }
  }

  /**
   * Створення експрес-накладної (ТТН)
   */
  async createWaybill(params: CreateWaybillParams): Promise<{ ttnNumber: string; ref: string }> {
    // В тестовому режимі або при mock-параметрах повертаємо реалістичний тестовий номер
    if (
      !params.apiKey ||
      !params.senderRef ||
      params.senderRef.includes('mock') ||
      params.senderWarehouseRef?.includes('mock') ||
      params.contactSenderRef?.includes('mock')
    ) {
      const randomDigits = Math.floor(1000000000 + Math.random() * 9000000000);
      return {
        ttnNumber: `2045${randomDigits}`,
        ref: `test-ref-${Date.now()}`,
      };
    }

    // 1. Створення/отримання контактної особи одержувача
    const nameParts = params.recipientName.trim().split(/\s+/);
    const lastName = nameParts[0] || 'Покупець';
    const firstName = nameParts.slice(1).join(' ') || 'Клієнт';

    const normalizedPhone = params.recipientPhone.replace(/[^\d]/g, '');

    const recipientCounterparty = await fetch(NP_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apiKey: params.apiKey,
        modelName: 'Counterparty',
        calledMethod: 'save',
        methodProperties: {
          FirstName: firstName,
          LastName: lastName,
          Phone: normalizedPhone,
          Email: '',
          CounterpartyType: 'PrivatePerson',
          CounterpartyProperty: 'Recipient',
        },
      }),
    });

    const recipientJson = await recipientCounterparty.json() as any;
    const recipientRef = recipientJson.data?.[0]?.Ref;
    const contactRecipientRef = recipientJson.data?.[0]?.ContactPerson?.data?.[0]?.Ref;

    // Дата відправлення: сьогодні (ДД.ММ.РРРР)
    const today = new Date();
    const formattedDate = `${String(today.getDate()).padStart(2, '0')}.${String(today.getMonth() + 1).padStart(2, '0')}.${today.getFullYear()}`;

    // 2. Створення накладної InternetDocument/save
    const methodProperties: Record<string, any> = {
      SenderWarehouseIndex: '',
      RecipientWarehouseIndex: '',
      PayerType: 'Recipient',
      PaymentMethod: 'Cash',
      DateTime: formattedDate,
      CargoType: 'Parcel',
      Weight: String(params.weightKg || 1),
      ServiceType: 'WarehouseWarehouse',
      SeatsAmount: '1',
      Description: params.description || 'Одяг та аксесуари',
      Cost: String(params.cost),
      CitySender: params.senderCityRef,
      Sender: params.senderRef,
      SenderAddress: params.senderWarehouseRef,
      ContactSender: params.contactSenderRef,
      SendersPhone: params.senderPhone,
      CityRecipient: params.recipientCityRef,
      Recipient: recipientRef,
      RecipientAddress: params.recipientWarehouseRef,
      ContactRecipient: contactRecipientRef,
      RecipientsPhone: normalizedPhone,
    };

    if (params.backwardDelivery && params.backwardDelivery.amount > 0) {
      methodProperties.BackwardDeliveryData = [
        {
          PayerType: params.backwardDelivery.payerType || 'Recipient',
          CargoType: params.backwardDelivery.cargoType || 'Money',
          RedeliveryString: String(Math.round(params.backwardDelivery.amount)),
        },
      ];
    }

    const waybillResponse = await fetch(NP_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apiKey: params.apiKey,
        modelName: 'InternetDocument',
        calledMethod: 'save',
        methodProperties,
      }),
    });

    const waybillJson = await waybillResponse.json() as any;

    if (!waybillJson.success || !waybillJson.data?.[0]) {
      const errorMsg = waybillJson.errors?.join(', ') || 'Помилка створення ТТН Нової Пошти';
      throw new Error(errorMsg);
    }

    return {
      ttnNumber: waybillJson.data[0].IntDocNumber,
      ref: waybillJson.data[0].Ref,
    };
  }

  /**
   * Формування прямого посилання на друк наліпки маркування 85x85
   */
  getPrintMarkingUrl(ttnNumber: string, apiKey: string): string {
    return `https://my.novaposhta.ua/orders/printMarking85x85/orders[]/${ttnNumber}/type/pdf/apiKey/${apiKey}`;
  }
}
