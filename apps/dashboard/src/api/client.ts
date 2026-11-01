import {
  Conversation,
  Message,
  Order,
  SellerSettings,
  OrderStatusFilter,
  CityOption,
  WarehouseOption,
  AutopilotCard,
  AutopilotCardState,
  AutopilotErrorCode,
  AutopilotErrorDetails,
  LinkedFile,
  LinkedFileField,
} from '../types';
import { isAutopilotDemoEnabled } from './autopilot-demo';

export { isAutopilotDemoEnabled };

const DEFAULT_PROD_API =
  typeof window !== 'undefined' &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1'
    ? (window.location.hostname.includes('staging') ? 'https://staging-api.indirect.biz' : 'https://api.indirect.biz')
    : '';
const RAW_API_URL = (import.meta as any).env?.VITE_API_URL || DEFAULT_PROD_API;
const API_BASE = RAW_API_URL ? `${RAW_API_URL.replace(/\/$/, '')}/api` : '/api';

const AUTH_TOKEN_KEY = 'indirect_auth_token';
const AUTH_SELLER_KEY = 'indirect_auth_seller';
const DEFAULT_IG_APP_ID = '28993465816942067';

export interface AuthSeller {
  id: string;
  igUserId: string;
  igUsername: string;
  name?: string;
  avatar?: string | null;
}

export function isDemoMode(): boolean {
  return typeof window !== 'undefined' && window.location.search.includes('demo=true');
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

export function getStoredSeller(): AuthSeller | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(AUTH_SELLER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthSeller;
  } catch {
    return null;
  }
}

export function setAuthSession(token: string, seller: AuthSeller): void {
  localStorage.setItem(AUTH_TOKEN_KEY, token);
  localStorage.setItem(AUTH_SELLER_KEY, JSON.stringify(seller));
}

export function clearAuthSession(): void {
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_SELLER_KEY);
}

function getAuthHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const token = getAuthToken();
  return {
    ...extra,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export const OAUTH_REDIRECT_URI = 'https://app.indirect.biz/';

export async function getInstagramOAuthUrl(): Promise<string> {
  const scopes = [
    'instagram_business_basic',
    'instagram_business_manage_messages',
    'instagram_business_manage_comments',
  ].join(',');

  return (
    `https://api.instagram.com/oauth/authorize` +
    `?enable_fb_login=0` +
    `&force_authentication=1` +
    `&client_id=${DEFAULT_IG_APP_ID}` +
    `&redirect_uri=${encodeURIComponent(OAUTH_REDIRECT_URI)}` +
    `&response_type=code` +
    `&scope=${encodeURIComponent(scopes)}#weblink`
  );
}

export async function exchangeInstagramCode(
  code: string
): Promise<{ token: string; seller: AuthSeller }> {
  const cleanCode = code.split('#')[0].trim();
  const res = await fetch(`${API_BASE}/auth/instagram/callback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: cleanCode, redirectUri: OAUTH_REDIRECT_URI }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || 'Не вдалося авторизуватися через Instagram');
  }

  setAuthSession(data.token, data.seller);
  return data;
}

export async function loginWithAccessToken(
  accessToken: string
): Promise<{ token: string; seller: AuthSeller }> {
  const res = await fetch(`${API_BASE}/auth/instagram/callback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accessToken }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || 'Невірний маркер доступу Instagram');
  }

  setAuthSession(data.token, data.seller);
  return data;
}

