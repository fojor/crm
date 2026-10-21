import React from 'react';

interface PaymentMethodSectionProps {
  paymentType: 'FULL' | 'COD';
  onPaymentTypeChange: (type: 'FULL' | 'COD') => void;
  allowFullPrepayment?: boolean;
  allowCod?: boolean;
  codAdvanceAmount?: number; // in UAH
  totalAmountKopiykas: number;
}

export const PaymentMethodSection: React.FC<PaymentMethodSectionProps> = ({
  paymentType,
  onPaymentTypeChange,
  allowFullPrepayment = true,
  allowCod = false,
  codAdvanceAmount = 0,
  totalAmountKopiykas,
}) => {
  // Якщо доступний лише один спосіб оплати (або жоден), не відображаємо блок вибору
  if ((!allowCod && allowFullPrepayment) || (allowCod && !allowFullPrepayment)) {
    return null;
  }

  const totalUah = Math.round(totalAmountKopiykas / 100);
  const advanceUah = Math.min(totalUah, codAdvanceAmount || 0);
  const hasAdvance = advanceUah > 0;
  const codRemainingUah = totalUah - advanceUah;

  // Якщо сума товару менша за встановлений аванс
  const isCodAvailable = !hasAdvance || totalUah > advanceUah;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <svg className="w-4 h-4 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
            />
          </svg>
          Спосіб оплати
        </label>
        <span className="text-[11px] text-slate-500">Вибір умов</span>
      </div>

      <div className="grid grid-cols-1 gap-2.5">
        {/* Варіант 1: Повна онлайн-оплата */}
        {allowFullPrepayment && (
          <div
            onClick={() => onPaymentTypeChange('FULL')}
            className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start gap-3 ${
              paymentType === 'FULL'
                ? 'bg-indigo-950/40 border-indigo-500/80 shadow-sm'
                : 'bg-slate-800/40 border-slate-700/60 hover:border-slate-600'
            }`}
          >
            <div className="pt-0.5">
              <input
                type="radio"
                name="paymentType"
                checked={paymentType === 'FULL'}
                onChange={() => onPaymentTypeChange('FULL')}
                className="w-4 h-4 text-indigo-600 bg-slate-900 border-slate-700 focus:ring-indigo-500 cursor-pointer"
              />
            </div>
            <div className="flex-1 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">Повна онлайн-оплата</span>
                <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                  Без комісій НП
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {hasAdvance
                  ? `Вся сума зараз: ${totalUah.toLocaleString('uk-UA')} грн (Monobank, Apple Pay)`
                  : 'Оплата карткою або через Apple Pay / Google Pay зараз'}
              </p>
            </div>
          </div>
        )}

        {/* Варіант 2: Доставка з післяплатою */}
        {allowCod && (
          <div
            onClick={() => {
              if (isCodAvailable) {
                onPaymentTypeChange('COD');
              }
            }}
            className={`p-3.5 rounded-2xl border transition-all flex items-start gap-3 ${
              !isCodAvailable
                ? 'opacity-50 cursor-not-allowed bg-slate-800/20 border-slate-800'
                : paymentType === 'COD'
                  ? 'bg-indigo-950/40 border-indigo-500/80 shadow-sm cursor-pointer'
                  : 'bg-slate-800/40 border-slate-700/60 hover:border-slate-600 cursor-pointer'
            }`}
          >
            <div className="pt-0.5">
              <input
                type="radio"
                name="paymentType"
                checked={paymentType === 'COD'}
                disabled={!isCodAvailable}
                onChange={() => {
                  if (isCodAvailable) onPaymentTypeChange('COD');
                }}
                className="w-4 h-4 text-indigo-600 bg-slate-900 border-slate-700 focus:ring-indigo-500 cursor-pointer"
              />
            </div>
            <div className="flex-1 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">Доставка з післяплатою</span>
                <span className="text-[10px] font-semibold text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded-full border border-indigo-500/20">
                  Накладений платіж
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {hasAdvance
                  ? `Аванс зараз: ${advanceUah.toLocaleString('uk-UA')} грн • Решта ${codRemainingUah.toLocaleString('uk-UA')} грн при отриманні`
                  : 'Оплата товару при отриманні у відділенні Нової Пошти'}
              </p>
              {!isCodAvailable && (
                <p className="text-[10px] text-amber-400 mt-1">
                  Сума замовлення менша або дорівнює авансу, доступна лише повна оплата.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
