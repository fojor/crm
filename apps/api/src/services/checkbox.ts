import Redis from 'ioredis';
import { env } from '../config/env';

export interface CheckboxCredentials {
  licenseKey: string;
  cashierLogin?: string;
  cashierPin: string;
}

export interface CreateFiscalReceiptParams {
  orderId: string;
  amount: number; // in kopiykas (e.g. 120000 = 1200.00 грн)
  description?: string;
  customerName?: string;
  customerPhone?: string;
  paymentType: 'FULL' | 'COD'; // FULL: 100% card prepayment, COD: післяплата (Накладений платіж)
  advanceAmount?: number; // in kopiykas (if COD with advance)
  codAmount?: number; // in kopiykas
  credentials?: CheckboxCredentials;
}

export interface CheckboxReceiptResult {
  id: string; // ID чека в Checkbox
  fiscalCode: string; // Фіскальний номер ДПС
  receiptUrl: string; // Публічне посилання на чек
  status: 'REGISTERED' | 'RETURNED' | 'FAILED';
  isMock?: boolean;
}

export interface CheckboxCashierDetails {
  cashierName: string;
  cashierId?: string;
  shiftStatus?: string;
}

const CHECKBOX_PROD_URL = 'https://api.checkbox.in.ua/api/v1';
const CHECKBOX_DEV_URL = 'https://dev-api.checkbox.in.ua/api/v1';

export class CheckboxService {
  private readonly baseUrl: string;

  constructor(
    private readonly defaultCredentials?: CheckboxCredentials,
    private readonly redis?: Redis
  ) {
    // У dev/test оточенні використовуємо тестовий пісочник Checkbox за замовчуванням
    this.baseUrl =
      env.NODE_ENV === 'production' && !process.env.CHECKBOX_USE_DEV_API
        ? CHECKBOX_PROD_URL
        : CHECKBOX_DEV_URL;
  }

  /**
   * Перевірка валідності облікових даних Checkbox (онбординг у Dashboard)
   */
  async validateCredentials(credentials?: CheckboxCredentials): Promise<CheckboxCashierDetails | null> {
    const creds = credentials || this.defaultCredentials;
    if (!creds?.licenseKey?.trim() || !creds?.cashierPin?.trim()) {
      return null;
    }

    const trimmedKey = creds.licenseKey.trim();
    const trimmedPin = creds.cashierPin.trim();

    // Якщо це мокові або тестові ключі
    if (
      trimmedKey.startsWith('mock_') ||
      trimmedKey.startsWith('test_') ||
      trimmedKey.includes('demo')
    ) {
      return {
        cashierName: creds.cashierLogin || 'Тестовий Касир (Dev)',
        cashierId: 'mock_cashier_id_123',
        shiftStatus: 'OPENED',
      };
    }

    try {
      const token = await this.signInCashier(creds);
      if (!token) {
        return null;
      }

      // Отримуємо профіль касира
      const res = await fetch(`${this.baseUrl}/cashier/me`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-License-Key': trimmedKey,
        },
      });

      if (!res.ok) {
        return {
          cashierName: creds.cashierLogin || 'Касир ФОП',
          shiftStatus: 'UNKNOWN',
        };
      }

