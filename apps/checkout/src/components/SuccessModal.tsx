import React, { useState } from 'react';

interface SuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  onViewReceipt?: () => void;
  ttnNumber: string;
  customerName: string;
  cityName: string;
  warehouseName: string;
  shopUsername?: string;
  paymentType?: 'FULL' | 'COD';
  advanceAmount?: number; // in UAH
  totalAmount?: number; // in kopiykas
}

export const SuccessModal: React.FC<SuccessModalProps> = ({
  isOpen,
  onClose,
  onViewReceipt,
  ttnNumber,
  customerName,
  cityName,
  warehouseName,
  shopUsername,
  paymentType = 'FULL',
  advanceAmount = 0,
  totalAmount = 0,
}) => {
  const [copied, setCopied] = useState(false);
  const isInstagramBrowser =
    typeof navigator !== 'undefined' &&
    /Instagram|FBAN|FBAV/i.test(navigator.userAgent || '');

  if (!isOpen) return null;

  const totalUah = totalAmount > 0 ? Math.round(totalAmount / 100) : 0;
  const isCod = paymentType === 'COD';
  const hasAdvance = isCod && advanceAmount > 0;
  const codRemainingUah = isCod ? (hasAdvance ? Math.max(0, totalUah - advanceAmount) : totalUah) : 0;

  const handleCopy = () => {
    navigator.clipboard.writeText(ttnNumber.replace(/\s+/g, ''));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleViewReceipt = () => {
    if (onViewReceipt) {
      onViewReceipt();
    } else {
      onClose();
    }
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
            {hasAdvance
              ? 'Аванс успішно сплачено'
              : isCod
                ? 'Замовлення підтверджено'
                : 'Оплата успішна'}
          </span>
          <h3 className="text-xl font-bold text-white">
            {isCod ? 'Замовлення оформлено!' : ttnNumber ? 'Замовлення оформлено!' : 'Замовлення оплачено!'}
          </h3>
          <p className="text-xs text-slate-400">
            {hasAdvance
              ? ttnNumber
                ? 'Дякуємо! Аванс зафіксовано, накладна Нової Пошти вже створена.'
                : 'Дякуємо! Аванс зафіксовано, замовлення передано в обробку.'
              : isCod
                ? ttnNumber
                  ? 'Дякуємо! Оформлено з післяплатою, накладна Нової Пошти вже створена.'
                  : 'Дякуємо! Оформлено з післяплатою, замовлення передано в обробку.'
                : ttnNumber
                  ? 'Дякуємо! Накладна Нової Пошти вже створена в системі.'
                  : 'Дякуємо! Дані доставки зафіксовано, замовлення передано в обробку.'}
          </p>
        </div>

        {/* Картка доставки та ТТН */}
        <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400 pb-2 border-b border-slate-700/60">
            <span className="flex items-center gap-1.5 font-medium text-white">
              <span className="w-2 h-2 rounded-full bg-np"></span>
              {ttnNumber ? 'Експрес-накладна (ТТН)' : 'Доставка Новою Поштою'}
            </span>
            <span className={ttnNumber ? 'text-emerald-400 font-mono' : 'text-amber-400 font-medium'}>
              {ttnNumber ? 'Створено' : 'Очікує відправки'}
            </span>
          </div>

          {ttnNumber ? (
            <div className="flex items-center justify-between">
              <span className="font-mono text-lg font-bold text-white tracking-wider">
                {ttnNumber}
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
          ) : (
            <p className="text-xs text-slate-300 py-0.5">
              Дані доставки зафіксовано. Продавець надішле номер накладної після відправки замовлення.
            </p>
          )}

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
            {isCod && (
              <div className="flex justify-between pt-1 border-t border-slate-700/40 text-[11px]">
                <span>Умови оплати:</span>
                <span className="text-indigo-300 font-medium">
                  {hasAdvance
                    ? `Сплачено аванс ${advanceAmount} грн • ${codRemainingUah} грн при отриманні`
                    : `Оплата при отриманні (${totalUah} грн)`}
                </span>
              </div>
            )}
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
            {hasAdvance ? (
              <>
                Чек про сплату авансу та трек-номер ТТН також щойно надіслано вам у <strong className="text-white">Instagram Direct</strong>.
              </>
            ) : isCod ? (
              <>
                Деталі доставки та трек-номер ТТН щойно надіслано вам у <strong className="text-white">Instagram Direct</strong>.
              </>
            ) : ttnNumber ? (
              <>
                Цей трек-номер також щойно надіслано вам у <strong className="text-white">Instagram Direct</strong> від імені магазину.
              </>
            ) : (
              <>
                Підтвердження оплати та деталі замовлення надіслано вам у <strong className="text-white">Instagram Direct</strong> від імені магазину.
              </>
            )}
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          {isInstagramBrowser ? (
            <>
              <div className="bg-indigo-500/10 border border-indigo-500/20 py-2 px-3 rounded-xl flex items-center justify-center gap-2 text-xs text-indigo-300 text-center">
                <span className="text-base text-indigo-400 font-bold shrink-0">↖</span>
                <span>Щоб вийти в чат, натисніть <strong>✕</strong> у верхньому кутку екрана</span>
              </div>

              <button
                type="button"
                onClick={handleViewReceipt}
                className="w-full bg-slate-800 hover:bg-slate-700 text-white font-medium py-3 rounded-xl transition-colors text-sm border border-slate-700 flex items-center justify-center gap-2"
              >
                <span>Переглянути деталі чека</span>
              </button>
            </>
          ) : (
            <>
              <a
                href={
                  shopUsername
                    ? `https://ig.me/m/${shopUsername.replace(/^@/, '')}`
                    : 'instagram://direct-inbox'
                }
                className="w-full bg-gradient-to-r from-pink-500 via-purple-600 to-indigo-600 hover:from-pink-600 hover:via-purple-700 hover:to-indigo-700 text-white font-medium py-3 rounded-xl transition-all shadow-lg shadow-purple-500/20 text-sm flex items-center justify-center gap-2 text-center"
              >
                <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                </svg>
                <span>Повернутися в додаток Instagram</span>
              </a>

              <button
                type="button"
                onClick={handleViewReceipt}
                className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium py-2.5 rounded-xl transition-colors text-xs border border-slate-700/80 flex items-center justify-center gap-2"
              >
                <span>Переглянути деталі чека</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
