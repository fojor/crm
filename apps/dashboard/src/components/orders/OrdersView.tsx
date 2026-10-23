import React from 'react';
import { Order, OrderStatusFilter } from '../../types';
import { NovaPoshtaIcon } from '../Icons';

interface OrdersViewProps {
  orders: Order[];
  currentFilter: OrderStatusFilter;
  onFilterChange: (filter: OrderStatusFilter) => void;
  totalPaidAmount: number;
  paidCount: number;
  draftCount: number;
  totalCount: number;
  onCopyText: (text: string) => void;
  onPrintMarking: (ttn: string) => void;
}

export const OrdersView: React.FC<OrdersViewProps> = ({
  orders,
  currentFilter,
  onFilterChange,
  totalPaidAmount,
  paidCount,
  draftCount,
  totalCount,
  onCopyText,
  onPrintMarking,
}) => {
  return (
    <section className="flex-1 flex flex-col h-full bg-slate-950 p-4 md:p-6 overflow-y-auto space-y-5">
      {/* Заголовок та статистика */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-bold text-lg text-white">Журнал замовлень</h1>
          <p className="text-xs text-slate-400">Всі рахунки, оплати та згенеровані ТТН Нової Пошти</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400">
            Всього:{' '}
            <strong className="text-white font-display text-sm font-bold">
              {totalPaidAmount.toLocaleString('uk-UA')} грн
            </strong>
          </span>
        </div>
      </div>

      {/* Фільтри замовлень */}
      <div className="flex items-center gap-2 pb-1 text-xs">
        <button
          type="button"
          onClick={() => onFilterChange('ALL')}
          className={`px-3 py-1.5 rounded-xl font-medium transition-all ${
            currentFilter === 'ALL'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-900 border border-slate-800 text-slate-300 hover:bg-slate-800'
          }`}
        >
          Всі ({totalCount})
        </button>
        <button
          type="button"
          onClick={() => onFilterChange('PAID')}
          className={`px-3 py-1.5 rounded-xl font-medium transition-all ${
            currentFilter === 'PAID'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-900 border border-slate-800 text-slate-300 hover:bg-slate-800'
          }`}
        >
          Оплачено / ТТН ({paidCount})
        </button>
        <button
          type="button"
          onClick={() => onFilterChange('DRAFT')}
          className={`px-3 py-1.5 rounded-xl font-medium transition-all ${
            currentFilter === 'DRAFT'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-900 border border-slate-800 text-slate-300 hover:bg-slate-800'
          }`}
        >
          Очікує оплати ({draftCount})
        </button>
      </div>

      {/* Список карток замовлень */}
      <div className="space-y-3">
        {orders.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500 rounded-2xl bg-slate-900/40 border border-slate-800">
            Замовлень у цій категорії немає
          </div>
        ) : (
          orders.map((order) => {
            const isPaid = order.status === 'PAID';
            return (
              <div
                key={order.id}
                className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 hover:border-slate-700/80 transition-all space-y-3 shadow-sm"
              >
                {/* Верхній рядок: ID, дата, статус */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-white bg-slate-800 px-2 py-0.5 rounded-lg border border-slate-700">
                      #{order.id}
                    </span>
                    <span className="text-xs text-slate-400">• {order.date}</span>
                  </div>
                  <div>
                    {isPaid ? (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>{' '}
                        {order.paymentType === 'COD'
                          ? order.advanceAmount && order.advanceAmount > 0
                            ? `Аванс ${Math.round(order.advanceAmount / 100)} грн • Післяплата ${Math.round((order.codAmount || 0) / 100)} грн${order.ttn ? ' • ТТН готова' : ''}`
                            : `Післяплата ${order.amount} грн${order.ttn ? ' • ТТН готова' : ''}`
                          : order.ttn
                            ? 'Оплачено • ТТН готова'
                            : 'Оплачено'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span> Очікує оплати
                      </span>
                    )}
                  </div>
                </div>

                {/* Основний блок товару та покупця */}
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
                  <div>
                    <h3 className="font-bold text-sm text-white">{order.item}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Отримувач: <strong className="text-slate-200">{order.customerName}</strong> ({order.customerPhone})
                    </p>
                    <p className="text-xs text-slate-400">
                      Куди: {order.city}, {order.warehouse}
                    </p>
                  </div>
                  <div className="text-left sm:text-right flex-shrink-0">
                    <div className="text-lg font-display font-bold text-white">
                      {order.amount}{' '}
                      <span className="text-xs font-sans text-slate-400">грн</span>
                    </div>
                    {order.paymentType === 'COD' && order.advanceAmount && order.advanceAmount > 0 ? (
                      <div className="text-[11px] text-slate-400">
                        Аванс: <span className="text-emerald-400 font-medium">{Math.round(order.advanceAmount / 100)} грн</span>
                        {' • '}
                        Післяплата: <span className="text-indigo-300 font-medium">{Math.round((order.codAmount || 0) / 100)} грн</span>
                      </div>
                    ) : order.paymentType === 'COD' ? (
                      <div className="text-[11px] text-indigo-300 font-medium">
                        100% післяплата
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Нижня плашка ТТН або статус оплати / посилання на чекаут */}
                {isPaid && order.ttn ? (
                  <div className="pt-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80 text-xs">
                    <div className="flex items-center gap-2">
                      <NovaPoshtaIcon className="w-3.5 h-3.5 text-np shrink-0" />
                      <span className="text-slate-400">ТТН Нової Пошти:</span>
                      <span className="font-mono font-bold text-white">{order.ttn}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {order.fiscalReceiptUrl ? (
                        <a
                          href={order.fiscalReceiptUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 text-[11px] font-medium border border-emerald-500/30 transition-colors inline-flex items-center gap-1"
                          title="Відкрити електронний фіскальний чек"
                        >
                          <span>🧾 Чек</span>
                        </a>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => onCopyText(order.ttn!)}
                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] transition-colors"
                      >
                        Копіювати
                      </button>
                      <button
                        type="button"
                        onClick={() => onPrintMarking(order.ttn!)}
                        className="px-2 py-1 rounded-lg bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-300 text-[11px] font-medium border border-indigo-500/30 transition-colors"
                      >
                        Друк маркування
                      </button>
                    </div>
                  </div>
                ) : isPaid ? (
                  <div className="pt-2 flex items-center justify-between gap-2 bg-emerald-950/40 p-2.5 rounded-xl border border-emerald-500/25 text-xs text-emerald-300">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                      <span>Оплату отримано через Monobank (без створення ТТН)</span>
                    </div>
                    {order.fiscalReceiptUrl ? (
                      <a
                        href={order.fiscalReceiptUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2 py-1 rounded-lg bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-300 text-[11px] font-medium border border-emerald-500/30 transition-colors"
                      >
                        🧾 Відкрити чек
                      </a>
                    ) : null}
                  </div>
                ) : (
                  <div className="pt-1 flex items-center justify-between text-xs text-slate-500">
                    <span className="truncate">Посилання для клієнта: pay.indirect.biz/{order.id}</span>
                    <button
                      type="button"
                      onClick={() => onCopyText(`pay.indirect.biz/${order.id}`)}
                      className="text-indigo-400 hover:underline shrink-0 ml-2"
                    >
                      Скопіювати лінк
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};
