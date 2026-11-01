import React, { useState, useEffect, useCallback, useRef } from 'react';
import { TabId, OrderStatusFilter, OrderStatus, Conversation, Message, Order, SellerSettings } from './types';
import { Sidebar } from './components/Sidebar';
import { BottomNav } from './components/BottomNav';
import { Toast } from './components/Toast';
import { LoginView } from './components/LoginView';
import { ChatsList } from './components/chats/ChatsList';
import { ActiveChat } from './components/chats/ActiveChat';
import { OrdersView } from './components/orders/OrdersView';
import { SettingsView } from './components/settings/SettingsView';
import {
  fetchConversations,
  fetchMessages,
  fetchMessageThread,
  sendMessage,
  createInvoice,
  sendReaction,
  markConversationAsRead,
  fetchOrders,
  simulateOrderPaid,
  fetchSettings,
  updateSettings,
  getAuthToken,
  getStoredSeller,
  clearAuthSession,
  exchangeInstagramCode,
  connectDashboardWebSocket,
  isDemoMode,
  DEFAULT_DEMO_SETTINGS,
  devLogin,
  getPrintMarkingUrl,
  AuthSeller,
} from './api/client';

let processedOAuthCode: string | null = null;

export const App: React.FC = () => {
  const [authSeller, setAuthSeller] = useState<AuthSeller | null>(() => getStoredSeller());
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(
    () => Boolean(getAuthToken()) || isDemoMode()
  );
  const [isExchangingCode, setIsExchangingCode] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [currentTab, setCurrentTab] = useState<TabId>('chats');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messagesMap, setMessagesMap] = useState<Record<string, Message[]>>({});
  const [isMobileChatOpen, setIsMobileChatOpen] = useState(false);

  // Стан замовлень
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderFilter, setOrderFilter] = useState<OrderStatusFilter>('ALL');
  const [orderStats, setOrderStats] = useState({
    totalCount: 0,
    paidCount: 0,
    draftCount: 0,
    totalPaidAmount: 0,
  });

  // Стан налаштувань продавця
  const [settings, setSettings] = useState<SellerSettings>(() => {
    if (isDemoMode()) {
      return { ...DEFAULT_DEMO_SETTINGS };
    }
    return {
      igUsername: authSeller?.igUsername || 'indirect.demo.shop',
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
  });

  // Тост-сповіщення
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  };

  const loadDashboardData = useCallback(() => {
    fetchConversations().then((data) => {
      setConversations(data);
      if (data.length > 0) {
        setActiveChatId((prev) => prev || data[0].id);
      } else {
        setActiveChatId(null);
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

  // Обробка редіректу з Instagram OAuth (?code=...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const rawSearch = window.location.search;
    const params = new URLSearchParams(rawSearch);
    const code = params.get('code');
    const oauthError = params.get('error_description') || params.get('error');

    if (oauthError) {
      setAuthError(`Авторизацію скасовано: ${oauthError}`);
      window.history.replaceState({}, '', window.location.pathname);
      return;
    }

    if (code) {
      const cleanCode = code.split('#')[0].trim();
      const lastCode = sessionStorage.getItem('last_ig_oauth_code');
      if (processedOAuthCode === cleanCode || lastCode === cleanCode) {
        return;
      }
      processedOAuthCode = cleanCode;
      sessionStorage.setItem('last_ig_oauth_code', cleanCode);

      setIsExchangingCode(true);
      setAuthError(null);
      window.history.replaceState({}, '', window.location.pathname);

      exchangeInstagramCode(cleanCode)
        .then(({ seller }) => {
          setAuthSeller(seller);
          setIsAuthenticated(true);
          setSettings((prev) => ({ ...prev, igUsername: seller.igUsername }));
          showToast(`Вітаємо, @${seller.igUsername}!`);
        })
        .catch((err: any) => {
          setAuthError(err?.message || 'Не вдалося завершити вхід через Instagram');
        })
        .finally(() => {
          setIsExchangingCode(false);
        });
    }
  }, []);

  // Завантаження даних продавця після входу
  useEffect(() => {
    if (!isAuthenticated) return;
    loadDashboardData();
  }, [isAuthenticated, loadDashboardData]);

  // Зберігає історію діалогу; pauseReason (якщо є у відповіді) зливається в список
  const applyThread = (
    chatId: string,
    thread: { messages: Message[]; pauseReason?: Conversation['pauseReason'] }
  ) => {
    setMessagesMap((prev) => ({ ...prev, [chatId]: thread.messages }));
    if ('pauseReason' in thread) {
      setConversations((prev) =>
        prev.map((c) => (c.id === chatId ? { ...c, pauseReason: thread.pauseReason } : c))
      );
    }
  };

  // Актуальний список діалогів для WebSocket-обробника (без застарілого замикання)
  const conversationsRef = useRef<Conversation[]>([]);
  conversationsRef.current = conversations;
  // Один запит списку на всі події про невідомі діалоги, поки він у дорозі
  const unknownRefetchRef = useRef<Promise<void> | null>(null);

  // Підвантаження повідомлень для активного діалогу
  useEffect(() => {
    if (!isAuthenticated || !activeChatId) return;

    fetchMessageThread(activeChatId).then((thread) => {
      applyThread(activeChatId, thread);
    });
  }, [isAuthenticated, activeChatId]);

  const [isWsConnected, setIsWsConnected] = useState(false);
  const hasEverConnectedRef = useRef(false);

  // Синхронізація свіжих даних (викликається при реконекті WebSocket або резервному полінгу)
  const syncFreshData = useCallback(() => {
    fetchConversations().then((data) => {
      if (data && data.length > 0) {
        setConversations((prev) =>
          data.map((fresh) => {
            if (fresh.id === activeChatId && isMobileChatOpen) {
              return { ...fresh, unread: 0 };
            }
            return fresh;
          })
        );
      }
      // Список не містить паузи з історії — повертаємо її для активного діалогу
      if (activeChatId) {
        fetchMessageThread(activeChatId).then((thread) => {
          if ('pauseReason' in thread) {
            setConversations((prev) =>
              prev.map((c) => (c.id === activeChatId ? { ...c, pauseReason: thread.pauseReason } : c))
            );
          }
        });
      }
    });
    fetchOrders(orderFilter).then((res) => {
      if (res?.data) {
        setOrders(res.data);
        setOrderStats({
          totalCount: res.totalCount,
          paidCount: res.paidCount,
          draftCount: res.draftCount,
          totalPaidAmount: res.totalPaidAmount,
        });
      }
    });
    if (activeChatId && isMobileChatOpen) {
      fetchMessages(activeChatId).then((msgs) => {
        if (msgs && msgs.length > 0) {
          setMessagesMap((prev) => ({ ...prev, [activeChatId]: msgs }));
        }
      });
    }
  }, [activeChatId, isMobileChatOpen, orderFilter]);

  // WebSocket підключення для отримання подій у реальному часі
  useEffect(() => {
    if (!isAuthenticated || isDemoMode()) return;

    const disconnect = connectDashboardWebSocket(
      (event) => {
        if (
          (event.type === 'NEW_MESSAGE' || event.type === 'CONVERSATION_UPDATED') &&
          !conversationsRef.current.some((c) => c.id === event.data.conversationId)
        ) {
          // Невідомий діалог (новий покупець) — підтягуємо список; порожня відповідь (помилка) список не стирає
          if (!unknownRefetchRef.current) {
            unknownRefetchRef.current = fetchConversations()
              .then((data) => {
                if (data.length > 0) setConversations(data);
              })
              .finally(() => {
                unknownRefetchRef.current = null;
              });
          }
        }
        if (event.type === 'NEW_MESSAGE') {
          const { conversationId, message } = event.data;
          setMessagesMap((prev) => {
            const current = prev[conversationId] || [];
            const exists = current.some(
              (m) =>
                m.id === message.id ||
                (m.sender === message.sender && m.text === message.text)
            );
            if (exists) {
              return {
                ...prev,
                [conversationId]: current.map((m) =>
                  m.id === message.id ||
                  (m.sender === message.sender && m.text === message.text)
                    ? { ...m, ...message, id: message.id, time: message.time || m.time }
                    : m
                ),
              };
            }
            return {
              ...prev,
              [conversationId]: [...current, message],
            };
          });

          // Якщо прийшло повідомлення про успішну оплату, оновлюємо статус рахунку в чаті та статус замовлення
          if (
            message.orderId &&
            (message.text?.includes('Оплату отримано') || message.text?.includes('Оплату здійснено'))
          ) {
            setMessagesMap((prev) => {
              const current = prev[conversationId] || [];
              return {
                ...prev,
                [conversationId]: current.map((m) =>
                  m.orderId === message.orderId ? { ...m, orderStatus: 'PAID' as const } : m
                ),
              };
            });

            setOrders((prev) =>
              prev.map((o) =>
                o.id === message.orderId ? { ...o, status: 'PAID' } : o
              )
            );

            fetchOrders(orderFilter).then((res) => {
              setOrders(res.data);
              setOrderStats({
                totalCount: res.totalCount,
                paidCount: res.paidCount,
                draftCount: res.draftCount,
                totalPaidAmount: res.totalPaidAmount,
              });
            });
          }

          // Якщо користувач прямо зараз дивиться цей чат, скидаємо unread на сервері
          if (activeChatId === conversationId && isMobileChatOpen) {
            markConversationAsRead(conversationId);
          }
        } else if (event.type === 'MESSAGE_REACTION_UPDATED') {
          const { conversationId, messageId, reaction } = event.data;
          setMessagesMap((prev) => {
            const current = prev[conversationId] || [];
            return {
              ...prev,
              [conversationId]: current.map((m) =>
                m.id === messageId ? { ...m, reaction } : m
              ),
            };
          });
        } else if (event.type === 'CONVERSATION_UPDATED') {
          const { conversationId, lastMessageText, lastTime, username, avatar, unread } = event.data;
          setConversations((prev) =>
            prev.map((c) =>
              c.id === conversationId
                ? {
                    ...c,
                    lastMessageText: lastMessageText || c.lastMessageText,
                    lastTime: lastTime || c.lastTime,
                    ...(typeof unread === 'number'
                      ? { unread: (c.id === activeChatId && isMobileChatOpen) ? 0 : unread }
                      : {}),
                    ...(username ? { username, fullName: username } : {}),
                    ...(avatar ? { avatar } : {}),
                    // absent = pause unchanged (or Autopilot not available); null = resumed
                    ...('pauseReason' in event.data ? { pauseReason: event.data.pauseReason } : {}),
                  }
                : c
            )
          );
        } else if (event.type === 'ORDER_UPDATED') {
          const { orderId, status, ttn } = event.data || {};
          if (orderId) {
            setOrders((prev) =>
              prev.map((o) =>
                o.id === orderId
                  ? {
                      ...o,
                      status: (status || 'PAID') as OrderStatus,
                      ttn: ttn !== undefined ? ttn : o.ttn,
                    }
                  : o
              )
            );
          }
          fetchOrders(orderFilter).then((res) => {
            setOrders(res.data);
            setOrderStats({
              totalCount: res.totalCount,
              paidCount: res.paidCount,
              draftCount: res.draftCount,
              totalPaidAmount: res.totalPaidAmount,
            });
          });
        }
      },
      (connected) => {
        setIsWsConnected(connected);
        if (connected && hasEverConnectedRef.current) {
          // Якщо це перепідключення після обриву зв'язку — одразу синхронізуємо дані
          syncFreshData();
        }
        if (connected) {
          hasEverConnectedRef.current = true;
        }
      }
    );

    return () => {
      disconnect();
    };
  }, [isAuthenticated, activeChatId, isMobileChatOpen, orderFilter, syncFreshData]);

  // Резервний авто-полінг: активний ТІЛЬКИ у випадку обриву зв'язку чи перепідключення WebSocket
  useEffect(() => {
    if (!isAuthenticated || isDemoMode() || isWsConnected) return;

    const interval = setInterval(() => {
      syncFreshData();
    }, 5000);

    return () => clearInterval(interval);
  }, [isAuthenticated, isWsConnected, syncFreshData]);

  const handleLoginSuccess = (seller: AuthSeller) => {
    setAuthSeller(seller);
    setIsAuthenticated(true);
    setSettings((prev) => ({ ...prev, igUsername: seller.igUsername }));
    showToast(`Успішний вхід: @${seller.igUsername}`);
  };

  const handleLogout = () => {
    clearAuthSession();
    setAuthSeller(null);
    setIsAuthenticated(false);
    setConversations([]);
    setMessagesMap({});
    setOrders([]);
    setActiveChatId(null);
    setSettings({
      igUsername: '',
      igConnected: false,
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
    });
    if (typeof window !== 'undefined' && window.location.search.includes('demo=true')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('demo');
      window.history.replaceState({}, '', url.pathname + (url.search ? url.search : ''));
    }
  };

  const handleAccountDeleted = () => {
    clearAuthSession();
    setAuthSeller(null);
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('indirect_demo_settings');
      localStorage.removeItem('indirect_demo_settings_v1');
      window.location.href = window.location.pathname + '?demo=true';
    }
  };

  // Вибір діалогу: негайно завантажуємо повну історію
  const handleSelectChat = (chatId: string) => {
    setActiveChatId(chatId);
    setIsMobileChatOpen(true);

    fetchMessageThread(chatId).then((thread) => {
      applyThread(chatId, thread);
    });

    setConversations((prev) =>
      prev.map((c) => (c.id === chatId ? { ...c, unread: 0 } : c))
    );

    markConversationAsRead(chatId);
  };

  // Відправка звичайного повідомлення
  const handleSendMessage = async (text: string) => {
    if (!activeChatId) return;

    const newMsg = await sendMessage(activeChatId, text);

    setMessagesMap((prev) => {
      const current = prev[activeChatId] || [];
      if (
        current.some(
          (m) =>
            m.id === newMsg.id ||
            (m.sender === 'seller' && m.text === newMsg.text)
        )
      ) {
        return prev;
      }
      return {
        ...prev,
        [activeChatId]: [...current, newMsg],
      };
    });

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

  // Встановлення реакції на повідомлення
  const handleReactMessage = async (messageId: string, reaction?: string) => {
    if (!activeChatId) return;

    setMessagesMap((prev) => {
      const current = prev[activeChatId] || [];
      return {
        ...prev,
        [activeChatId]: current.map((m) =>
          m.id === messageId ? { ...m, reaction } : m
        ),
      };
    });

    await sendReaction(activeChatId, messageId, reaction);
  };

  // Створення та надсилання рахунку на оплату в чат
  const handleCreateInvoice = async (amount: number, description: string, autoCreateTtn: boolean = true) => {
    if (!activeChatId || !settings.monoConnected) return;

    const { message, order } = await createInvoice(activeChatId, amount, description, autoCreateTtn);

    setMessagesMap((prev) => {
      const current = prev[activeChatId] || [];
      const exists = current.some(
        (m) =>
          m.id === message.id ||
          (m.type === 'invoice' && message.orderId && m.orderId === message.orderId)
      );
      if (exists) {
        return {
          ...prev,
          [activeChatId]: current.map((m) =>
            m.id === message.id ||
            (m.type === 'invoice' && message.orderId && m.orderId === message.orderId)
              ? message
              : m
          ),
        };
      }
      return {
        ...prev,
        [activeChatId]: [...current, message],
      };
    });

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
    const targetOrder = orders.find((o) => o.id === orderId);
    const shouldCreateTtn = targetOrder?.autoCreateTtn !== false;

    const res = await simulateOrderPaid(orderId, shouldCreateTtn, {
      amount: targetOrder?.amount,
      description: targetOrder?.item,
    });
    const finalTtn = res.ttn || (shouldCreateTtn && targetOrder?.ttn ? targetOrder.ttn : null);
    const finalReceiptUrl = res.fiscalReceiptUrl || targetOrder?.fiscalReceiptUrl || 'https://check.checkbox.ua/cc7877f2-1547-49e0-a899-845001acd8a4';

    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: 'PAID', ttn: finalTtn, fiscalReceiptUrl: finalReceiptUrl } : o))
    );

    if (activeChatId) {
      setMessagesMap((prev) => {
        const chatMsgs = prev[activeChatId] || [];
        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

        const updated = chatMsgs.map((m) => {
          const matchesOrder = m.orderId === orderId || (m.text && m.text.includes(orderId));
          return matchesOrder ? { ...m, orderId, orderStatus: 'PAID' as const } : m;
        });

        let confirmationText = finalTtn
          ? `🎉 Оплату отримано! Ми створили для вас ТТН Нової Пошти: ${finalTtn}.`
          : `🎉 Оплату отримано!`;

        if (finalReceiptUrl) {
          confirmationText += `\n🧾 Електронний чек: ${finalReceiptUrl}`;
        }

        const confirmationMsgId = `msg_paid_sell_${orderId}`;

        const alreadyExists = updated.some(
          (m) =>
            m.id === confirmationMsgId ||
            (m.orderId === orderId && m.sender === 'seller' && m.text.includes('Оплату')) ||
            (m.sender === 'seller' && m.text === confirmationText)
        );

        if (!alreadyExists) {
          updated.push({
            id: confirmationMsgId,
            sender: 'seller',
            text: confirmationText,
            time: timeStr,
            type: 'text',
            orderId,
          });
        }

        return { ...prev, [activeChatId]: updated };
      });
    }

    setOrderStats((prev) => ({
      ...prev,
      paidCount: prev.paidCount + 1,
      draftCount: Math.max(0, prev.draftCount - 1),
    }));

    showToast(finalTtn ? `Замовлення #${orderId} оплачено! ТТН створено.` : `Замовлення #${orderId} оплачено!`);
  };

  // Зміна фільтра замовлень
  const handleFilterOrders = async (filter: OrderStatusFilter) => {
    setOrderFilter(filter);
    const res = await fetchOrders(filter);
    setOrders(res.data);
  };

  // Збереження налаштувань
  const handleSaveSettings = async (updated: Partial<SellerSettings>) => {
    try {
      const res = await updateSettings(updated);
      const refreshed = await fetchSettings();
      setSettings(refreshed);
      showToast(res.message);
    } catch (err: any) {
      showToast(err?.message || 'Помилка збереження налаштувань');
    }
  };

  // Копіювання в буфер
  const handleCopyText = (text: string) => {
    navigator.clipboard.writeText(text);
    showToast('Скопійовано в буфер обміну!');
  };

  const handlePrintMarking = (ttn: string) => {
    const url = getPrintMarkingUrl(ttn);
    window.open(url, '_blank');
  };

  if (!isAuthenticated || isExchangingCode) {
    return (
      <>
        <Toast message={toastMessage} />
        <LoginView
          isExchangingCode={isExchangingCode}
          errorMessage={authError}
          onLoginSuccess={handleLoginSuccess}
        />
      </>
    );
  }

  const activeChat = conversations.find((c) => c.id === activeChatId) || conversations[0];
  const activeMessages = activeChat ? messagesMap[activeChat.id] || [] : [];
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
        shopHandle={authSeller?.igUsername || settings.igUsername}
        monoConnected={settings.monoConnected}
        npConnected={settings.npConnected}
        onLogout={handleLogout}
      />

      {/* Основна робоча зона */}
      <main className="flex-1 flex flex-col h-[calc(100vh-64px)] md:h-screen overflow-hidden relative">
        {isDemoMode() && (
          <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-950 border-b border-indigo-500/30 px-4 py-2 flex items-center justify-between text-xs shrink-0 z-20">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span className="font-semibold text-white">✨ Демо-режим продавця:</span>
              <span className="text-slate-400 hidden sm:inline">
                Тестові діалоги Instagram Direct. Створюйте рахунки та підтверджуйте оплату для авто-генерації ТТН.
              </span>
            </div>
            {typeof window !== 'undefined' &&
            (window.location.hostname === 'localhost' ||
              window.location.hostname === '127.0.0.1' ||
              window.location.hostname.startsWith('192.168.')) ? (
              <button
                type="button"
                onClick={async () => {
                  try {
                    const { seller } = await devLogin();
                    handleLoginSuccess(seller);
                    window.location.href = window.location.pathname;
                  } catch (e: any) {
                    showToast(e?.message || 'Помилка підключення до БД');
                  }
                }}
                className="text-[11px] text-emerald-400 hover:text-emerald-300 font-medium underline underline-offset-2 flex items-center gap-1 shrink-0 ml-2 cursor-pointer"
              >
                ⚡ Підключити локальну БД PostgreSQL →
              </button>
            ) : (
              <a
                href="https://app.indirect.biz"
                className="text-[11px] text-indigo-400 hover:text-indigo-300 font-medium underline underline-offset-2 flex items-center gap-1 shrink-0 ml-2"
              >
                Увійти в реальний магазин →
              </a>
            )}
          </div>
        )}

        {/* 1. РОЗДІЛ: ЧАТИ ТА РАХУНКИ */}
        {currentTab === 'chats' && (
          <section className="flex-1 flex flex-col md:flex-row h-full overflow-hidden">
            {/* Панель списку діалогів */}
            <div className={`h-full ${isMobileChatOpen ? 'hidden md:flex' : 'flex'}`}>
              <ChatsList
                conversations={conversations}
                activeChatId={activeChat?.id || null}
                onSelectChat={handleSelectChat}
                onRefresh={() => {
                  fetchConversations().then((data) => {
                    setConversations(data);
                    if (data.length > 0 && !activeChatId) {
                      setActiveChatId(data[0].id);
                    }
                  });
                  if (activeChatId) {
                    fetchMessages(activeChatId).then((msgs) => {
                      setMessagesMap((prev) => ({ ...prev, [activeChatId]: msgs }));
                    });
                  }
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
                  orders={orders}
                  onBack={() => setIsMobileChatOpen(false)}
                  onSendMessage={handleSendMessage}
                  onCreateInvoice={handleCreateInvoice}
                  onSimulatePaid={handleSimulatePaid}
                  onCopyLink={handleCopyText}
                  onReactMessage={handleReactMessage}
                  isMonoConfigured={settings.monoConnected}
                  isNpConfigured={settings.npConnected}
                  onOpenSettings={() => setCurrentTab('settings')}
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
                    <h3 className="font-bold text-sm text-slate-300">Поки що немає активних діалогів</h3>
                    <p className="text-xs text-slate-500 mt-1 max-w-xs">
                      Як тільки покупець напише у Direct вашого магазину @{authSeller?.igUsername || settings.igUsername}, чат з'явиться тут автоматично.
                    </p>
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
          <SettingsView
            settings={settings}
            onSave={handleSaveSettings}
            onAccountDeleted={handleAccountDeleted}
          />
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
