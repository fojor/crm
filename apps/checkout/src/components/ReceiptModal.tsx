import React, { useState } from 'react';
import {
  X,
  Printer,
  Copy,
  Check,
  ExternalLink,
  MessageCircle,
  FileText,
  CreditCard,
  Truck,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderId: string;
  orderAmount: number; // in kopiykas or UAH
  orderDescription: string;
  ttnNumber: string;
  customerName: string;
  customerPhone?: string;
  cityName?: string;
  warehouseName?: string;
  shopName?: string;
  shopUsername?: string;
  paymentType?: 'FULL' | 'COD';
  advanceAmount?: number; // in UAH
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  isOpen,
  onClose,
  orderId,
  orderAmount,
  orderDescription,
  ttnNumber,
  customerName,
  customerPhone,
  cityName,
  warehouseName,
  shopName,
  shopUsername,
  paymentType = 'FULL',
  advanceAmount = 0,
}) => {
  const [activeTab, setActiveTab] = useState<'receipt' | 'direct'>('receipt');
  const [copiedTtn, setCopiedTtn] = useState(false);
  const [copiedReceiptId, setCopiedReceiptId] = useState(false);

  if (!isOpen) return null;

  // Форматування суми
  const amountUah = orderAmount > 10000 ? Math.round(orderAmount / 100) : orderAmount;
  const formattedAmount = amountUah.toLocaleString('uk-UA');
  const cleanTtn = ttnNumber ? ttnNumber.replace(/\s+/g, '') : '20450912345678';
  const receiptId = `MB-${(orderId || 'k9x2w1').toUpperCase()}-${Date.now().toString().slice(-6)}`;

  const isCod = paymentType === 'COD';
  const hasAdvance = isCod && advanceAmount > 0;
  const codRemainingUah = isCod ? (hasAdvance ? Math.max(0, amountUah - advanceAmount) : amountUah) : 0;

  // Дата чека
  const now = new Date();
  const dateStr = now.toLocaleDateString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timeStr = now.toLocaleTimeString('uk-UA', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const handleCopyTtn = () => {
    navigator.clipboard.writeText(cleanTtn);
    setCopiedTtn(true);
    setTimeout(() => setCopiedTtn(false), 2000);
  };

  const handleCopyReceiptId = () => {
    navigator.clipboard.writeText(receiptId);
    setCopiedReceiptId(true);
    setTimeout(() => setCopiedReceiptId(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto transition-opacity duration-300">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[94vh] animate-in fade-in zoom-in-95 duration-200">
        {/* Заголовок модального вікна */}
        <div className="px-5 py-3.5 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
            <h3 className="text-sm font-bold text-white tracking-wide">
              Демонстрація чека замовлення
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
            title="Закрити"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Перемикач вкладок: Електронний чек vs Повідомлення в Direct */}
        <div className="p-3 bg-slate-900/90 border-b border-slate-800/80 shrink-0">
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950 rounded-2xl border border-slate-800/80 text-xs font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('receipt')}
              className={`py-2 px-3 rounded-xl flex items-center justify-center gap-1.5 transition-all ${
                activeTab === 'receipt'
                  ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Електронний чек</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('direct')}
              className={`py-2 px-3 rounded-xl flex items-center justify-center gap-1.5 transition-all ${
                activeTab === 'direct'
                  ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Вигляд у Direct</span>
            </button>
          </div>
        </div>

        {/* Контент модального вікна зі скролом */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
          {activeTab === 'receipt' ? (
            /* Вкладка 1: Електронний чек / квитанція Monobank */
            <div className="space-y-4">
              {/* Білий/світлий фіскальний чековий контейнер для максимальної автентичності */}
              <div className="bg-slate-50 text-slate-900 rounded-2xl p-5 shadow-lg border border-slate-200 relative overflow-hidden font-sans print:shadow-none print:border-none">
                {/* Зубчаста стрічка зверху */}
                <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500"></div>

                {/* Шапка чека */}
                <div className="text-center pb-3 border-b border-dashed border-slate-300 space-y-1">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-bold uppercase tracking-wider mb-1">
                    <span>mono</span>
                    <span>•</span>
                    <span>Еквайринг</span>
                  </div>
                  <h4 className="font-bold text-sm text-slate-900">
                    {shopName || '@linen_mood.ua'}
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    ФОП Коваленко Олена Вікторівна • ІПН 3284910294
                  </p>
                  <p className="text-[10px] text-slate-400 font-mono">
                    АТ «УНІВЕРСАЛ БАНК» • Ліцензія НБУ №92
                  </p>
                </div>

                {/* Мета-дані транзакції */}
                <div className="py-2.5 border-b border-dashed border-slate-300 text-[11px] space-y-1 text-slate-600 font-mono">
                  <div className="flex justify-between items-center">
                    <span>Номер чека:</span>
                    <button
                      type="button"
                      onClick={handleCopyReceiptId}
                      className="font-bold text-slate-800 hover:text-indigo-600 flex items-center gap-1"
                      title="Скопіювати"
                    >
                      <span>{receiptId}</span>
                      {copiedReceiptId ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3 text-slate-400" />
                      )}
                    </button>
                  </div>
                  <div className="flex justify-between">
                    <span>Дата та час:</span>
                    <span className="text-slate-800 font-semibold">{dateStr} {timeStr}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Термінал / Шлюз:</span>
                    <span className="text-slate-800">MB-ACQ-9941</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Метод оплати:</span>
                    <span className="text-slate-800 font-semibold">
                      {isCod
                        ? hasAdvance
                          ? 'Аванс онлайн + Післяплата НП'
                          : 'Післяплата (готівка/картка у відділенні)'
                        : 'Apple Pay / Mastercard •••• 4441'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Код авторизації:</span>
                    <span className="text-slate-800">849102</span>
                  </div>
                  <div className="flex justify-between items-center pt-0.5">
                    <span>Статус оплати:</span>
                    <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      isCod && !hasAdvance
                        ? 'text-amber-700 bg-amber-100'
                        : 'text-emerald-700 bg-emerald-100'
                    }`}>
                      <CheckCircle2 className="w-3 h-3" />
                      {hasAdvance ? 'АВАНС СПЛАЧЕНО' : isCod ? 'ПІСЛЯПЛАТА' : 'СПЛАЧЕНО'}
                    </span>
                  </div>
                </div>

                {/* Товарні позиції */}
                <div className="py-3 border-b border-dashed border-slate-300 space-y-2 text-xs">
                  <div className="flex justify-between font-bold text-slate-900">
                    <span>Товар</span>
                    <span>Сума</span>
                  </div>
                  <div className="flex justify-between items-start text-slate-700 text-[11px]">
                    <div className="pr-4">
                      <p className="font-medium text-slate-900">{orderDescription || 'Лляна сорочка Oversize (Беж, L)'}</p>
                      <p className="text-[10px] text-slate-500">1 шт. × {formattedAmount} ₴</p>
                    </div>
                    <span className="font-semibold text-slate-900 shrink-0">{formattedAmount} ₴</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-500 pt-1">
                    <span>ПДВ (0%):</span>
                    <span>0.00 ₴</span>
                  </div>
                </div>

                {/* Загальний підсумок */}
                <div className="py-3 border-b border-dashed border-slate-300 space-y-1">
                  <div className="flex justify-between items-baseline">
                    <span className="font-bold text-sm text-slate-900 uppercase">
                      {isCod && !hasAdvance ? 'До сплати у відділенні:' : 'Разом:'}
                    </span>
                    <div className="text-right">
                      <span className="font-bold text-lg text-slate-900">{formattedAmount} ₴</span>
                      <span className="block text-[10px] text-slate-500 font-medium">
                        {isCod
                          ? hasAdvance
                            ? `Сплачено аванс: ${advanceAmount.toLocaleString('uk-UA')} ₴`
                            : 'Оплата при отриманні'
                          : 'Безготівковий розрахунок'}
                      </span>
                    </div>
                  </div>
                  {hasAdvance && (
                    <div className="flex justify-between text-[11px] font-semibold text-indigo-700 pt-1 border-t border-slate-200">
                      <span>Накладений платіж НП:</span>
                      <span>{codRemainingUah.toLocaleString('uk-UA')} ₴</span>
                    </div>
                  )}
                </div>

                {/* Блок доставки Нової Пошти */}
                <div className="pt-3 text-[11px] space-y-1.5 text-slate-700">
                  <div className="flex items-center justify-between pb-1">
                    <span className="font-bold text-slate-900 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#DA291C]"></span>
                      Нова Пошта (ТТН):
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyTtn}
                      className="font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-lg flex items-center gap-1 hover:bg-indigo-100"
                    >
                      <span>{ttnNumber || cleanTtn}</span>
                      {copiedTtn ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 text-slate-500" />}
                    </button>
                  </div>
                  <div className="text-[10px] text-slate-600 space-y-0.5 bg-slate-100/80 p-2 rounded-xl">
                    <p><strong className="text-slate-800">Отримувач:</strong> {customerName || 'Коваль Олена'} {customerPhone ? `(${customerPhone})` : ''}</p>
                    <p><strong className="text-slate-800">Куди:</strong> {cityName ? `${cityName}, ` : ''}{warehouseName || 'Відділення №1'}</p>
                  </div>
                </div>

                {/* Штрихкод імітація */}
                <div className="mt-4 pt-3 border-t border-dashed border-slate-300 text-center space-y-1">
                  <div className="flex justify-center items-center h-8 gap-[2px] opacity-80">
                    {/* Стилізація штрих-коду */}
                    {[2, 1, 3, 1, 2, 4, 1, 3, 2, 1, 4, 2, 1, 3, 1, 2, 3, 1, 4, 2, 1, 3, 2, 1].map((w, idx) => (
                      <div
                        key={idx}
                        className="bg-slate-900 h-full rounded-[0.5px]"
                        style={{ width: `${w * 1.5}px` }}
                      />
                    ))}
                  </div>
                  <p className="text-[9px] font-mono text-slate-400 tracking-widest">{cleanTtn}</p>
                  <p className="text-[9px] text-slate-400">Електронний фіскальний документ сформовано автоматично</p>
                  <div className="pt-2 flex justify-between items-center text-[10px] text-slate-600 border-t border-dashed border-slate-300">
                    <span className="font-medium text-emerald-800 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                      ПРРО Checkbox (ДПС)
                    </span>
                    <a
                      href={`https://checkbox.ua/check/cb_${(orderId || 'k9x2w1').toLowerCase()}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-indigo-700 hover:text-indigo-900 hover:underline flex items-center gap-0.5"
                    >
                      <span>Перевірити чек онлайн ↗</span>
                    </a>
                  </div>
                </div>
              </div>

              {/* Інформаційна плашка */}
              <div className="p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-start gap-2.5 text-xs text-indigo-200">
                <ShieldCheck className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                <p className="text-[11px] leading-relaxed">
                  Чек та накладна сформовані в системі CRM одразу після сигналу успішної оплати від Monobank Acquiring.
                </p>
              </div>
            </div>
          ) : (
            /* Вкладка 2: Демонстрація вигляду повідомлення в Instagram Direct */
            <div className="space-y-4">
              <div className="text-xs text-slate-400">
                Ось як виглядає автоматичне повідомлення, яке покупець отримує в <strong>Instagram Direct</strong> за лічені секунди після натискання «Сплатити» в банку:
              </div>

              {/* Instagram Direct Mock Card */}
              <div className="bg-slate-950 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
                {/* Instagram Direct Header */}
                <div className="px-4 py-3 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600 p-[1.5px]">
                      <div className="w-full h-full bg-slate-900 rounded-full flex items-center justify-center text-xs font-bold text-white overflow-hidden">
                        LM
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center gap-1 font-bold text-xs text-white">
                        <span>{shopUsername || 'linen_mood.ua'}</span>
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
                      </div>
                      <span className="text-[10px] text-slate-400">В мережі • Instagram Direct</span>
                    </div>
                  </div>
                  <span className="text-[10px] bg-indigo-500/20 text-indigo-300 font-semibold px-2 py-0.5 rounded-full">
                    Бот CRM
                  </span>
                </div>

                {/* Чат-зона повідомлень */}
                <div className="p-4 space-y-3 font-sans text-xs">
                  {/* Повідомлення від покупця (передісторія) */}
                  <div className="max-w-[80%] bg-slate-800 text-slate-200 p-2.5 rounded-2xl rounded-bl-none text-[11px]">
                    {hasAdvance
                      ? 'Оплатила аванс через Monobank та вказала доставку!'
                      : isCod
                        ? 'Оформила доставку з післяплатою!'
                        : 'Оплатила через Monobank та вказала доставку!'}
                  </div>

                  {/* Автоматичне повідомлення від магазину ( Indirect CRM ) */}
                  <div className="max-w-[90%] ml-auto bg-gradient-to-br from-indigo-600 to-indigo-700 text-white p-3.5 rounded-2xl rounded-br-none space-y-2.5 shadow-md">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-100">
                      <span>🎉</span>
                      <span>Дякуємо за замовлення!</span>
                    </div>

                    <div className="space-y-1.5 text-[11px] leading-relaxed text-indigo-50">
                      {hasAdvance ? (
                        <p>
                          💳 Отримано аванс <strong className="text-white font-bold">{advanceAmount.toLocaleString('uk-UA')} грн</strong> через <strong>Monobank</strong>. Залишок <strong className="text-white font-bold">{codRemainingUah.toLocaleString('uk-UA')} грн</strong> — до сплати при отриманні.
                        </p>
                      ) : isCod ? (
                        <p>
                          📦 Ваше замовлення прийнято з післяплатою. Сума до сплати при отриманні: <strong className="text-white font-bold">{formattedAmount} грн</strong>.
                        </p>
                      ) : (
                        <p>
                          💳 Оплату <strong className="text-white font-bold">{formattedAmount} грн</strong> успішно отримано через <strong>Monobank</strong>.
                        </p>
                      )}
                      <div className="p-2 rounded-xl bg-slate-950/40 border border-indigo-400/30 space-y-1">
                        <div className="flex justify-between items-center">
                          <span className="text-indigo-200 text-[10px]">ТТН Нової Пошти:</span>
                          <span className="font-mono font-bold text-white text-xs">{ttnNumber || cleanTtn}</span>
                        </div>
                        <div className="flex justify-between items-center text-[10px] pt-0.5 border-t border-indigo-500/20">
                          <span className="text-indigo-200">Електронний чек:</span>
                          <span className="text-emerald-300 font-mono text-[10px] font-semibold">checkbox.ua/check/cb_{(orderId || 'k9x2w1').toLowerCase()}</span>
                        </div>
                        <div className="text-[10px] text-indigo-200">
                          Куди: {cityName ? `${cityName}, ` : ''}{warehouseName || 'Відділення №1'}
                        </div>
                      </div>
                      <p className="text-[11px] pt-0.5">
                        📦 Ми вже формуємо посилку та передамо її на відправку. Відстежити статус доставки можна у додатку Нової Пошти.
                      </p>
                    </div>

                    <div className="pt-1 flex items-center justify-between text-[9px] text-indigo-200/80 border-t border-indigo-500/30">
                      <span>Чек № {orderId || 'k9x2w1'}</span>
                      <span>Щойно • Надіслано автоматично</span>
                    </div>
                  </div>
                </div>

                {/* Нижня плашка швидкості */}
                <div className="p-3 bg-slate-900 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400">
                  <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Час реакції бота: ~0.3 секунди</span>
                  </span>
                  <span>Без участі менеджера</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Футер дій */}
        <div className="p-4 bg-slate-950/90 border-t border-slate-800 shrink-0 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold py-2.5 px-3 rounded-xl transition-colors text-xs border border-slate-700 flex items-center justify-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Друк / PDF чека</span>
            </button>

            <a
              href={`https://novaposhta.ua/tracking/?cargo_number=${cleanTtn}`}
              target="_blank"
              rel="noreferrer"
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-2.5 px-3 rounded-xl transition-all shadow-md shadow-indigo-600/20 text-xs flex items-center justify-center gap-1.5"
            >
              <Truck className="w-3.5 h-3.5" />
              <span>Трекінг НП ↗</span>
            </a>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white py-2 rounded-xl transition-colors text-xs font-medium"
          >
            Закрити демонстрацію
          </button>
        </div>
      </div>
    </div>
  );
};