export async function devLogin(): Promise<{ token: string; seller: AuthSeller }> {
  const res = await fetch(`${API_BASE}/auth/dev-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || 'Не вдалося виконати локальний вхід');
  }

  setAuthSession(data.token, data.seller);
  return data;
}

export const INITIAL_MOCK_CHATS: Conversation[] = [
  {
    id: 'chat_1',
    username: 'olena_koval',
    fullName: 'Олена Коваль',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=faces',
    unread: 1,
    lastTime: '14:24',
    lastMessageText: 'Чудово! Хочу оформити замовлення.',
    isWithin24hWindow: true,
  },
  {
    id: 'chat_2',
    username: 'yaroslav_m',
    fullName: 'Ярослав Мельник',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop&crop=faces',
    unread: 0,
    lastTime: '13:10',
    lastMessageText: 'Дякую, щойно отримав повідомлення з ТТН!',
    isWithin24hWindow: true,
  },
  {
    id: 'chat_3',
    username: 'marta_v',
    fullName: 'Марта Василенко',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&h=100&fit=crop&crop=faces',
    unread: 0,
    lastTime: 'Вчора',
    lastMessageText: 'А чи буде поставка чорних штанів наступного тижня?',
    isWithin24hWindow: false,
  },
];

export const INITIAL_MOCK_MESSAGES: Record<string, Message[]> = {
  chat_1: [
    { id: 'm1_1', sender: 'customer', text: 'Добрий день! Підкажіть, лляна сорочка в бежевому кольорі розміру L ще є в наявності?', time: '14:20', type: 'text' },
    { id: 'm1_2', sender: 'seller', text: 'Вітаю! Так, якраз залишилася одна остання одиниця на складі.', time: '14:22', type: 'text' },
    { id: 'm1_3', sender: 'customer', text: 'Чудово! Хочу оформити замовлення.', time: '14:24', type: 'text' },
  ],
  chat_2: [
    {
      id: 'm2_0',
      sender: 'seller',
      text: '💳 Рахунок на оплату: Штани льон Casual (Хакі, 32) (1800 грн)\n👉 Оформити доставку та сплатити: https://pay.indirect.biz/m8v3b2',
      time: '13:05',
      type: 'text',
      orderId: 'm8v3b2',
      orderStatus: 'PAID',
    },
    {
      id: 'msg_paid_sell_m8v3b2',
      sender: 'seller',
      text: '🎉 Оплату отримано! Ми створили для вас ТТН Нової Пошти: 2045 1569 3715 23.\n🧾 Електронний чек: https://check.checkbox.ua/8e1a2ae3-ac8c-4e2b-a22b-b19fb1840bb5',
      time: '13:08',
      type: 'text',
      orderId: 'm8v3b2',
    },
    { id: 'm2_1', sender: 'customer', text: 'Дякую, щойно отримав повідомлення з ТТН!', time: '13:10', type: 'text' },
  ],
  chat_3: [
    { id: 'm3_1', sender: 'customer', text: 'А чи буде поставка чорних штанів наступного тижня?', time: 'Вчора', type: 'text' },
  ],
};

export const INITIAL_MOCK_ORDERS: Order[] = [
  {
    id: 'k9x2w1',
    customerName: 'Олена Коваль',
    customerPhone: '+380 97 123 45 67',
    item: 'Лляна сорочка Oversize (Беж, L)',
    amount: 1450,
    status: 'PAID',
    city: 'Київ',
    warehouse: 'Відділення №42 (вул. Саксаганського, 119)',
    ttn: '2045 1569 3714 98',
    fiscalReceiptUrl: 'https://check.checkbox.ua/fba652ff-83ef-4ad3-a868-7b17396b8b23',
    fiscalReceiptStatus: 'REGISTERED',
    date: 'Сьогодні, 14:26',
  },
  {
    id: 'm8v3b2',
    customerName: 'Ярослав Мельник',
    customerPhone: '+380 50 882 11 02',
    item: 'Штани льон Casual (Хакі, 32)',
    amount: 1800,
    status: 'PAID',
    city: 'Львів',
    warehouse: 'Відділення №8',
    ttn: '2045 1569 3715 23',
    fiscalReceiptUrl: 'https://check.checkbox.ua/8e1a2ae3-ac8c-4e2b-a22b-b19fb1840bb5',
    fiscalReceiptStatus: 'REGISTERED',
    date: 'Сьогодні, 13:08',
  },
];

// Демо-паузи Автопілота — лише коли Автопілот відкрито в демо-режимі
const DEMO_PAUSE_REASONS: Record<string, Conversation['pauseReason']> = {
  chat_1: 'seller',
  chat_3: 'needs_person',
};

export async function fetchConversations(): Promise<Conversation[]> {
  if (isDemoMode()) {
    if (!isAutopilotDemoEnabled()) return INITIAL_MOCK_CHATS;
    return INITIAL_MOCK_CHATS.map((c) => ({ ...c, pauseReason: DEMO_PAUSE_REASONS[c.id] ?? null }));
  }

  try {
    const res = await fetch(`${API_BASE}/conversations`, {
      headers: getAuthHeaders(),
    });
    if (res.status === 401) {
      clearAuthSession();
      return [];
    }
    if (res.ok) {
      const json = await res.json();
      return Array.isArray(json.data) ? json.data : [];
    }
  } catch {
    // network error
  }
  return [];
}

// Демо-відповідь бота Автопілота — лише коли Автопілот відкрито в демо-режимі
const DEMO_AI_MESSAGES: Record<string, Message[]> = {
  chat_3: [
    {
      id: 'm3_ai',
      sender: 'ai',
      text: 'Вітаю! Чорні штани очікуємо в середу. Менеджер напише вам, щойно вони з’являться.',
      time: 'Вчора',
      type: 'text',
    },
  ],
};

export async function fetchMessages(chatId: string): Promise<Message[]> {
  if (isDemoMode()) {
    const thread = INITIAL_MOCK_MESSAGES[chatId] || [];
    return isAutopilotDemoEnabled() ? [...thread, ...(DEMO_AI_MESSAGES[chatId] || [])] : thread;
  }

  try {
    const res = await fetch(`${API_BASE}/conversations/${chatId}/messages`, {
      headers: getAuthHeaders(),
    });
    if (res.ok) {
      const json = await res.json();
      return Array.isArray(json.data) ? json.data : [];
    }
  } catch {
    // network error
  }
  return [];
}

export async function fetchMessageThread(
  chatId: string,
): Promise<{ messages: Message[]; pauseReason?: Conversation['pauseReason'] }> {
  if (isDemoMode()) return { messages: await fetchMessages(chatId) };

  try {
    const res = await fetch(`${API_BASE}/conversations/${chatId}/messages`, {
      headers: getAuthHeaders(),
    });
    if (res.ok) {
      const json = await res.json();
      return {
        messages: Array.isArray(json.data) ? json.data : [],
        ...('pauseReason' in json ? { pauseReason: json.pauseReason } : {}),
      };
    }
  } catch {
    // network error
  }
  return { messages: [] };
}

export async function sendMessage(chatId: string, text: string): Promise<Message> {
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  if (!isDemoMode()) {
    try {
      const res = await fetch(`${API_BASE}/conversations/${chatId}/messages`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ text }),
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // fallback
    }
  }

  return {
    id: `msg_local_${Date.now()}`,
    sender: 'seller',
    text,
    time: timeStr,
    type: 'text',
  };
}

export async function createInvoice(
  chatId: string,
  amount: number,
  description: string,
  autoCreateTtn: boolean = true
): Promise<{ message: Message; order: Order }> {
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const slug = 'k9' + Math.random().toString(36).substring(2, 6);

  if (!isDemoMode()) {
    try {
      const res = await fetch(`${API_BASE}/conversations/${chatId}/invoice`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ amount, description, autoCreateTtn }),
      });
      if (res.ok) {
        const json = await res.json();
        const newOrder: Order = {
          id: json.orderId,
          customerName: 'Покупець',
          customerPhone: 'Очікує заповнення',
          item: json.item,
          amount: json.amount,
          status: 'DRAFT',
          city: 'Не вказано',
          warehouse: 'Не вказано',
          ttn: null,
          autoCreateTtn: autoCreateTtn ?? true,
          date: 'Щойно',
        };
        return { message: json, order: newOrder };
      }
    } catch {
      // fallback
    }
  }

  const isStaging = typeof window !== 'undefined' && window.location.hostname.includes('staging');
  const payBaseDomain = isStaging ? 'https://staging.pay.indirect.biz' : 'https://pay.indirect.biz';
  const invoiceUrl = `${payBaseDomain}/${slug}`;
  const invoiceText = `💳 Рахунок на оплату: ${description} (${amount} грн)\n👉 Оформити доставку та сплатити: ${invoiceUrl}`;

  const fallbackMsg: Message = {
    id: `msg_inv_${Date.now()}`,
    sender: 'seller',
    type: 'invoice',
    amount,
    item: description,
    orderId: slug,
    orderStatus: 'DRAFT',
    time: timeStr,
    text: invoiceText,
  };

  const fallbackOrder: Order = {
    id: slug,
    customerName: 'Олена Коваль',
    customerPhone: '+380 97 123 45 67',
    item: description,
    amount,
    status: 'DRAFT',
    city: 'Київ',
    warehouse: 'Відділення №42',
    ttn: null,
    autoCreateTtn: autoCreateTtn ?? true,
    date: 'Щойно',
  };

  return { message: fallbackMsg, order: fallbackOrder };
}

export async function fetchOrders(filter: OrderStatusFilter = 'ALL'): Promise<{
  data: Order[];
  totalCount: number;
  paidCount: number;
  draftCount: number;
  totalPaidAmount: number;
}> {
  if (!isDemoMode()) {
    try {
      const res = await fetch(`${API_BASE}/orders?status=${filter}`, {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // network error
    }
    return {
      data: [],
      totalCount: 0,
      paidCount: 0,
      draftCount: 0,
      totalPaidAmount: 0,
    };
  }

  const filtered =
    filter === 'ALL' ? INITIAL_MOCK_ORDERS : INITIAL_MOCK_ORDERS.filter((o) => o.status === filter);
  const totalPaid = INITIAL_MOCK_ORDERS.filter((o) => o.status === 'PAID').reduce(
    (sum, o) => sum + o.amount,
    0
  );

  return {
    data: filtered,
    totalCount: INITIAL_MOCK_ORDERS.length,
    paidCount: INITIAL_MOCK_ORDERS.filter((o) => o.status === 'PAID').length,
    draftCount: INITIAL_MOCK_ORDERS.filter((o) => o.status === 'DRAFT').length,
    totalPaidAmount: totalPaid,
  };
}

export async function simulateOrderPaid(
  orderId: string,
  autoCreateTtn: boolean = true,
  orderData?: { amount?: number; description?: string }
): Promise<{ id: string; status: 'PAID'; ttn: string | null; fiscalReceiptUrl: string | null }> {
  try {
    const res = await fetch(`${API_BASE}/orders/${orderId}/simulate-paid`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({
        amount: orderData?.amount,
        description: orderData?.description,
        autoCreateTtn,
      }),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('[simulateOrderPaid] backend call error, falling back:', err);
  }

  const generatedTtn = autoCreateTtn
    ? `2045 ${Math.floor(1000 + Math.random() * 9000)} ${Math.floor(1000 + Math.random() * 9000)} ${Math.floor(10 + Math.random() * 90)}`
    : null;
  const fiscalReceiptUrl = 'https://check.checkbox.ua/cc7877f2-1547-49e0-a899-845001acd8a4';

  return {
    id: orderId,
    status: 'PAID',
    ttn: generatedTtn,
    fiscalReceiptUrl,
  };
}

export function getPrintMarkingUrl(ttn: string): string {
  const cleanTtn = ttn.replace(/\s+/g, '');
  if (cleanTtn.includes('371498') || cleanTtn.includes('k9x2w1')) {
    return '/demo/marking_k9x2w1.pdf';
  }
  if (cleanTtn.includes('371523') || cleanTtn.includes('m8v3b2')) {
    return '/demo/marking_m8v3b2.pdf';
  }
  if (isDemoMode()) {
    return '/demo/marking_k9x2w1.pdf';
  }
  return `${API_BASE}/delivery/novaposhta/print/${cleanTtn}`;
}

const DEMO_MONO_TOKEN =
  (import.meta as any).env?.VITE_MONO_TOKEN ||
  (import.meta as any).env?.MONO_TOKEN ||
  'ujpcpfjfwmpkSUcBuomwPjZTeCx8eKIKaq-6Bwxg497w';
const DEMO_NP_KEY =
  (import.meta as any).env?.VITE_NOVA_POSHTA_API_KEY ||
  (import.meta as any).env?.NOVA_POSHTA_API_KEY ||
  '2d08b79ea02ece89588a10ccd9a46b60';
const DEMO_CHECKBOX_KEY = 'testc55e66bdeb7484ad57e4d3c9';
const DEMO_CHECKBOX_LOGIN = 'test_nyod4xxvc';

export const DEFAULT_DEMO_SETTINGS: SellerSettings = {
  igUsername: 'indirect.demo.shop',
  igConnected: true,
  monoConnected: Boolean(DEMO_MONO_TOKEN),
  monoTokenMasked: DEMO_MONO_TOKEN ? DEMO_MONO_TOKEN.substring(0, 8) + '••••••••••••••••' : '',
  monoToken: DEMO_MONO_TOKEN,
  npConnected: Boolean(DEMO_NP_KEY),
  npApiKeyMasked: DEMO_NP_KEY ? DEMO_NP_KEY.substring(0, 8) + '••••••••••••••••' : '',
  npApiKey: DEMO_NP_KEY,
  senderCity: DEMO_NP_KEY ? "Кам'янець-Подільський" : '',
  senderCityRef: DEMO_NP_KEY ? 'db5c8914-391c-11dd-90d9-001a92567626' : '',
  senderWarehouse: DEMO_NP_KEY
    ? 'Відділення №1: вул. Драй-Хмари, 50'
    : '',
  senderWarehouseRef: DEMO_NP_KEY ? '1ec09d42-e1c2-11e3-8c4a-0050568002cf' : '',
  allowFullPrepayment: true,
  allowCod: false,
  codAdvanceAmount: 0,
  checkboxEnabled: true,
  checkboxConnected: true,
  checkboxLicenseKeyMasked: DEMO_CHECKBOX_KEY.substring(0, 8) + '••••••••••••••••',
  checkboxLicenseKey: DEMO_CHECKBOX_KEY,
  checkboxCashierLogin: DEMO_CHECKBOX_LOGIN,
  checkboxCashierPin: '',
  checkboxCashierName: 'Касир test_nyod4xxvc (Тестова каса Checkbox)',
  hasCheckboxPin: true,
};

export async function fetchSettings(): Promise<SellerSettings> {
  const token = getAuthToken();
  if (token && !isDemoMode()) {
    try {
      const res = await fetch(`${API_BASE}/seller/settings`, {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const json = await res.json();
        return json.data;
      }
    } catch {
      // fallback
    }
  }

  if (isDemoMode() || !token) {
    try {
      const saved =
        localStorage.getItem('indirect_demo_settings_v1') ||
        sessionStorage.getItem('indirect_demo_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        // Завжди перераховуємо статус підключення на основі заповнених полів
        const hasNpKey = Boolean(
          (parsed.npApiKey && parsed.npApiKey.trim()) ||
          (parsed.npApiKeyMasked && parsed.npApiKeyMasked.trim())
        );
        const hasNpCity = Boolean(parsed.senderCity && parsed.senderCity.trim());
        const hasNpWarehouse = Boolean(parsed.senderWarehouse && parsed.senderWarehouse.trim());
        parsed.npConnected = Boolean(hasNpKey && hasNpCity && hasNpWarehouse);

        const hasMonoToken = Boolean(
          (parsed.monoToken && parsed.monoToken.trim()) ||
          (parsed.monoTokenMasked && parsed.monoTokenMasked.trim())
        );
        parsed.monoConnected = Boolean(hasMonoToken);

        const hasCheckboxKey = Boolean(
          (parsed.checkboxLicenseKey && parsed.checkboxLicenseKey.trim()) ||
          (parsed.checkboxLicenseKeyMasked && parsed.checkboxLicenseKeyMasked.trim())
        );
        if (parsed.checkboxEnabled === undefined) parsed.checkboxEnabled = true;
        parsed.checkboxConnected = Boolean(parsed.checkboxEnabled && hasCheckboxKey);

        return parsed;
      }
    } catch {}
    return { ...DEFAULT_DEMO_SETTINGS };
  }

  const storedSeller = getStoredSeller();
  return {
    igUsername: storedSeller?.igUsername || 'indirect.demo.shop',
    igConnected: true,
    monoConnected: false,
    monoTokenMasked: '',
    npConnected: false,
    npApiKeyMasked: '',
    senderCity: '',
    senderCityRef: '',
    senderWarehouse: '',
    senderWarehouseRef: '',
    allowFullPrepayment: true,
    allowCod: false,
    codAdvanceAmount: 0,
  };
}

export async function searchCities(query: string): Promise<CityOption[]> {
  const cleanQuery = query.trim();
  if (cleanQuery.length < 2) return [];

  try {
    const res = await fetch(`${API_BASE}/delivery/novaposhta/cities?query=${encodeURIComponent(cleanQuery)}`);
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json.data)) {
        return json.data;
      }
    }
  } catch (err) {
    console.warn('[dashboard] searchCities failed:', err);
  }

  return [];
}

export async function fetchWarehouses(
  cityRef: string,
  search?: string
): Promise<WarehouseOption[]> {
  if (!cityRef) return [];

  const cleanSearch = search ? search.trim() : '';

  try {
    const params = new URLSearchParams({ cityRef, type: 'branch' });
    if (cleanSearch) {
      params.set('search', cleanSearch);
    }

    const res = await fetch(`${API_BASE}/delivery/novaposhta/warehouses?${params.toString()}`);
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json.data)) {
        return json.data;
      }
    }
  } catch (err) {
    console.warn('[dashboard] fetchWarehouses failed:', err);
  }

  return [];
}

export async function resolveNpSenderProfile(
  apiKey: string
): Promise<{
  success: boolean;
  data?: {
    senderRef: string;
    contactSenderRef: string;
    senderCityRef: string;
    senderCityName: string;
    senderWarehouseRef: string;
    senderWarehouseName: string;
  };
  message?: string;
}> {
  try {
    const res = await fetch(`${API_BASE}/seller/np/resolve-sender`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ apiKey }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { success: false, message: json?.message || 'Недійсний API-ключ або помилка доступу до Нової Пошти' };
    }
    return json;
  } catch (err: any) {
    if (isDemoMode()) {
      return {
        success: true,
        data: {
          senderRef: 'demo_sender_ref',
          contactSenderRef: 'demo_contact_ref',
          senderCityRef: 'db5c8914-391c-11dd-90d9-001a92567626',
          senderCityName: "Кам'янець-Подільський",
          senderWarehouseRef: '6bbda3ea-e1c2-11e3-8c4a-0050568002cf',
          senderWarehouseName: 'Відділення №1: вул. Князів Коріатовичів (ран. Чкалова), 25/1',
        },
      };
    }
    return { success: false, message: err?.message || 'Помилка запиту' };
  }
}

export async function validateMonoToken(
  token: string
): Promise<{
  success: boolean;
  data?: {
    merchantId: string;
    merchantName: string;
    edrpou?: string;
  };
  message?: string;
}> {
  try {
    const res = await fetch(`${API_BASE}/seller/mono/validate-token`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ token }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { success: false, message: json?.message || 'Недійсний токен еквайрингу Monobank (банк відхилив доступ)' };
    }
    return json;
  } catch (err: any) {
    if (isDemoMode()) {
      return {
        success: true,
        data: {
          merchantId: 'demo_merchant_1',
          merchantName: 'ФОП Демо Магазин',
          edrpou: '12345678',
        },
      };
    }
    return { success: false, message: err?.message || 'Помилка перевірки токена' };
  }
}

export async function validateCheckboxCredentials(
  licenseKey: string,
  cashierLogin?: string,
  cashierPin?: string
): Promise<{ success: boolean; data?: { cashierName: string; cashierId?: string }; message?: string }> {
  if (isDemoMode()) {
    return {
      success: true,
      data: {
        cashierName: cashierLogin || 'Касир test_nyod4xxvc (Тестова каса Checkbox)',
        cashierId: 'demo_cashier_1',
      },
    };
  }

  try {
    const res = await fetch(`${API_BASE}/seller/checkbox/validate-credentials`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        licenseKey,
        cashierLogin,
        cashierPin: cashierPin || '',
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { success: false, message: json?.message || 'Недійсні дані каси Checkbox' };
    }
    return json;
  } catch (err: any) {
    return { success: false, message: err?.message || 'Помилка зв’язку з сервером Checkbox' };
  }
}

export async function updateSettings(
  settings: Partial<SellerSettings>
): Promise<{ success: boolean; message: string }> {
  const token = getAuthToken();
  if (token && !isDemoMode()) {
    const res = await fetch(`${API_BASE}/seller/settings`, {
      method: 'PUT',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(settings),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json.message || 'Не вдалося зберегти налаштування');
    }
    return json;
  }

  // Demo mode / offline fallback — persist in localStorage so refresh never wipes state
  try {
    const current = await fetchSettings();
    const effectiveMonoToken =
      settings.monoToken !== undefined ? settings.monoToken : (current.monoToken || current.monoTokenMasked || '');
    const monoConnected = Boolean(effectiveMonoToken && effectiveMonoToken.trim());

    const effectiveNpKey =
      settings.npApiKey !== undefined ? settings.npApiKey : (current.npApiKey || current.npApiKeyMasked || '');
    const effectiveCity =
      settings.senderCity !== undefined ? settings.senderCity : (current.senderCity || '');
    const effectiveWarehouse =
      settings.senderWarehouse !== undefined ? settings.senderWarehouse : (current.senderWarehouse || '');
    const npConnected = Boolean(effectiveNpKey.trim() && effectiveCity.trim() && effectiveWarehouse.trim());

    const effectiveCheckboxKey =
      settings.checkboxLicenseKey !== undefined
        ? settings.checkboxLicenseKey
        : (current.checkboxLicenseKey || current.checkboxLicenseKeyMasked || '');
    const checkboxEnabled =
      settings.checkboxEnabled !== undefined ? settings.checkboxEnabled : (current.checkboxEnabled ?? true);
    const checkboxConnected = Boolean(checkboxEnabled && effectiveCheckboxKey.trim());

    const updated: SellerSettings = {
      ...current,
      ...settings,
      monoConnected,
      monoTokenMasked: settings.monoToken !== undefined
        ? (settings.monoToken ? settings.monoToken.substring(0, 8) + '••••••••••••••••' : '')
        : current.monoTokenMasked,
      npConnected,
      npApiKeyMasked: settings.npApiKey !== undefined
        ? (settings.npApiKey ? settings.npApiKey.substring(0, 8) + '••••••••••••••••' : '')
        : current.npApiKeyMasked,
      checkboxEnabled,
      checkboxConnected,
      checkboxLicenseKeyMasked: settings.checkboxLicenseKey !== undefined
        ? (settings.checkboxLicenseKey ? settings.checkboxLicenseKey.substring(0, 8) + '••••••••••••••••' : '')
        : current.checkboxLicenseKeyMasked,
    };
    localStorage.setItem('indirect_demo_settings_v1', JSON.stringify(updated));
    sessionStorage.setItem('indirect_demo_settings', JSON.stringify(updated));
  } catch {}
  return { success: true, message: 'Налаштування успішно збережено!' };
}

export async function deleteSellerAccount(): Promise<{ success: boolean; message: string }> {
  if (!isDemoMode()) {
    try {
      const res = await fetch(`${API_BASE}/seller/account`, {
        method: 'DELETE',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      });
      if (res.ok) {
        clearAuthSession();
        return await res.json();
      }
      const err = await res.json().catch(() => ({}));
      return { success: false, message: err.message || 'Не вдалося видалити акаунт' };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Помилка мережі при видаленні акаунта' };
    }
  }

  // Demo mode
  clearAuthSession();
  return { success: true, message: 'Демо-сесію та дані успішно очищено' };
}

// ─── Autopilot card ─────────────────────────────────────────────────────────

const DEMO_AUTOPILOT_KEY = 'indirect_demo_autopilot_v1';

const FILE_PATH_SEGMENT: Record<LinkedFileField, string> = {
  termsDoc: 'terms-doc',
  stockSheet: 'stock-sheet',
};

const NOT_LINKED: LinkedFile = { status: 'not_linked', url: null, checkedAt: null };

export class AutopilotApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: AutopilotErrorCode,
    public details?: AutopilotErrorDetails
  ) {
    super(message);
    this.name = 'AutopilotApiError';
  }
}

async function autopilotRequest(path: string, init: RequestInit = {}): Promise<any> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/seller/autopilot${path}`, {
      ...init,
      headers: getAuthHeaders(init.body ? { 'Content-Type': 'application/json' } : {}),
    });
  } catch {
    throw new AutopilotApiError('Немає зв’язку з сервером. Спробуйте ще раз', 0);
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new AutopilotApiError(json.message || 'Не вдалося зберегти Автопілот', res.status, json.code, json.details);
  }
  return json.data;
}

