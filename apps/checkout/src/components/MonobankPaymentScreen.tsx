import React, { useState } from 'react';

interface MonobankPaymentScreenProps {
  amountKopiykas: number;
  description: string;
  orderId: string;
  shopName: string;
  customerName: string;
  onSuccess: () => void;
  onCancel: () => void;
}

export const MonobankPaymentScreen: React.FC<MonobankPaymentScreenProps> = ({
  amountKopiykas,
  description,
  orderId,
  shopName,
  customerName,
  onSuccess,
  onCancel,
}) => {
  const [cardNumber, setCardNumber] = useState('4441 2188 5634 4242');
  const [cardExpiry, setCardExpiry] = useState('12/28');
  const [cardCvv, setCardCvv] = useState('842');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStep, setProcessingStep] = useState<
    'connecting' | 'verifying' | 'confirmed' | null
  >(null);

  const formattedAmount = (amountKopiykas / 100).toLocaleString('uk-UA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const handlePay = (method: 'applepay' | 'card') => {
    if (isProcessing) return;
    setIsProcessing(true);
    setProcessingStep('connecting');

    setTimeout(() => {
      setProcessingStep('verifying');
      setTimeout(() => {
        setProcessingStep('confirmed');
        setTimeout(() => {
          onSuccess();
        }, 800);
      }, 1000);
    }, 900);
  };

  return (
    <div className="w-full flex-1 flex flex-col bg-[#0f1115] text-white overflow-y-auto animate-in fade-in duration-300">
      {/* Верхня навігаційна панель еквайрингу Monobank */}
      <header className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between bg-slate-950/80 backdrop-blur sticky top-0 z-20">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-black border border-slate-700 flex items-center justify-center font-bold text-xs tracking-tight text-white shadow-inner">
            mono
          </div>
          <div className="flex flex-col">
            <span className="text-xs font-bold tracking-tight text-white flex items-center gap-1.5">
              <span>monobank</span>
              <span className="text-[10px] text-slate-400 font-normal">| еквайринг</span>
            </span>
            <span className="text-[9px] text-emerald-400 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              Захищене SSL-з'єднання
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onCancel}
          disabled={isProcessing}
          className="text-xs text-slate-400 hover:text-white transition-colors px-2 py-1 rounded-lg hover:bg-slate-800 disabled:opacity-40"
        >
          Скасувати
        </button>
      </header>

      {/* Головний контент оплати */}
      <div className="p-5 flex-1 flex flex-col justify-between space-y-6">
        <div className="space-y-5">
          {/* Картка замовлення */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4.5 space-y-3 shadow-md">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="text-[11px] font-medium text-slate-300">{shopName}</span>
              <span className="font-mono text-[10px] text-slate-400 bg-slate-800 px-2 py-0.5 rounded-full border border-slate-700">
                #{orderId}
              </span>
            </div>

            <div>
              <p className="text-xs text-slate-300 line-clamp-2">{description}</p>
            </div>

            <div className="pt-2 border-t border-slate-800/80 flex items-baseline justify-between">
              <span className="text-xs text-slate-400">До сплати:</span>
              <div className="text-right">
                <span className="text-2xl font-bold font-mono tracking-tight text-white">
                  {formattedAmount}
                </span>
                <span className="text-sm font-semibold text-slate-400 ml-1.5">₴</span>
              </div>
            </div>
          </div>

          {/* Тестовий банер */}
          <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border-l-4 border-amber-500 p-3 rounded-r-xl">
            <div className="flex items-center gap-2">
              <span className="text-amber-400 text-sm">ⓘ</span>
              <p className="text-[11px] text-amber-200/90">
                <strong>Демо-режим оплати:</strong> реальні кошти з вашої картки списано не буде.
              </p>
            </div>
          </div>

          {/* Варіанти оплати */}
          <div className="space-y-4">
            {/* Кнопка Apple Pay / GPay */}
            <button
              type="button"
              onClick={() => handlePay('applepay')}
              disabled={isProcessing}
              className="w-full bg-white hover:bg-slate-100 text-black font-semibold py-3.5 px-4 rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50"
            >
              <svg className="h-5 w-auto" viewBox="0 0 170 80" fill="currentColor">
                <path d="M150.37 13.025c-2.45 0-4.66.625-6.63 1.875-1.97 1.25-3.5 3.037-4.59 5.362-.97-2.325-2.45-4.112-4.44-5.362-1.99-1.25-4.27-1.875-6.84-1.875-3.37 0-6.32 1.05-8.85 3.15-2.53 2.1-4.1 4.962-4.71 8.587l-.06.338h-7.62v-10.7h-7.56v38.837h7.56v-14.887c0-3.325.74-5.863 2.22-7.613 1.48-1.75 3.6-2.625 6.36-2.625 2.5 0 4.38.762 5.64 2.287 1.26 1.525 1.89 3.825 1.89 6.9v15.938h7.56v-14.887c0-3.325.75-5.863 2.25-7.613 1.5-1.75 3.63-2.625 6.39-2.625 2.5 0 4.38.762 5.64 2.287 1.26 1.525 1.89 3.825 1.89 6.9v15.938h7.56v-17.137c0-5.125-1.16-9.15-3.48-12.075-2.32-2.925-5.75-4.388-10.29-4.388zM42.86 16.275c-.09 1.95.66 3.912 2.25 5.887 1.59 1.975 3.66 3.175 6.21 3.6-.15 2.062-.98 4.075-2.49 6.038-1.51 1.962-3.47 3.05-5.88 3.262-.12-1.95-.87-3.912-2.25-5.887-1.38-1.975-3.45-3.238-6.21-3.788.15-2.025.99-4.012 2.52-5.962 1.53-1.95 3.48-3.037 5.85-3.15zM43.04 43.163c-3.12 0-5.61-.837-7.47-2.513-1.86-1.675-2.79-4.087-2.79-7.237 0-3.2 1.01-5.675 3.03-7.425 2.02-1.75 4.79-2.625 8.31-2.625h6.63v-.938c0-2.3-.64-4.062-1.92-5.287-1.28-1.225-3.21-1.838-5.79-1.838-1.74 0-3.44.338-5.1 1.013-1.66.675-3.19 1.637-4.59 2.887l-3.96-5.287c2.04-1.75 4.38-3.088 7.02-4.013 2.64-.925 5.4-1.387 8.28-1.387 4.92 0 8.7 1.25 11.34 3.75 2.64 2.5 3.96 6.138 3.96 10.913v19.462h-7.26v-4.275c-1.2 1.55-2.79 2.8-4.77 3.75-1.98.95-4.28 1.425-6.9 1.425zm1.5-5.738c2.04 0 3.84-.525 5.4-1.575 1.56-1.05 2.56-2.525 3-4.425v-2.738h-6.18c-2.1 0-3.69.45-4.77 1.35-1.08.9-1.62 2.188-1.62 3.863 0 1.15.42 2.075 1.26 2.775.84.7 1.81 1.05 2.91 1.05z" />
              </svg>
              <span className="text-sm font-semibold tracking-tight">Pay</span>
            </button>

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-slate-800"></div>
              <span className="flex-shrink mx-3 text-[11px] text-slate-500 uppercase tracking-wider">
                або банківською карткою
              </span>
              <div className="flex-grow border-t border-slate-800"></div>
            </div>

            {/* Форма банківської картки */}
            <div className="space-y-3 bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4">
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Номер картки
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono tracking-wider focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <div className="absolute right-3 top-2.5 flex items-center gap-1">
                    <span className="text-[10px] bg-slate-700 px-1.5 py-0.5 rounded text-slate-300 font-semibold">
                      MC
                    </span>
                    <span className="text-[10px] bg-slate-700 px-1.5 py-0.5 rounded text-slate-300 font-semibold">
                      VISA
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Термін дії
                  </label>
                  <input
                    type="text"
                    value={cardExpiry}
                    onChange={(e) => setCardExpiry(e.target.value)}
                    className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white font-mono text-center focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    CVC / CVV
                  </label>
                  <input
                    type="password"
                    value={cardCvv}
                    maxLength={4}
                    onChange={(e) => setCardCvv(e.target.value)}
                    className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white font-mono text-center focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => handlePay('card')}
                disabled={isProcessing}
                className="w-full mt-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-semibold py-3 px-4 rounded-xl shadow-lg shadow-emerald-900/30 flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50 text-xs"
              >
                <span>Оплатити {formattedAmount} грн</span>
                <span className="text-emerald-200">→</span>
              </button>
            </div>
          </div>
        </div>

        {/* Підвал шлюзу безпеки */}
        <div className="pt-4 border-t border-slate-800/80 text-center space-y-2">
          <div className="flex items-center justify-center gap-3 text-slate-500 text-[11px]">
            <span>PCI DSS Level 1</span>
            <span>•</span>
            <span>3D Secure 2.0</span>
            <span>•</span>
            <span>Mastercard Identity Check</span>
          </div>
          <p className="text-[10px] text-slate-600">
            Платіжний сервіс надається АТ «УНІВЕРСАЛ БАНК» (monobank). Безпеку даних гарантовано.
          </p>
        </div>
      </div>

      {/* Оверлей анімації процесингу оплати */}
      {isProcessing && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-200">
          <div className="w-16 h-16 rounded-2xl bg-black border border-slate-700 flex items-center justify-center text-white font-bold text-lg shadow-2xl mb-5">
            mono
          </div>

          <div className="space-y-3 max-w-xs">
            {processingStep === 'connecting' && (
              <div className="space-y-3">
                <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
                <h4 className="text-sm font-semibold text-white">З'єднання зі шлюзом Monobank...</h4>
                <p className="text-xs text-slate-400">Формування захищеної сесії оплати</p>
              </div>
            )}

            {processingStep === 'verifying' && (
              <div className="space-y-3">
                <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
                <h4 className="text-sm font-semibold text-white">Верифікація платежу 3D Secure...</h4>
                <p className="text-xs text-slate-400">Підтвердження від банку-емітента</p>
              </div>
            )}

            {processingStep === 'confirmed' && (
              <div className="space-y-3 animate-in zoom-in-95 duration-200">
                <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center mx-auto text-lg font-bold">
                  ✓
                </div>
                <h4 className="text-sm font-bold text-emerald-400">Оплату успішно здійснено!</h4>
                <p className="text-xs text-slate-300">Створюємо накладну Нової Пошти...</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
