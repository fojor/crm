import React from 'react';
import { ShopDetails } from '../types';
import { VerifiedBadgeIcon } from './Icons';

interface HeaderProps {
  shop: ShopDetails;
  orderId: string;
}

export const Header: React.FC<HeaderProps> = ({ shop, orderId }) => {
  return (
    <header className="px-5 py-4 border-b border-slate-800/80 bg-slate-900/95 sticky top-0 z-30 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="relative">
          <div className="w-10 h-10 rounded-full p-0.5 bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600">
            <img
              src={shop.avatarUrl}
              alt={shop.name}
              className="w-full h-full rounded-full object-cover border-2 border-slate-900"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src =
                  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=faces';
              }}
            />
          </div>
          <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 border-2 border-slate-900 rounded-full"></span>
        </div>
        <div>
          <div className="flex items-center gap-1.5">
            <h1 className="font-bold text-sm text-white tracking-tight">{shop.name}</h1>
            <VerifiedBadgeIcon className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-xs text-slate-400 flex items-center gap-1">
            <svg className="w-3 h-3 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
              />
            </svg>
            Захищений рахунок Direct
          </p>
        </div>
      </div>

      {/* ID Замовлення */}
      <span className="text-[11px] font-mono text-slate-400 bg-slate-800/80 px-2.5 py-1 rounded-full border border-slate-700/60">
        #{orderId}
      </span>
    </header>
  );
};
