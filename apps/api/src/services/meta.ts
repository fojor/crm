import crypto from 'crypto';

export interface MetaSendResponse {
  recipientId: string;
  messageId: string;
}

export interface MetaWebhookEntryMessagingItem {
  sender: { id: string };
  recipient: { id: string };
  timestamp: number;
  message?: {
    mid: string;
    text?: string;
    is_echo?: boolean;
    quick_reply?: { payload: string };
    attachments?: Array<{
      type: string;
      payload: { url?: string };
    }>;
  };
  reaction?: {
    reaction?: string;
    emoji?: string;
    action?: 'react' | 'unreact';
    mid?: string;
  };
  delivery?: unknown;
  read?: unknown;
}

export interface MetaWebhookEntry {
  id: string; // IG user ID або Page ID
  time: number;
  messaging?: MetaWebhookEntryMessagingItem[];
}

export interface MetaWebhookPayload {
  object: 'instagram' | 'page';
  entry: MetaWebhookEntry[];
}

export class MetaService {
  private readonly appSecret?: string;
  private readonly apiVersion = 'v21.0';

  constructor(appSecret?: string) {
    this.appSecret = appSecret;
  }

  /**
   * Верифікація криптографічного HMAC SHA256 підпису від Meta (заголовок X-Hub-Signature-256)
   */
  verifyWebhookSignature(rawBody: Buffer, signatureHeader: string, customSecret?: string): boolean {
    const secret = customSecret || this.appSecret;
    if (!secret) {
      console.warn('[MetaService] Warning: No appSecret provided for signature verification');
      return true;
    }

    if (!signatureHeader) {
      return false;
    }

    // Заголовок має формат 'sha256=<hex_hash>'
    const parts = signatureHeader.split('=');
    if (parts.length !== 2 || parts[0] !== 'sha256') {
      return false;
    }

    const signatureHash = parts[1];
    const expectedHash = crypto
      .createHmac('sha256', secret)
      .update(rawBody)
      .digest('hex');

    const signatureBuffer = Buffer.from(signatureHash, 'utf8');
    const expectedBuffer = Buffer.from(expectedHash, 'utf8');

    if (signatureBuffer.length !== expectedBuffer.length) {
      return false;
    }

    return crypto.timingSafeEqual(signatureBuffer, expectedBuffer);
  }

  /**
   * Відправка повідомлення в Instagram Direct через Meta Graph API Send API
   */
  async sendDirectMessage(
    pageAccessToken: string,
    recipientId: string,
    text: string
  ): Promise<MetaSendResponse> {
    // Якщо токен відсутній або тестовий/mock, логуємо та повертаємо симуляцію
    if (!pageAccessToken || pageAccessToken.startsWith('mock-')) {
      const mockMid = `mid.mock.${Date.now()}.${Math.random().toString(36).substring(7)}`;
      console.log(`[MetaService (Mock)] Sent Direct to ${recipientId}: "${text}" (mid: ${mockMid})`);
      return {
        recipientId,
        messageId: mockMid,
      };
    }

    const baseHost = pageAccessToken.startsWith('IG')
      ? 'https://graph.instagram.com'
      : 'https://graph.facebook.com';
    const url = `${baseHost}/${this.apiVersion}/me/messages`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${pageAccessToken}`,
      },
      body: JSON.stringify({
        recipient: { id: recipientId },
        message: { text },
        messaging_type: 'RESPONSE',
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      let errorMessage = `Meta Graph API error (${response.status}): ${errorBody}`;
      try {
        const errorJson = JSON.parse(errorBody);
        if (errorJson.error?.message) {
          errorMessage = `Meta Graph API error: ${errorJson.error.message} (code: ${errorJson.error.code})`;
        }
      } catch {
        // ігноруємо помилку парсингу JSON
      }
      throw new Error(errorMessage);
    }

    const data = (await response.json()) as { recipient_id: string; message_id: string };
    return {
      recipientId: data.recipient_id,
      messageId: data.message_id,
    };
  }

  /**
   * Надсилання або скасування реакції на повідомлення в Instagram Direct
   */
  async sendReaction(
    pageAccessToken: string,
    recipientId: string,
    messageId: string,
    reaction?: string
  ): Promise<boolean> {
    if (!pageAccessToken || pageAccessToken.startsWith('mock-')) {
      console.log(`[MetaService (Mock)] ${reaction ? `Reacted "${reaction}"` : 'Unreacted'} to message ${messageId} for ${recipientId}`);
      return true;
    }

    if (messageId.startsWith('msg_')) {
      console.log(`[MetaService] Skipping Meta API reaction for internal CRM message ID ${messageId}`);
      return true;
    }

    const body: Record<string, unknown> = {
      recipient: { id: recipientId },
      sender_action: reaction ? 'react' : 'unreact',
      payload: {
        message_id: messageId,
        ...(reaction ? { reaction } : {}),
      },
    };

    // Спершу пробуємо graph.facebook.com (офіційний хост Messenger/IG Send API)
    const hosts = ['https://graph.facebook.com', 'https://graph.instagram.com'];
    for (const host of hosts) {
      const url = `${host}/${this.apiVersion}/me/messages`;
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${pageAccessToken}`,
          },
          body: JSON.stringify(body),
        });

        if (response.ok) {
          console.log(`[MetaService] Successfully sent reaction to ${host}: ${reaction || 'unreact'} for ${messageId}`);
          return true;
        }

        const errorBody = await response.text();
        console.warn(`[MetaService] Reaction attempt on ${host} returned ${response.status}: ${errorBody}`);
      } catch (err: any) {
        console.warn(`[MetaService] Reaction fetch error on ${host}: ${err?.message}`);
      }
    }

    return false;
  }

  /**
   * Розшифрування та криптографічна верифікація Meta signed_request
   * (використовується в Data Deletion Callback та Deauthorize Callback)
   */
  parseSignedRequest(signedRequest: string, customSecret?: string): Record<string, any> | null {
    const secret = customSecret || this.appSecret;
    if (!signedRequest || typeof signedRequest !== 'string') return null;

    const parts = signedRequest.split('.');
    if (parts.length !== 2) return null;

    const [encodedSig, payload] = parts;

    try {
      if (secret) {
        const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest();
        const sig = Buffer.from(encodedSig, 'base64url');
        if (sig.length !== expectedSig.length || !crypto.timingSafeEqual(sig, expectedSig)) {
          console.warn('[MetaService] signed_request signature verification failed');
          return null;
        }
      }

      const decodedJson = Buffer.from(payload, 'base64url').toString('utf8');
      return JSON.parse(decodedJson);
    } catch (err) {
      console.error('[MetaService] Failed to parse signed_request:', err);
      return null;
    }
  }
}

