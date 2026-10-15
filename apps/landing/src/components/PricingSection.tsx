import { Check } from 'lucide-react';

interface PricingSectionProps {
  dashboardUrl?: string;
}

export function PricingSection({ dashboardUrl = 'http://localhost:5174' }: PricingSectionProps) {
  return (
    <section id="pricing" className="py-20 border-t border-slate-800/80">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-xl mx-auto mb-14">
          <span className="text-xs font-bold text-indigo-400 tracking-wider uppercase">
            Прозорі ціни
          </span>
          <h2 className="font-display font-bold text-2xl sm:text-3xl text-white mt-2">
            Почніть безкоштовно вже сьогодні
          </h2>
          <p className="text-xs text-slate-400 mt-2">
            Жодних прихованих відсотків від вашого обігу. Лише проста підписка.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-3xl mx-auto">
          {/* Стартовий план (Freemium) */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="inline-block px-3 py-1 rounded-full bg-slate-800 text-[11px] font-semibold text-slate-300">
                Тестовий старт
              </div>
              <h3 className="font-bold text-xl text-white">Starter</h3>
              <div className="text-3xl font-display font-bold text-white">
                0 грн <span className="text-xs font-sans text-slate-400 font-normal">/ перші 15 замовлень</span>
              </div>
              <p className="text-xs text-slate-400">
                Ідеально, щоб спробувати систему на реальних замовленнях та переконатися в зручності.
              </p>

              <ul className="space-y-2.5 text-xs text-slate-300 pt-2 border-t border-slate-800">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span>15 безкоштовних оплат та авто-ТТН</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span>Повна інтеграція з Monobank</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span>Автоматичне створення ТТН Нової Пошти</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span>Сповіщення клієнта в Direct</span>
                </li>
              </ul>
            </div>

            <a
              href={dashboardUrl}
              className="w-full text-center py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs border border-slate-700 transition-colors"
            >
              Спробувати безкоштовно
            </a>
          </div>

          {/* Про план (Повна автоматизація) */}
          <div className="bg-gradient-to-b from-indigo-950/40 via-slate-900 to-slate-900 border-2 border-indigo-500 rounded-3xl p-6 sm:p-8 flex flex-col justify-between space-y-6 shadow-glow relative">
            <div className="absolute -top-3.5 right-6 bg-gradient-to-r from-indigo-500 to-purple-500 text-white px-3 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider">
              Хіт для магазинів
            </div>

            <div className="space-y-4">
              <div className="inline-block px-3 py-1 rounded-full bg-indigo-500/20 text-[11px] font-semibold text-indigo-300">
                Безліміт
              </div>
              <h3 className="font-bold text-xl text-white">Pro Store</h3>
              <div className="text-3xl font-display font-bold text-white">
                590 грн <span className="text-xs font-sans text-slate-400 font-normal">/ місяць</span>
              </div>
              <p className="text-xs text-slate-400">
                Повний спокій для активних магазинів: безлімітні посилання, ТТН та кілька менеджерів.
              </p>

              <ul className="space-y-2.5 text-xs text-slate-200 pt-2 border-t border-indigo-500/30">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span>
                    <strong>Необмежена</strong> кількість замовлень
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span>Авто-генерація стікерів для термопринтера (PDF)</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span>Пріоритетна підтримка в Telegram 24/7</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span>0% нашої комісії з платежів (тільки ваш банк)</span>
                </li>
              </ul>
            </div>

            <a
              href={dashboardUrl}
              className="w-full text-center py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-lg shadow-indigo-500/30 transition-all active:scale-95"
            >
              Підключити магазин
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
