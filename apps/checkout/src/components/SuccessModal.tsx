import React, { useState } from 'react';

interface SuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  ttnNumber: string;
  customerName: string;
  cityName: string;
  warehouseName: string;
  shopUsername?: string;
}

export const SuccessModal: React.FC<SuccessModalProps> = ({
  isOpen,
  onClose,
  ttnNumber,
  customerName,
  cityName,
  warehouseName,
  shopUsername,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(ttnNumber.replace(/\s+/g, ''));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleClose = () => {
    try {
      window.close();
    } catch {}
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 transition-opacity duration-300">
      <div className="w-full max-w-md bg-slate-900 border-t sm:border border-slate-700/80 rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl space-y-5 animate-in fade-in slide-in-from-bottom duration-300">
        {/* Іконка успіху */}
        <div className="w-16 h-16 rounded-full bg-emerald-500/10 border-2 border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400">
          <svg className="w-8 h-8 animate-bounce" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
          </svg>
        </div>

        <div className="text-center space-y-1">
          <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
            Оплата успішна
          </span>
          <h3 className="text-xl font-bold text-white">Замовлення оформлено!</h3>
          <p className="text-xs text-slate-400">Дякуємо! Накладна Нової Пошти вже створена в системі.</p>
        </div>

        {/* Згенерована ТТН картка */}
        <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400 pb-2 border-b border-slate-700/60">
            <span className="flex items-center gap-1.5 font-medium text-white">
              <span className="w-2 h-2 rounded-full bg-np"></span>
              Експрес-накладна (ТТН)
            </span>
            <span className="text-emerald-400 font-mono">Створено</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="font-mono text-lg font-bold text-white tracking-wider">
              {ttnNumber || '2045 0912 3456 78'}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="p-2 rounded-lg bg-slate-700/80 hover:bg-slate-600 text-slate-300 transition-colors flex items-center gap-1 text-xs"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                />
              </svg>
              <span>{copied ? 'Скопійовано!' : 'Скопіювати'}</span>
            </button>
          </div>

          <div className="text-xs text-slate-400 pt-1 space-y-1">
            <div className="flex justify-between">
              <span>Отримувач:</span>
              <span className="text-white font-medium">{customerName || 'Отримувач'}</span>
            </div>
            <div className="flex justify-between">
              <span>Куди:</span>
              <span className="text-white font-medium truncate max-w-[200px]">
                {cityName ? `${cityName}, ${warehouseName}` : warehouseName || 'Відділення Нової Пошти'}
              </span>
            </div>
          </div>
        </div>

        {/* Повідомлення про відправку в Direct */}
        <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-3 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center flex-shrink-0">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
              />
            </svg>
          </div>
          <p className="text-xs text-indigo-200">
            Цей трек-номер також щойно надіслано вам у <strong className="text-white">Instagram Direct</strong> від
            імені магазину.
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          <div className="bg-indigo-500/10 border border-indigo-500/20 py-2 px-3 rounded-xl flex items-center justify-center gap-2 text-xs text-indigo-300 text-center">
            <span className="text-base text-indigo-400 font-bold shrink-0">↖</span>
            <span>Щоб вийти в чат, натисніть <strong>✕</strong> у верхньому кутку екрана</span>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="w-full bg-slate-800 hover:bg-slate-700 text-white font-medium py-3 rounded-xl transition-colors text-sm border border-slate-700 flex items-center justify-center gap-2"
          >
            <span>Закрити вікно та переглянути чек</span>
          </button>
        </div>
      </div>
    </div>
  );
};
