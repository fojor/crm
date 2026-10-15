import React from 'react';

interface ProductCardProps {
  title: string;
  amountKopiykas: number;
}

export const ProductCard: React.FC<ProductCardProps> = ({ title, amountKopiykas }) => {
  const amountUah = Math.round(amountKopiykas / 100);
  const formattedPrice = amountUah.toLocaleString('uk-UA');

  return (
    <section className="bg-gradient-to-br from-slate-800/50 to-slate-900/60 border border-slate-800 rounded-2xl p-4 relative overflow-hidden shadow-sm">
      <div className="absolute -right-10 -bottom-10 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none"></div>

      <div className="flex justify-between items-start gap-3">
        <div className="space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-400">
            Товар до оплати
          </span>
          <h2 className="text-base font-semibold text-white leading-snug">{title}</h2>
          <p className="text-xs text-slate-400">1 шт • Замовлення з Instagram Direct</p>
        </div>
        <div className="text-right flex-shrink-0">
          <div className="text-2xl font-display font-bold text-white tracking-tight">
            {formattedPrice} <span className="text-sm font-sans text-slate-400">грн</span>
          </div>
          <span className="inline-block text-[10px] text-emerald-400 font-medium bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
            В наявності
          </span>
        </div>
      </div>
    </section>
  );
};