function readDemoAutopilot(): AutopilotCard {
  const fallback: AutopilotCard = {
    available: true,
    enabled: false,
    instagramConnected: true,
    termsDoc: NOT_LINKED,
    stockSheet: NOT_LINKED,
  };
  try {
    const saved = localStorage.getItem(DEMO_AUTOPILOT_KEY);
    return saved ? { ...fallback, ...JSON.parse(saved) } : fallback;
  } catch {
    return fallback;
  }
}

function writeDemoAutopilot(card: AutopilotCard): AutopilotCard {
  localStorage.setItem(DEMO_AUTOPILOT_KEY, JSON.stringify(card));
  return card;
}

function demoAutopilotCard(): AutopilotCard {
  if (!isAutopilotDemoEnabled()) {
    throw new AutopilotApiError('Автопілот недоступний для цього магазину', 403, 'autopilot.not_available');
  }
  return readDemoAutopilot();
}

export async function getAutopilotCard(): Promise<AutopilotCardState> {
  if (isDemoMode()) {
    return isAutopilotDemoEnabled() ? readDemoAutopilot() : { available: false };
  }
  return autopilotRequest('');
}

export async function setAutopilotEnabled(enabled: boolean): Promise<AutopilotCard> {
  if (isDemoMode()) {
    return writeDemoAutopilot({ ...demoAutopilotCard(), enabled });
  }
  return autopilotRequest('/enabled', { method: 'PUT', body: JSON.stringify({ enabled }) });
}