      const cashierData = (await res.json()) as any;
      return {
        cashierName: cashierData.full_name || creds.cashierLogin || 'Касир ФОП',
        cashierId: cashierData.id,
      };
    } catch (err: any) {
      console.error('[CheckboxService] validateCredentials error:', err.message);
      return null;
    }
  }

  /**
   * Створення фіскального чека продажу (100% передоплата карткою або післяплата)
   */
  async createReceipt(params: CreateFiscalReceiptParams): Promise<CheckboxReceiptResult | null> {
    const creds = params.credentials || this.defaultCredentials;
    const isMock =
      !creds ||
      !creds.licenseKey ||
      creds.licenseKey.startsWith('mock_') ||
      creds.licenseKey.startsWith('test_') ||
      creds.licenseKey.includes('demo');

    // Якщо це тестові ключі або демо-замовлення — генеруємо стабільний демо-чек
    if (isMock) {
      const mockId = `cb_${params.orderId}_${Date.now().toString().slice(-6)}`;
      const mockFiscalCode = `4000${Math.floor(100000 + Math.random() * 900000)}`;
      return {
        id: mockId,
        fiscalCode: mockFiscalCode,
        receiptUrl: `https://checkbox.ua/check/${mockId}`,
        status: 'REGISTERED',
        isMock: true,
      };
    }

    try {
      const token = await this.ensureActiveShift(creds);
      if (!token) {
        throw new Error('Не вдалося авторизуватись або відкрити зміну касира Checkbox');
      }

      const totalUah = Math.round(params.amount / 100);
      const isCod = params.paymentType === 'COD';

      // Формуємо платежі залежно від типу замовлення
      const payments: Array<{
        type: 'CASHLESS';
        value: number; // in kopiykas
        label: string;
      }> = [];

      if (isCod) {
        // Якщо замовлення з післяплатою (можливий аванс + залишок післяплати)
        const advanceKop = params.advanceAmount || 0;
        const codKop = (params.codAmount && params.codAmount > 0) ? params.codAmount : params.amount - advanceKop;

        if (advanceKop > 0) {
          payments.push({
            type: 'CASHLESS',
            value: advanceKop,
            label: 'Передплата (Monobank)',
          });
        }
        payments.push({
          type: 'CASHLESS',
          value: codKop,
          label: 'Післяплата (Нова Пошта / NovaPay)',
        });
      } else {
        // Повна передоплата
        payments.push({
          type: 'CASHLESS',
          value: params.amount,
          label: 'Безготівкова оплата (Monobank)',
        });
      }

      // Позиція товару
      const goods = [
        {
          good: {
            code: `ITEM-${params.orderId}`,
            name: params.description || `Замовлення #${params.orderId}`,
            price: params.amount, // ціна за 1 шт у копійках
          },
          quantity: 1000, // 1.000 шт
        },
      ];

      const res = await fetch(`${this.baseUrl}/receipts/sell`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-License-Key': creds.licenseKey.trim(),
        },
        body: JSON.stringify({
          goods,
          payments,
          delivery: {
            phone: params.customerPhone || undefined,
          },
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        console.error(`[CheckboxService] /receipts/sell failed (${res.status}): ${errText}`);
        return null;
      }

      const receiptData = (await res.json()) as any;
      const receiptId = receiptData.id;
      const fiscalCode = receiptData.fiscal_code || receiptData.fiscal_order_id || `${receiptId}`;
      const receiptUrl = `https://checkbox.ua/check/${receiptId}`;

      return {
        id: receiptId,
        fiscalCode: String(fiscalCode),
        receiptUrl,
        status: 'REGISTERED',
      };
    } catch (err: any) {
      console.error('[CheckboxService] createReceipt error:', err.message);
      return null;
    }
  }

  /**
   * Створення фіскального чека повернення / сторнування (якщо клієнт відмовився від посилки)
   */
  async createReturnReceipt(receiptId: string, credentials?: CheckboxCredentials): Promise<boolean> {
    const creds = credentials || this.defaultCredentials;
    if (!creds || creds.licenseKey.startsWith('mock_') || creds.licenseKey.includes('demo')) {
      console.log(`[CheckboxService] Mock return receipt processed for receipt: ${receiptId}`);
      return true;
    }

    try {
      const token = await this.ensureActiveShift(creds);
      if (!token) return false;

      // Checkbox підтримує створення повернення на основі існуючого чека
      const res = await fetch(`${this.baseUrl}/receipts/sell`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-License-Key': creds.licenseKey.trim(),
        },
        body: JSON.stringify({
          related_receipt_id: receiptId,
          is_return: true,
        }),
      });

      return res.ok;
    } catch (err: any) {
      console.error('[CheckboxService] createReturnReceipt error:', err.message);
      return false;
    }
  }

  /**
   * Авторизація касира (отримання JWT Bearer токену)
   */
  private async signInCashier(creds: CheckboxCredentials): Promise<string | null> {
    const trimmedKey = creds.licenseKey.trim();
    const trimmedPin = creds.cashierPin.trim();

    // Кешування токена в Redis на 12 годин
    const redisKey = `checkbox_token_${trimmedKey}`;
    if (this.redis) {
      const cached = await this.redis.get(redisKey);
      if (cached) return cached;
    }

    try {
      const res = await fetch(`${this.baseUrl}/cashier/signinPinCode`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-License-Key': trimmedKey,
        },
        body: JSON.stringify({
          pin_code: trimmedPin,
        }),
      });

      if (!res.ok) {
        // Якщо це пароль замість pin_code
        if (creds.cashierLogin) {
          const resLogin = await fetch(`${this.baseUrl}/cashier/signin`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-License-Key': trimmedKey,
            },
            body: JSON.stringify({
              login: creds.cashierLogin.trim(),
              password: trimmedPin,
            }),
          });
          if (resLogin.ok) {
            const data = (await resLogin.json()) as any;
            if (this.redis && data.access_token) {
              await this.redis.set(redisKey, data.access_token, 'EX', 43200); // 12h
            }
            return data.access_token || null;
          }
        }
        return null;
      }

      const data = (await res.json()) as any;
      const token = data.access_token;
      if (this.redis && token) {
        await this.redis.set(redisKey, token, 'EX', 43200);
      }
      return token || null;
    } catch (err: any) {
      console.error('[CheckboxService] signInCashier error:', err.message);
      return null;
    }
  }

  /**
   * Перевірка чи відкрита зміна, і якщо закрита — автоматичне відкриття
   */
  private async ensureActiveShift(creds: CheckboxCredentials): Promise<string | null> {
    const token = await this.signInCashier(creds);
    if (!token) return null;

    try {
      const shiftRes = await fetch(`${this.baseUrl}/cashier/shift`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-License-Key': creds.licenseKey.trim(),
        },
      });

      if (shiftRes.ok) {
        const shiftData = (await shiftRes.json()) as any;
        if (shiftData && shiftData.status === 'OPENED') {
          return token;
        }
      }

      // Якщо зміни немає або вона закрита — відкриваємо нову зміну
      const openRes = await fetch(`${this.baseUrl}/shifts`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-License-Key': creds.licenseKey.trim(),
        },
      });

      if (!openRes.ok) {
        console.warn(`[CheckboxService] Open shift returned ${openRes.status}`);
      }
      return token;
    } catch (err: any) {
      console.error('[CheckboxService] ensureActiveShift error:', err.message);
      return token; // спробуємо продовжити навіть якщо статус зміни не вдалося дізнатись
    }
  }
}
