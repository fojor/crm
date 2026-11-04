import { Check, Sparkles, ArrowRight, ShieldCheck, Clock } from 'lucide-react';

interface PricingSectionProps {
  dashboardUrl?: string;
  onOpenProWaitlist?: () => void;
}

export function PricingSection({
  dashboardUrl = 'http://localhost:5174',
  onOpenProWaitlist,
}: PricingSectionProps) {
  return (
    <section id="pricing" className="py-20 border-t border-slate-800/80">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-xl mx-auto mb-14">
          <span className="text-xs font-bold text-indigo-400 tracking-wider uppercase">
            Чесні та прозорі тарифи
          </span>
          <h2 className="font-bold text-2xl sm:text-3xl text-white mt-2">
            Почніть безкоштовно вже сьогодні
          </h2>
          <p className="text-xs text-slate-400 mt-2">
            Жодних прихованих відсотків від обігу чи обов'язкових підписок. Ми ростемо разом з вами.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto items-stretch">
          {/* Стартовий план (Starter - Freemium) */}
          <div className="bg-slate-900/60 border border-slate-800 hover:border-slate-700 rounded-3xl p-6 sm:p-8 flex flex-col justify-between space-y-6 transition-all relative">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-block px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-semibold text-emerald-400">
                  🌱 Безкоштовний старт
                </span>
                <span className="text-[11px] font-semibold text-amber-400 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Відкритий бета-тест</span>
                </span>
              </div>

              <div>
                <h3 className="font-bold text-xl text-white">Starter</h3>
                <div className="text-3xl font-bold text-white mt-1">
                  0 грн <span className="text-xs font-sans text-slate-400 font-normal">/ назавжди</span>
                </div>
                <div className="text-[11px] text-emerald-400 font-medium mt-1">
                  Жодної банківської картки чи прихованих платежів
                </div>
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">
                Ідеально для початківців та невеликих магазинів. Працюйте без обмежень зараз та залишайтеся на безкоштовному тарифі завжди.
              </p>

              {/* Акційний банер бети */}
              <div className="p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-xs text-indigo-200">
                <div className="font-bold text-white flex items-center gap-1.5">
                  <span>🔥</span>
                  <span>Необмежені замовлення під час бети</span>
                </div>
                <p className="text-[11px] text-indigo-300/90 mt-1">
                  Після завершення тестування — <strong className="text-white">50 замовлень щомісяця безкоштовно назавжди</strong>.
                </p>
              </div>

              <ul className="space-y-2.5 text-xs text-slate-300 pt-2 border-t border-slate-800">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span>Швидке виставлення рахунку в Direct в 1 клік</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span>Ультралегкий чекаут (Банківська картка, Apple Pay, Google Pay)</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span>Автоматичне створення ТТН Нової Пошти</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span>Миттєва відправка трек-номера покупцю в Direct</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span>Реєстр замовлень та статусів оплат у реальному часі</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span>0% нашої комісії з оплат (тільки стандартний тариф вашого банку)</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span>Авто-фіскалізація продажів та повернень через Checkbox</span>
                </li>
              </ul>
            </div>

            <div className="pt-4">
              <a
                href={dashboardUrl}
                className="w-full text-center py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs border border-slate-700 transition-all flex items-center justify-center gap-1.5"
              >
                <span>Почати безкоштовно</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Про план (Pro + AI Autopilot - В розробці) */}
          <div className="bg-gradient-to-b from-indigo-950/40 via-slate-900 to-slate-900 border-2 border-indigo-500/80 rounded-3xl p-6 sm:p-8 flex flex-col justify-between shadow-glow relative">
            <div className="absolute -top-3.5 right-6 bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 px-3 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider shadow-md">
              В розробці
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-block px-3 py-1 rounded-full bg-indigo-500/20 text-[11px] font-semibold text-indigo-300">
                  🚀 Максимальна автоматизація
                </span>
                {/* <span className="text-[11px] font-bold text-indigo-400">
                  Скоро реліз
                </span> */}
              </div>

              <div>
                <h3 className="font-bold text-xl text-white flex items-center gap-2">
                  <span>Pro</span>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    + AI Sales
                  </span>
                </h3>
                <div className="text-3xl font-bold text-white mt-1">
                  Довічна знижка -50%
                </div>
                <div className="text-[11px] text-indigo-300/80 mt-1">
                  для перших учасників списку очікування
                </div>
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">
                Повний автопілот для зростаючих брендів: розумний ШІ-продавець відповідає за вас і закриває продажі в Direct 24/7.
              </p>

              <ul className="space-y-3 text-xs text-slate-200 pt-2 border-t border-indigo-500/30">
                <li className="flex items-start gap-2.5">
                  <span className="text-emerald-400 font-bold mt-0.5">✓</span>
                  <div>
                    Включені усі опції тарифу <strong>Starter</strong>
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-emerald-400 font-bold mt-0.5">✓</span>
                  <div>
                    <strong className="text-white">Необмежена</strong> кількість замовлень щомісяця
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-amber-300">🤖 Режим «ШІ-Автопілот 24/7»:</strong> штучний інтелект консультує клієнтів у чаті, відповідає на типові питання та сам формує лінки на оплату
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-emerald-400 font-bold mt-0.5">✓</span>
                  <div>
                    <strong className="text-white">Підключення Google Таблиць і Google Документів:</strong> таблиця із залишками товарів та документи з умовами доставки, оплати, повернення, розмірними сітками тощо — щоб бот автономно відповідав на поширені запитання
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-emerald-400 font-bold mt-0.5">✓</span>
                  <div>
                    <strong className="text-white">Масовий друк термостікерів (100×40 PDF)</strong> в 1 клік для Нової Пошти
                  </div>
                </li>
              </ul>
            </div>

            <div className="pt-4">
              <button
                type="button"
                onClick={onOpenProWaitlist}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-xs shadow-lg shadow-indigo-500/30 transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>Повідомити про запуск ШІ зі знижкою</span>
              </button>
            </div>
          </div>
        </div>

        {/* Гарантія та пояснення безкоштовного тарифу */}
        <div className="mt-12 max-w-2xl mx-auto p-5 rounded-2xl bg-slate-900/40 border border-slate-800 text-center space-y-2">
          <div className="text-xs font-bold text-white flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Чи доведеться мені платити після завершення бета-тесту?</span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed max-w-xl mx-auto">
            <strong className="text-white">Ні!</strong> Якщо ваш магазин робить до 30 замовлень на місяць — ви можете залишатись на тарифі Starter безкоштовно без будь-яких оплат. Платний тариф Pro розробляється для тих, кому потрібен повний безліміт або ШІ-Автопілот.
          </p>
        </div>
      </div>
    </section>
  );
}