export async function saveLinkedFile(field: LinkedFileField, url: string): Promise<AutopilotCard> {
  const cleanUrl = url.trim();
  if (isDemoMode()) {
    const file: LinkedFile = { status: 'readable', url: cleanUrl, checkedAt: new Date().toISOString() };
    return writeDemoAutopilot({ ...demoAutopilotCard(), [field]: file });
  }
  return autopilotRequest(`/files/${FILE_PATH_SEGMENT[field]}`, {
    method: 'PUT',
    body: JSON.stringify({ url: cleanUrl }),
  });
}

export async function removeLinkedFile(field: LinkedFileField): Promise<AutopilotCard> {
  if (isDemoMode()) {
    return writeDemoAutopilot({ ...demoAutopilotCard(), [field]: NOT_LINKED });
  }
  return autopilotRequest(`/files/${FILE_PATH_SEGMENT[field]}`, { method: 'DELETE' });
}

export function connectDashboardWebSocket(
  onEvent: (event: any) => void,
  onStatusChange?: (isConnected: boolean) => void
): () => void {
  const token = getAuthToken();
  if (!token || typeof window === 'undefined') {
    onStatusChange?.(false);
    return () => {};
  }

  const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host =
    window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1'
      ? 'api.indirect.biz'
      : window.location.host;

  const wsUrl = `${wsProto}//${host}/api/ws?token=${encodeURIComponent(token)}`;
  let socket: WebSocket | null = null;
  let isClosedExplicitly = false;
  let reconnectTimer: any = null;
  let pingInterval: any = null;

  function connect() {
    if (isClosedExplicitly) return;
    try {
      socket = new WebSocket(wsUrl);

      socket.onopen = () => {
        onStatusChange?.(true);
        // Надсилаємо heartbeat ping кожні 25с для підтримки активного з'єднання
        if (pingInterval) clearInterval(pingInterval);
        pingInterval = setInterval(() => {
          if (socket?.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ type: 'PING' }));
          }
        }, 25000);
      };

      socket.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          if (parsed.type === 'PONG') return;
          onEvent(parsed);
        } catch {
          // ignore
        }
      };

      socket.onclose = () => {
        onStatusChange?.(false);
        if (pingInterval) {
          clearInterval(pingInterval);
          pingInterval = null;
        }
        if (!isClosedExplicitly) {
          reconnectTimer = setTimeout(connect, 3000);
        }
      };

      socket.onerror = () => {
        onStatusChange?.(false);
        socket?.close();
      };
    } catch {
      onStatusChange?.(false);
      reconnectTimer = setTimeout(connect, 4000);
    }
  }

  connect();

  return () => {
    isClosedExplicitly = true;
    onStatusChange?.(false);
    if (pingInterval) clearInterval(pingInterval);
    clearTimeout(reconnectTimer);
    socket?.close();
  };
}

export async function sendReaction(
  chatId: string,
  messageId: string,
  reaction?: string
): Promise<boolean> {
  if (!isDemoMode()) {
    try {
      const res = await fetch(`${API_BASE}/conversations/${chatId}/reactions`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ messageId, reaction }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }
  return true;
}

export async function markConversationAsRead(chatId: string): Promise<boolean> {
  if (!isDemoMode()) {
    try {
      const res = await fetch(`${API_BASE}/conversations/${chatId}/read`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }
  return true;
}

