import React from 'react';

interface FooterProps {
  amountKopiykas: number;
  isSubmitting: boolean;
  onSubmit: () => void;
}

export const Footer: React.FC<FooterProps> = ({ amountKopiykas, isSubmitting, onSubmit }) => {
  const amountUah = Math.round(amountKopiykas / 100);
  const formattedPrice = amountUah.toLocaleString('uk-UA');

  return (
    <footer className="p-4 border-t border-slate-800/90 bg-slate-900/95 sticky bottom-0 z-30">
      <div className="flex items-center justify-between mb-2 px-1">
        <span className="text-xs text-slate-400">Разом до сплати:</span>
        <span className="text-lg font-bold font-display text-white">
          {formattedPrice} <span className="text-xs font-sans text-slate-400">грн</span>
        </span>
      </div>

      <button
        type="button"
        id="payButton"
        disabled={isSubmitting}
        onClick={onSubmit}
        className="tap-highlight-transparent w-full bg-gradient-to-r from-indigo-500 via-indigo-600 to-indigo-700 hover:from-indigo-600 hover:to-indigo-800 text-white font-semibold py-3.5 px-4 rounded-xl shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-75 disabled:cursor-not-allowed"
      >
        {isSubmitting ? (
          <span className="flex items-center gap-2 text-white">
            <svg
              className="animate-spin -ml-1 mr-1 h-4 w-4 text-white inline-block"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            Перехід до Monobank...
          </span>
        ) : (
          <span className="flex items-center gap-2">
            <span>Перейти до оплати {formattedPrice} грн</span>
            <svg className="w-4 h-4 text-indigo-200" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </span>
        )}
      </button>

      <p className="text-[10px] text-center text-slate-500 mt-2">
        Оплата здійснюється на захищеній сторінці Monobank. Натискаючи кнопку, ви погоджуєтесь з{' '}
        <a
          href="https://indirect.biz/terms"
          target="_blank"
          rel="noreferrer"
          className="text-slate-400 underline hover:text-white"
        >
          Умовами використання
        </a>{' '}
        та{' '}
        <a
          href="https://indirect.biz/privacy"
          target="_blank"
          rel="noreferrer"
          className="text-slate-400 underline hover:text-white"
        >
          Політикою конфіденційності
        </a>
      </p>
    </footer>
  );
};
