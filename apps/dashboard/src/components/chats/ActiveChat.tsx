import React, { useState, useRef, useEffect } from 'react';
import { Conversation, Message } from '../../types';

interface ActiveChatProps {
  chat: Conversation;
  messages: Message[];
  onBack: () => void;
  onSendMessage: (text: string) => void;
  onCreateInvoice: (amount: number, description: string) => void;
  onSimulatePaid: (orderId: string) => void;
  onCopyLink: (link: string) => void;
  onReactMessage?: (messageId: string, reaction?: string) => void;
}

export const ActiveChat: React.FC<ActiveChatProps> = ({
  chat,
  messages,
  onBack,
  onSendMessage,
  onCreateInvoice,
  onSimulatePaid,
  onCopyLink,
  onReactMessage,
}) => {
  const [inputText, setInputText] = useState('');
  const [isInvoiceDrawerOpen, setIsInvoiceDrawerOpen] = useState(false);
  const [quickAmount, setQuickAmount] = useState('');
  const [quickDesc, setQuickDesc] = useState('');
  const [activeReactionMsgId, setActiveReactionMsgId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendText = () => {
    const clean = inputText.trim();
    if (!clean) return;
    onSendMessage(clean);
    setInputText('');
  };

  const handleSendInvoice = () => {
    const numAmount = parseFloat(quickAmount);
    const cleanDesc = quickDesc.trim();

    if (isNaN(numAmount) || numAmount <= 0) {
      alert('Будь ласка, вкажіть коректну суму рахунку');
      return;
    }
    if (!cleanDesc) {
      alert('Будь ласка, вкажіть назву товару');
      return;
    }

    onCreateInvoice(numAmount, cleanDesc);
    setQuickAmount('');
    setQuickDesc('');
    setIsInvoiceDrawerOpen(false);
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-950/70 overflow-hidden relative">
      {/* Шапка активного чату */}
      <div className="px-3 sm:px-4 py-2.5 sm:py-3 border-b border-slate-800 bg-slate-900/80 backdrop-blur-md flex items-center justify-between flex-shrink-0 gap-2">
        <div className="min-w-0 flex-1 flex items-center gap-2.5">
          {/* Кнопка повернення на список на мобільних */}
          <button
            type="button"
            onClick={onBack}
            className="md:hidden p-1.5 -ml-1 text-slate-400 hover:text-white rounded-lg flex-shrink-0"
            title="Назад до чатів"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          <div className="relative flex-shrink-0">
            <img
              src={chat.avatar}
              alt={chat.fullName}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border border-slate-700"
            />
            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 sm:w-3 sm:h-3 bg-emerald-500 border-2 border-slate-900 rounded-full"></span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h2 className="font-bold text-xs sm:text-sm text-white truncate max-w-[130px] sm:max-w-[220px]">
                @{chat.username}
              </h2>
              {chat.isWithin24hWindow && (
                <span className="hidden sm:inline-flex text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 whitespace-nowrap">
                  24h вікно активне
                </span>
              )}
            </div>
            <p className="text-[10px] sm:text-[11px] text-slate-400 truncate">
              {chat.fullName}
            </p>
          </div>
        </div>

        {/* Кнопка створення рахунку */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            type="button"
            onClick={() => setIsInvoiceDrawerOpen((prev) => !prev)}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white font-medium text-xs shadow-md shadow-indigo-500/20 active:scale-95 transition-all whitespace-nowrap"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
            </svg>
            <span className="hidden sm:inline">Створити рахунок</span>
            <span className="sm:hidden">Рахунок</span>
          </button>
        </div>
      </div>

      {/* Стрічка повідомлень діалогу */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
        {messages.map((msg) => {
          const isMe = msg.sender === 'seller';

          if (msg.type === 'invoice' && msg.orderId) {
            const isPaid = msg.orderStatus === 'PAID';
            return (
              <div key={msg.id} className="flex justify-end animate-in fade-in duration-200">
                <div className="max-w-xs sm:max-w-sm rounded-2xl p-4 bg-gradient-to-br from-indigo-900/40 to-slate-900 border border-indigo-500/40 shadow-lg space-y-2.5">
                  <div className="flex items-center justify-between text-xs pb-1.5 border-b border-indigo-500/20">
                    <span className="font-bold text-indigo-300 flex items-center gap-1.5">
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
                        />
                      </svg>
                      Рахунок на оплату
                    </span>
                    {isPaid ? (
                      <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                        Оплачено
                      </span>
                    ) : (
                      <span className="text-[10px] text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                        Очікує оплати
                      </span>
                    )}
                  </div>

                  <div>
                    <h4 className="font-bold text-sm text-white">{msg.item || 'Замовлення'}</h4>
                    <div className="text-lg font-display font-bold text-white mt-0.5">
                      {msg.amount} <span className="text-xs font-sans text-slate-400">грн</span>
                    </div>
                  </div>

                  <div className="p-2 rounded-xl bg-slate-950/60 border border-slate-800 text-[11px] font-mono text-indigo-300 flex items-center justify-between">
                    <span className="truncate">pay.indirect.biz/{msg.orderId}</span>
                    <button
                      type="button"
                      onClick={() => onCopyLink(`pay.indirect.biz/${msg.orderId}`)}
                      className="text-slate-400 hover:text-white ml-2"
                      title="Скопіювати лінк"
                    >
                      📋
                    </button>
                  </div>

                  {!isPaid && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => onSimulatePaid(msg.orderId!)}
                        className="w-full text-center py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-[11px] font-medium transition-colors"
                      >
                        ⚡ Симулювати успішну оплату
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          }

          const isPickerOpen = activeReactionMsgId === msg.id;

          return (
            <div
              key={msg.id}
              className={`flex ${isMe ? 'justify-end' : 'justify-start'} animate-in fade-in duration-200 group items-end gap-1.5 my-1`}
            >
              {!isMe && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setActiveReactionMsgId(isPickerOpen ? null : msg.id)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity p-1 text-slate-400 hover:text-white text-xs rounded-full hover:bg-slate-800"
                    title="Додати реакцію"
                  >
                    😊
                  </button>
                  {isPickerOpen && (
                    <div className="absolute left-0 bottom-full mb-1 flex items-center gap-1 bg-slate-900 border border-slate-700 rounded-full px-2 py-1 shadow-2xl z-30 backdrop-blur-md">
                      {['❤️', '👍', '😂', '🔥', '🙏', '😍'].map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => {
                            onReactMessage?.(msg.id, msg.reaction === emoji ? undefined : emoji);
                            setActiveReactionMsgId(null);
                          }}
                          className={`hover:scale-125 transition-transform p-1 text-sm rounded-full ${
                            msg.reaction === emoji ? 'bg-indigo-500/30' : ''
                          }`}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div
                className={`max-w-[78%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 text-xs shadow-sm relative ${
                  isMe
                    ? 'bg-indigo-600 text-white rounded-br-none'
                    : 'bg-slate-800 text-slate-200 rounded-bl-none'
                }`}
              >
                <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                <span
                  className={`block text-[9px] mt-1 text-right ${
                    isMe ? 'text-indigo-200' : 'text-slate-500'
                  }`}
                >
                  {msg.time}
                </span>

                {msg.reaction && (
                  <button
                    type="button"
                    onClick={() => onReactMessage?.(msg.id, undefined)}
                    title="Скасувати реакцію"
                    className={`absolute -bottom-2.5 ${isMe ? 'right-2' : 'left-2'} px-1.5 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-xs shadow-md flex items-center gap-0.5 hover:scale-110 active:scale-95 transition-transform z-10`}
                  >
                    <span>{msg.reaction}</span>
                  </button>
                )}
              </div>

              {isMe && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setActiveReactionMsgId(isPickerOpen ? null : msg.id)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity p-1 text-slate-400 hover:text-white text-xs rounded-full hover:bg-slate-800"
                    title="Додати реакцію"
                  >
                    😊
                  </button>
                  {isPickerOpen && (
                    <div className="absolute right-0 bottom-full mb-1 flex items-center gap-1 bg-slate-900 border border-slate-700 rounded-full px-2 py-1 shadow-2xl z-30 backdrop-blur-md">
                      {['❤️', '👍', '😂', '🔥', '🙏', '😍'].map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => {
                            onReactMessage?.(msg.id, msg.reaction === emoji ? undefined : emoji);
                            setActiveReactionMsgId(null);
                          }}
                          className={`hover:scale-125 transition-transform p-1 text-sm rounded-full ${
                            msg.reaction === emoji ? 'bg-indigo-500/30' : ''
                          }`}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Швидка панель створення рахунку в чаті */}
      {isInvoiceDrawerOpen && (
        <div className="p-3.5 bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border-t border-indigo-500/30 flex-shrink-0 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-indigo-300 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-indigo-400 animate-ping"></span>
              Швидкий рахунок для цього клієнта
            </span>
            <button
              type="button"
              onClick={() => setIsInvoiceDrawerOpen(false)}
              className="text-slate-400 hover:text-white text-xs"
            >
              Приховати
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <div className="sm:col-span-3 relative">
              <input
                type="number"
                placeholder="Сума (грн)"
                value={quickAmount}
                onChange={(e) => setQuickAmount(e.target.value)}
                className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3 py-2 text-xs font-display font-bold text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="sm:col-span-6 relative">
              <input
                type="text"
                placeholder="Назва речі (напр. Лляна сорочка M)"
                value={quickDesc}
                onChange={(e) => setQuickDesc(e.target.value)}
                className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="button"
                onClick={handleSendInvoice}
                className="w-full h-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs py-2 px-3 rounded-xl flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all"
              >
                <span>Надіслати лінк</span>
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Поле введення тексту в чат */}
      <div className="p-3 border-t border-slate-800 bg-slate-900/90 flex items-center gap-2 flex-shrink-0">
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSendText()}
          placeholder="Напишіть повідомлення в Instagram Direct..."
          className="flex-1 bg-slate-800/60 border border-slate-700/80 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="button"
          onClick={handleSendText}
          className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition-all active:scale-95"
        >
          <svg className="w-4 h-4 rotate-90" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
          </svg>
        </button>
      </div>
    </div>
  );
};
