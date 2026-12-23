import React from 'react';
import { TabId } from '../types';

interface SidebarProps {
  currentTab: TabId;
  onTabChange: (tab: TabId) => void;
  unreadCount: number;
  totalOrdersCount: number;
  shopHandle: string;
  monoConnected?: boolean;
  npConnected?: boolean;
  onLogout?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onTabChange,
  unreadCount,
  totalOrdersCount,
  shopHandle,
  monoConnected = false,
  npConnected = false,
  onLogout,
}) => {
  return (
    <aside className="hidden md:flex flex-col justify-between w-64 border-r border-slate-800 bg-slate-900/80 backdrop-blur-xl p-4 flex-shrink-0 z-20">
      <div className="space-y-6">
        {/* Логотип та статус магазину */}
        <div className="flex items-center gap-3 px-2 py-1">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 via-rose-500 to-indigo-600 p-0.5 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <div className="w-full h-full bg-slate-900 rounded-[10px] flex items-center justify-center font-bold text-lg text-white">
              iD
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-bold text-sm text-white tracking-tight leading-tight">inDirect</h2>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
              <span className="text-[11px] text-slate-400 truncate">@{shopHandle}</span>
            </div>
          </div>
        </div>

        {/* Меню навігації */}
        <nav className="space-y-1.5">
          <button
            type="button"
            onClick={() => onTabChange('chats')}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-medium text-xs transition-all ${
              currentTab === 'chats'
                ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
            }`}
          >
            <div className="flex items-center gap-3">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                />
              </svg>
              <span>Чати Direct</span>
            </div>
            <span className="w-6 flex justify-center">
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 text-[10px] font-bold bg-indigo-500 text-white rounded-full">
                  {unreadCount}
                </span>
              )}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('orders')}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-medium text-xs transition-all ${
              currentTab === 'orders'
                ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
            }`}
          >
            <div className="flex items-center gap-3">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"
                />
              </svg>
              <span>Замовлення</span>
            </div>
            <span className="w-6 flex justify-center text-[11px] font-semibold text-slate-400">{totalOrdersCount}</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('settings')}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-medium text-xs transition-all ${
              currentTab === 'settings'
                ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
            }`}
          >
            <div className="flex items-center gap-3">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span>Налаштування</span>
            </div>
            <span className="w-6 flex justify-center">
              <span
                className={`w-2 h-2 rounded-full transition-colors ${
                  monoConnected && npConnected
                    ? 'bg-emerald-500'
                    : monoConnected || npConnected
                    ? 'bg-amber-400'
                    : 'bg-slate-600'
                }`}
              ></span>
            </span>
          </button>
        </nav>
      </div>

      {/* Нижня плашка швидкого статусу інтеграцій та виходу */}
      <div className="space-y-2">
        <div className="p-3 bg-slate-800/40 border border-slate-800 rounded-2xl space-y-2 text-xs">
          <div data-testid="sidebar-monobank-status" className="flex items-center justify-between text-slate-400">
            <span>Monobank:</span>
            {monoConnected ? (
              <span className="text-emerald-400 font-medium flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                Підключено
              </span>
            ) : (
              <span className="text-slate-500 font-medium flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-600"></span>
                Не підключено
              </span>
            )}
          </div>
          <div data-testid="sidebar-novaposhta-status" className="flex items-center justify-between text-slate-400">
            <span>Нова Пошта:</span>
            {npConnected ? (
              <span className="text-emerald-400 font-medium flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                Підключено
              </span>
            ) : (
              <span className="text-slate-500 font-medium flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-600"></span>
                Не підключено
              </span>
            )}
          </div>
        </div>
        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-all"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
              />
            </svg>
            <span>Вийти з акаунта</span>
          </button>
        )}
      </div>
    </aside>
  );
};
