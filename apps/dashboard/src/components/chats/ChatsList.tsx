import React, { useState } from 'react';
import { Conversation } from '../../types';

interface ChatsListProps {
  conversations: Conversation[];
  activeChatId: string | null;
  onSelectChat: (id: string) => void;
  onRefresh: () => void;
}

export const ChatsList: React.FC<ChatsListProps> = ({
  conversations,
  activeChatId,
  onSelectChat,
  onRefresh,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredConversations = conversations.filter(
    (c) =>
      c.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.lastMessageText.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="w-full md:w-80 lg:w-96 border-r border-slate-800 bg-slate-900/60 flex flex-col h-full flex-shrink-0">
      {/* Заголовок списку */}
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        <div>
          <h1 className="font-bold text-base text-white">Діалоги Direct</h1>
          <p className="text-xs text-slate-400">Синхронізовано з Instagram</p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          title="Оновити список чатів"
          className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
        </button>
      </div>

      {/* Пошук по чатах */}
      <div className="p-3 border-b border-slate-800/80">
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Пошук покупця чи повідомлення..."
            className="w-full bg-slate-800/60 border border-slate-700/80 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <svg
            className="w-4 h-4 text-slate-500 absolute left-3 top-2.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
        </div>
      </div>

      {/* Список контактів */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60">
        {filteredConversations.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">Діалогів не знайдено</div>
        ) : (
          filteredConversations.map((chat) => {
            const isActive = chat.id === activeChatId;
            return (
              <div
                key={chat.id}
                onClick={() => onSelectChat(chat.id)}
                className={`p-3.5 hover:bg-slate-800/50 cursor-pointer transition-colors flex items-center gap-3 ${
                  isActive ? 'bg-slate-800/70 border-l-2 border-indigo-500' : ''
                }`}
              >
                <div className="relative flex-shrink-0">
                  <img
                    src={chat.avatar}
                    alt={chat.fullName}
                    className="w-11 h-11 rounded-full object-cover border border-slate-700"
                  />
                  {chat.unread > 0 && (
                    <span className="absolute top-0 right-0 w-3 h-3 bg-indigo-500 rounded-full border-2 border-slate-900"></span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="font-bold text-xs text-white truncate">@{chat.username}</span>
                    <span className="text-[10px] text-slate-500 flex-shrink-0">{chat.lastTime}</span>
                  </div>
                  <p className="text-xs text-slate-400 truncate">{chat.lastMessageText}</p>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
