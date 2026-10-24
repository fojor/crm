import crypto from 'crypto';
import Redis from 'ioredis';
import { env } from '../config/env';

export interface CreateInvoiceParams {
  orderId: string;
  amount: number; // in UAH (converted to kopiykas automatically, e.g. 150.50 -> 15050)
  description?: string;
  destination?: string;
  redirectUrl: string;
  webHookUrl: string;
  token?: string;
}

export interface MonobankWebhookPayload {
  invoiceId: string;
  status: 'created' | 'processing' | 'hold' | 'success' | 'failure' | 'reversed' | 'expired';
  failureReason?: string;
  amount: number; // in kopiykas
  ccy: number;
  reference: string; // our orderId
  createdDate: number;
  modifiedDate: number;
}

export interface MonobankMerchantDetails {
  merchantId: string;
  merchantName: string;
  edrpou?: string;
}

const MONO_API_URL = 'https://api.monobank.ua';

export class MonobankService {
  constructor(
    private readonly defaultToken?: string,
    private readonly redis?: Redis
  ) {}

  /**
   * Отримання інформації про мерчанта для перевірки валідності токена (/api/merchant/details)
   */
  async getMerchantDetails(token?: string): Promise<MonobankMerchantDetails | null> {
    const activeToken = (token || this.defaultToken)?.trim();
    if (!activeToken) {
      return null;
    }

    const isDevEnv = env.NODE_ENV !== 'production';
    if (
      activeToken.startsWith('test_') ||
      activeToken.startsWith('mock_') ||
      (isDevEnv && Boolean(env.MONO_TOKEN) && activeToken === env.MONO_TOKEN)
    ) {
      return {
        merchantId: 'test_merchant_id',
        merchantName: 'Тестовий Мерчант (Dev)',
        edrpou: '12345678',
      };
    }

    try {
      const response = await fetch(`${MONO_API_URL}/api/merchant/details`, {
        method: 'GET',
        headers: {
          'X-Token': activeToken,
        },
      });

      if (!response.ok) {
        return null;
      }

      const json = (await response.json()) as any;
      if (json && (json.merchantId || json.merchantName)) {
        return {
          merchantId: json.merchantId || '',
          merchantName: json.merchantName || '',
          edrpou: json.edrpou || '',
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * Створення інвойсу в Monobank Acquiring (/api/merchant/invoice/create)
   */
  async createInvoice(params: CreateInvoiceParams): Promise<{ invoiceId: string; pageUrl: string }> {
    const token = params.token || this.defaultToken;

    // Режим розробки без токена: генеруємо реалістичне посилання для тестування
    if (!token) {
      const mockId = `mock-inv-${Date.now()}`;
      return {
        invoiceId: mockId,
        pageUrl: `https://pay.mbnk.biz/${mockId}`,
      };
    }

    // Сума в копійках: 1.00 грн -> 100, 1200.50 грн -> 120050
    const amountInKopiykas = Math.round(params.amount * 100);

    const desc = params.description || params.destination || `Замовлення ${params.orderId}`;
    const destination = params.destination || `Оплата замовлення ${params.orderId}: ${desc}`;

    const body = {
      amount: amountInKopiykas,
      ccy: 980, // UAH
      merchantPaymInfo: {
        reference: params.orderId,
        destination,
        comment: desc,
      },
      redirectUrl: params.redirectUrl,
      webHookUrl: params.webHookUrl,
      validity: 3600 * 24, // 24 години
      paymentType: 'debit',
    };

    const response = await fetch(`${MONO_API_URL}/api/merchant/invoice/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Token': token,
      },
      body: JSON.stringify(body),
    });

    const json = (await response.json()) as any;

    if (!response.ok || !json.invoiceId) {
      const errorMsg = json.errText || json.errorDescription || 'Помилка створення рахунку Monobank';
      throw new Error(`[Monobank] ${errorMsg}`);
    }

    return {
      invoiceId: json.invoiceId,
      pageUrl: json.pageUrl,
    };
  }

  /**
   * Отримання публічного ключа банку для верифікації вебхуків (кешується в Redis на 7 днів)
   */
  async getPublicKey(token?: string): Promise<string | null> {
    const activeToken = token || this.defaultToken;
    if (!activeToken) {
      return null;
    }

    const tokenHash = crypto.createHash('md5').update(activeToken).digest('hex');
    const cacheKey = `mono:pubkey:${tokenHash}`;

    if (this.redis) {
      try {
        const cached = await this.redis.get(cacheKey);
        if (cached) {
          return cached;
        }
      } catch {
        // Fallback silently
      }
    }

    try {
      const response = await fetch(`${MONO_API_URL}/api/merchant/pubkey`, {
        headers: { 'X-Token': activeToken },
      });

      if (!response.ok) {
        return null;
      }

      const json = (await response.json()) as any;
      if (json.key) {
        if (this.redis) {
          try {
            await this.redis.set(cacheKey, json.key, 'EX', 60 * 60 * 24 * 7); // 7 days
          } catch {
            // Silently continue if Redis is unreachable
          }
        }
        return json.key;
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * Верифікація криптографічного ECDSA (SHA256) підпису вхідного вебхука Monobank (X-Sign)
   */
  verifyWebhookSignature(
    rawBody: Buffer | string,
    signatureBase64: string,
    pubKeyBase64: string
  ): boolean {
    if (!signatureBase64 || !pubKeyBase64) {
      return false;
    }

    try {
      let pem = pubKeyBase64.trim();
      // Monobank повертає base64-encoded PEM (починається з 'LS0t' = '----')
      if (pem.startsWith('LS0t')) {
        pem = Buffer.from(pem, 'base64').toString('utf8');
      } else if (!pem.includes('BEGIN PUBLIC KEY')) {
        pem = `-----BEGIN PUBLIC KEY-----\n${pem}\n-----END PUBLIC KEY-----`;
      }

      const verifier = crypto.createVerify('SHA256');
      verifier.update(rawBody);
      verifier.end();

      return verifier.verify(pem, Buffer.from(signatureBase64, 'base64'));
    } catch {
      return false;
    }
  }
}
