import React, { useState, useEffect } from 'react';
import { TabId, OrderStatusFilter, Conversation, Message, Order, SellerSettings } from './types';
import { Sidebar } from './components/Sidebar';
import { BottomNav } from './components/BottomNav';
import { Toast } from './components/Toast';
import { ChatsList } from './components/chats/ChatsList';
import { ActiveChat } from './components/chats/ActiveChat';
import { OrdersView } from './components/orders/OrdersView';
import { SettingsView } from './components/settings/SettingsView';
import {
  fetchConversations,
  fetchMessages,
  sendMessage,
  createInvoice,
  fetchOrders,
  simulateOrderPaid,
  fetchSettings,
  updateSettings,
} from './api/client';

export const App: React.FC = () => {
  const [currentTab, setCurrentTab] = useState<TabId>('chats');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>('chat_1');
  const [messagesMap, setMessagesMap] = useState<Record<string, Message[]>>({});
  const [isMobileChatOpen, setIsMobileChatOpen] = useState(false);

  // Стан замовлень
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderFilter, setOrderFilter] = useState<OrderStatusFilter>('ALL');
  const [orderStats, setOrderStats] = useState({
    totalCount: 5,
    paidCount: 3,
    draftCount: 2,
    totalPaidAmount: 5450,
  });

  // Стан налаштувань продавця
  const [settings, setSettings] = useState<SellerSettings>({
    igUsername: 'linen_mood.ua',
    igConnected: true,
    monoConnected: true,
    monoTokenMasked: 'uqcP••••••••••••••••',
    npConnected: true,
    npApiKeyMasked: '2d08••••••••••••••••',
    senderCity: 'Київ',
    senderWarehouse: 'Відділення №42 (вул. Саксаганського, 119)',
  });

  // Тост-сповіщення
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  };

  // Початкове завантаження діалогів, замовлень та налаштувань
  useEffect(() => {
    fetchConversations().then((data) => {
      setConversations(data);
      if (data.length > 0 && !activeChatId) {
        setActiveChatId(data[0].id);
      }
    });

    fetchOrders('ALL').then((res) => {
      setOrders(res.data);
      setOrderStats({
        totalCount: res.totalCount,
        paidCount: res.paidCount,
        draftCount: res.draftCount,
        totalPaidAmount: res.totalPaidAmount,
      });
    });

    fetchSettings().then((data) => {
      setSettings(data);
    });
  }, []);

  // Підвантаження повідомлень для активного діалогу
  useEffect(() => {
    if (!activeChatId) return;

    if (!messagesMap[activeChatId]) {
      fetchMessages(activeChatId).then((msgs) => {
        setMessagesMap((prev) => ({ ...prev, [activeChatId]: msgs }));
      });
    }
  }, [activeChatId]);

  // Вибір діалогу
  const handleSelectChat = (chatId: string) => {
    setActiveChatId(chatId);
    setIsMobileChatOpen(true);

    // Скидаємо лічильник непрочитаних
    setConversations((prev) =>
      prev.map((c) => (c.id === chatId ? { ...c, unread: 0 } : c))
    );
  };

  // Відправка звичайного повідомлення
  const handleSendMessage = async (text: string) => {
    if (!activeChatId) return;

    const newMsg = await sendMessage(activeChatId, text);

    setMessagesMap((prev) => ({
      ...prev,
      [activeChatId]: [...(prev[activeChatId] || []), newMsg],
    }));

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeChatId
          ? {
              ...c,
              lastMessageText: text,
              lastTime: newMsg.time,
            }
          : c
      )
    );
  };

  // Створення та надсилання рахунку на оплату в чат
  const handleCreateInvoice = async (amount: number, description: string) => {
    if (!activeChatId) return;

    const { message, order } = await createInvoice(activeChatId, amount, description);

    setMessagesMap((prev) => ({
      ...prev,
      [activeChatId]: [...(prev[activeChatId] || []), message],
    }));

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeChatId
          ? {
              ...c,
              lastMessageText: `💳 Рахунок на ${amount} грн`,
              lastTime: message.time,
            }
          : c
      )
    );

    // Додаємо в реєстр замовлень
    setOrders((prev) => [order, ...prev]);
    setOrderStats((prev) => ({
      ...prev,
      totalCount: prev.totalCount + 1,
      draftCount: prev.draftCount + 1,
    }));

    showToast('Рахунок створено та надіслано в Direct!');
  };

  // Симуляція успішної оплати клієнтом
  const handleSimulatePaid = async (orderId: string) => {
    const res = await simulateOrderPaid(orderId);

    // Оновлюємо статус у списку замовлень
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: 'PAID', ttn: res.ttn } : o))
    );

    // Оновлюємо статус картки рахунку в стрічці чату
    if (activeChatId) {
      setMessagesMap((prev) => {
        const chatMsgs = prev[activeChatId] || [];
        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

        const updated = chatMsgs.map((m) =>
          m.orderId === orderId ? { ...m, orderStatus: 'PAID' as const } : m
        );

        // Додаємо повідомлення клієнта та продавця про оплату
        updated.push({
          id: `msg_paid_cust_${Date.now()}`,
          sender: 'customer',
          text: 'Оплату успішно здійснено через Apple Pay! Дякую.',
          time: timeStr,
          type: 'text',
        });

        updated.push({
          id: `msg_paid_sell_${Date.now() + 1}`,
          sender: 'seller',
          text: `🎉 Оплату отримано! Ми створили для вас ТТН Нової Пошти: ${res.ttn}. Відправка сьогодні.`,
          time: timeStr,
          type: 'text',
        });

        return { ...prev, [activeChatId]: updated };
      });
    }

    // Оновлюємо статистику сум
    setOrderStats((prev) => ({
      ...prev,
      paidCount: prev.paidCount + 1,
      draftCount: Math.max(0, prev.draftCount - 1),
    }));

    showToast(`Замовлення #${orderId} оплачено! ТТН створено.`);
  };

  // Зміна фільтра замовлень
  const handleFilterOrders = async (filter: OrderStatusFilter) => {
    setOrderFilter(filter);
    const res = await fetchOrders(filter);
    setOrders(res.data);
  };

  // Збереження налаштувань
  const handleSaveSettings = async (updated: Partial<SellerSettings>) => {
    const res = await updateSettings(updated);
    setSettings((prev) => ({ ...prev, ...updated }));
    showToast(res.message);
  };

  // Копіювання в буфер
  const handleCopyText = (text: string) => {
    navigator.clipboard.writeText(text);
    showToast('Скопійовано в буфер обміну!');
  };

  const handlePrintMarking = (ttn: string) => {
    showToast(`Завантаження PDF-стікера для ТТН ${ttn}...`);
  };

  const activeChat = conversations.find((c) => c.id === activeChatId) || conversations[0];
  const activeMessages = activeChatId ? messagesMap[activeChatId] || [] : [];
  const totalUnread = conversations.reduce((sum, c) => sum + c.unread, 0);

  return (
    <>
      <Toast message={toastMessage} />

      {/* Сайдбар для десктопів та планшетів */}
      <Sidebar
        currentTab={currentTab}
        onTabChange={(tab) => {
          setCurrentTab(tab);
          setIsMobileChatOpen(false);
        }}
        unreadCount={totalUnread}
        totalOrdersCount={orderStats.totalCount}
        shopHandle={settings.igUsername}
      />

      {/* Основна робоча зона */}
      <main className="flex-1 flex flex-col h-[calc(100vh-64px)] md:h-screen overflow-hidden relative">
        {typeof window !== 'undefined' && window.location.search.includes('demo=true') && (
          <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-950 border-b border-indigo-500/30 px-4 py-2 flex items-center justify-between text-xs shrink-0 z-20">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span className="font-semibold text-white">✨ Демо-режим продавця:</span>
              <span className="text-slate-400 hidden sm:inline">
                Тестові діалоги Instagram Direct. Створюйте рахунки та симулюйте оплату для авто-генерації ТТН.
              </span>
            </div>
            <a
              href="http://localhost:5175"
              className="text-[11px] text-indigo-400 hover:text-indigo-300 font-medium underline underline-offset-2 flex items-center gap-1 shrink-0 ml-2"
            >
              ← До лендінгу
            </a>
          </div>
        )}
        {/* 1. РОЗДІЛ: ЧАТИ ТА РАХУНКИ */}
        {currentTab === 'chats' && (
          <section className="flex-1 flex flex-col md:flex-row h-full overflow-hidden">
            {/* Панель списку діалогів */}
            <div className={`h-full ${isMobileChatOpen ? 'hidden md:flex' : 'flex'}`}>
              <ChatsList
                conversations={conversations}
                activeChatId={activeChatId}
                onSelectChat={handleSelectChat}
                onRefresh={() => {
                  fetchConversations().then(setConversations);
                  showToast('Оновлюємо чати...');
                }}
              />
            </div>

            {/* Панель активного чату */}
            <div className={`flex-1 h-full ${isMobileChatOpen ? 'flex' : 'hidden md:flex'}`}>
              {activeChat ? (
                <ActiveChat
                  chat={activeChat}
                  messages={activeMessages}
                  onBack={() => setIsMobileChatOpen(false)}
                  onSendMessage={handleSendMessage}
                  onCreateInvoice={handleCreateInvoice}
                  onSimulatePaid={handleSimulatePaid}
                  onCopyLink={handleCopyText}
                />
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-slate-500 space-y-3">
                  <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-600">
                    <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                      />
                    </svg>
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-slate-300">Оберіть діалог зі списку</h3>
                    <p className="text-xs text-slate-500">Щоб переглянути повідомлення або виставити рахунок</p>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* 2. РОЗДІЛ: ЖУРНАЛ ЗАМОВЛЕНЬ */}
        {currentTab === 'orders' && (
          <OrdersView
            orders={orders}
            currentFilter={orderFilter}
            onFilterChange={handleFilterOrders}
            totalPaidAmount={orderStats.totalPaidAmount}
            paidCount={orderStats.paidCount}
            draftCount={orderStats.draftCount}
            totalCount={orderStats.totalCount}
            onCopyText={handleCopyText}
            onPrintMarking={handlePrintMarking}
          />
        )}

        {/* 3. РОЗДІЛ: НАЛАШТУВАННЯ */}
        {currentTab === 'settings' && (
          <SettingsView settings={settings} onSave={handleSaveSettings} />
        )}
      </main>

      {/* Нижня навігаційна панель для мобільних */}
      <BottomNav
        currentTab={currentTab}
        onTabChange={(tab) => {
          setCurrentTab(tab);
          setIsMobileChatOpen(false);
        }}
        unreadCount={totalUnread}
      />
    </>
  );
};
