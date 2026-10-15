import React from 'react';
import { TabId } from '../types';

interface BottomNavProps {
  currentTab: TabId;
  onTabChange: (tab: TabId) => void;
  unreadCount: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({ currentTab, onTabChange, unreadCount }) => {
  return (
    <footer className="md:hidden h-16 border-t border-slate-800 bg-slate-900/95 backdrop-blur-md grid grid-cols-3 z-30 flex-shrink-0">
      <button
        type="button"
        onClick={() => onTabChange('chats')}
        className={`flex flex-col items-center justify-center gap-1 relative ${
          currentTab === 'chats' ? 'text-indigo-400' : 'text-slate-400 hover:text-slate-200'
        }`}
      >
        <div className="relative">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
            />
          </svg>
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-indigo-500"></span>
          )}
        </div>
        <span className="text-[10px] font-semibold">Чати</span>
      </button>

      <button
        type="button"
        onClick={() => onTabChange('orders')}
        className={`flex flex-col items-center justify-center gap-1 ${
          currentTab === 'orders' ? 'text-indigo-400' : 'text-slate-400 hover:text-slate-200'
        }`}
      >
        <div className="relative">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
            />
          </svg>
          <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-500"></span>
        </div>
        <span className="text-[10px] font-semibold">Замовлення</span>
      </button>

      <button
        type="button"
        onClick={() => onTabChange('settings')}
        className={`flex flex-col items-center justify-center gap-1 ${
          currentTab === 'settings' ? 'text-indigo-400' : 'text-slate-400 hover:text-slate-200'
        }`}
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
          />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
        <span className="text-[10px] font-semibold">Опції</span>
      </button>
    </footer>
  );
};
