import { Conversation, Message, Order, SellerSettings, OrderStatusFilter } from '../types';

const DEFAULT_PROD_API =
  typeof window !== 'undefined' &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1'
    ? 'https://api.indirect.biz'
    : '';
const RAW_API_URL = (import.meta as any).env?.VITE_API_URL || DEFAULT_PROD_API;
const API_BASE = RAW_API_URL ? `${RAW_API_URL.replace(/\/$/, '')}/api` : '/api';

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
    isAutopilotEnabled: false,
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
    isAutopilotEnabled: false,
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
    isAutopilotEnabled: false,
  },
];

export const INITIAL_MOCK_MESSAGES: Record<string, Message[]> = {
  chat_1: [
    { id: 'm1_1', sender: 'customer', text: 'Добрий день! Підкажіть, лляна сорочка в бежевому кольорі розміру L ще є в наявності?', time: '14:20', type: 'text' },
    { id: 'm1_2', sender: 'seller', text: 'Вітаю! Так, якраз залишилася одна остання одиниця на складі.', time: '14:22', type: 'text' },
    { id: 'm1_3', sender: 'customer', text: 'Чудово! Хочу оформити замовлення.', time: '14:24', type: 'text' },
  ],
  chat_2: [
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
    ttn: '2045 0912 3456 78',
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
    ttn: '2045 0819 9921 44',
    date: 'Сьогодні, 13:08',
  },
  {
    id: 'q1w2e3',
    customerName: 'Ірина Данилко',
    customerPhone: '+380 67 334 55 99',
    item: 'Сукня міді льон (Молочна, S)',
    amount: 2200,
    status: 'PAID',
    city: 'Дніпро',
    warehouse: 'Поштомат №4401',
    ttn: '2045 0711 2341 55',
    date: 'Сьогодні, 11:45',
  },
  {
    id: 'r4t5y6',
    customerName: 'Марта Василенко',
    customerPhone: '+380 93 451 90 22',
    item: 'Лляний топ (Білий, M)',
    amount: 750,
    status: 'DRAFT',
    city: 'Одеса',
    warehouse: 'Відділення №15',
    ttn: null,
    date: 'Вчора, 18:20',
  },
  {
    id: 'z9x8c7',
    customerName: 'Сергій Воробей',
    customerPhone: '+380 68 111 22 33',
    item: 'Шорти літні (Пісочні, L)',
    amount: 600,
    status: 'DRAFT',
    city: 'Харків',
    warehouse: 'Поштомат №3105',
    ttn: null,
    date: 'Вчора, 16:10',
  },
];

export async function fetchConversations(): Promise<Conversation[]> {
  try {
    const res = await fetch(`${API_BASE}/conversations`);
    if (res.ok) {
      const json = await res.json();
      if (json.data && json.data.length > 0) {
        return json.data;
      }
    }
  } catch {
    // fallback
  }
  return INITIAL_MOCK_CHATS;
}

export async function fetchMessages(chatId: string): Promise<Message[]> {
  try {
    const res = await fetch(`${API_BASE}/conversations/${chatId}/messages`);
    if (res.ok) {
      const json = await res.json();
      if (json.data && json.data.length > 0) {
        return json.data;
      }
    }
  } catch {
    // fallback
  }
  return INITIAL_MOCK_MESSAGES[chatId] || [];
}

export async function sendMessage(chatId: string, text: string): Promise<Message> {
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  try {
    const res = await fetch(`${API_BASE}/conversations/${chatId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // fallback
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
  description: string
): Promise<{ message: Message; order: Order }> {
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const slug = 'k9' + Math.random().toString(36).substring(2, 6);

  try {
    const res = await fetch(`${API_BASE}/conversations/${chatId}/invoice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount, description }),
    });
    if (res.ok) {
      const json = await res.json();
      const newOrder: Order = {
        id: json.orderId,
        customerName: 'Покупець',
        customerPhone: '+380 97 123 45 67',
        item: json.item,
        amount: json.amount,
        status: 'DRAFT',
        city: 'Київ',
        warehouse: 'Відділення №42',
        ttn: null,
        date: 'Щойно',
      };
      return { message: json, order: newOrder };
    }
  } catch {
    // fallback
  }

  const fallbackMsg: Message = {
    id: `msg_inv_${Date.now()}`,
    sender: 'seller',
    type: 'invoice',
    amount,
    item: description,
    orderId: slug,
    orderStatus: 'DRAFT',
    time: timeStr,
    text: `Рахунок на оплату: ${description} (${amount} грн)`,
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
  try {
    const res = await fetch(`${API_BASE}/orders?status=${filter}`);
    if (res.ok) {
      const json = await res.json();
      return json;
    }
  } catch {
    // fallback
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
  orderId: string
): Promise<{ id: string; status: 'PAID'; ttn: string }> {
  try {
    const res = await fetch(`${API_BASE}/orders/${orderId}/simulate-paid`, {
      method: 'POST',
    });
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // fallback
  }

  const generatedTtn = `2045 ${Math.floor(1000 + Math.random() * 9000)} ${Math.floor(1000 + Math.random() * 9000)} ${Math.floor(10 + Math.random() * 90)}`;
  return {
    id: orderId,
    status: 'PAID',
    ttn: generatedTtn,
  };
}

export async function fetchSettings(): Promise<SellerSettings> {
  try {
    const res = await fetch(`${API_BASE}/seller/settings`);
    if (res.ok) {
      const json = await res.json();
      return json.data;
    }
  } catch {
    // fallback
  }

  return {
    igUsername: 'linen_mood.ua',
    igConnected: true,
    monoConnected: true,
    monoTokenMasked: 'uqcP••••••••••••••••',
    npConnected: true,
    npApiKeyMasked: '2d08••••••••••••••••',
    senderCity: 'Київ',
    senderWarehouse: 'Відділення №42 (вул. Саксаганського, 119)',
  };
}

export async function updateSettings(
  settings: Partial<SellerSettings>
): Promise<{ success: boolean; message: string }> {
  try {
    const res = await fetch(`${API_BASE}/seller/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // fallback
  }

  return { success: true, message: 'Налаштування успішно збережено!' };
}
