import React from 'react';

export const MonobankBadge: React.FC = () => {
  return (
    <section className="bg-slate-800/40 border border-slate-800 rounded-2xl p-3.5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-black border border-slate-700 flex items-center justify-center flex-shrink-0 font-bold text-xs tracking-tight text-white shadow-inner">
          mono
        </div>
        <div className="space-y-0.5">
          <div className="text-xs font-semibold text-white flex items-center gap-1.5">
            <span>Захищений шлюз Monobank</span>
            <svg
              className="w-3.5 h-3.5 text-emerald-400 inline"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
              />
            </svg>
          </div>
          <p className="text-[11px] text-slate-400">Apple Pay, Google Pay або картка на наступному кроці</p>
        </div>
      </div>
      <span className="text-[10px] font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-1 rounded-lg whitespace-nowrap">
        0% комісії
      </span>
    </section>
  );
};
