import { ArrowUpRight, Smartphone, LayoutDashboard, CheckCircle2, Sparkles } from 'lucide-react';

interface InteractiveDemoSectionProps {
  checkoutDemoUrl?: string;
  dashboardDemoUrl?: string;
}

export function InteractiveDemoSection({
  checkoutDemoUrl = 'http://localhost:5173/k9x2w1',
  dashboardDemoUrl = 'http://localhost:5174?demo=true',
}: InteractiveDemoSectionProps) {
  return (
    <section id="demo" className="py-20 border-t border-slate-800/80 relative overflow-hidden bg-slate-900/40">
      {/* М'яка фонова підсвітка */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-indigo-500/10 blur-[120px] pointer-events-none rounded-full"></div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 relative z-10">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-semibold mb-3">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>Інтерактивне тестування наживо</span>
          </div>
          <h2 className="font-display font-bold text-2xl sm:text-4xl text-white tracking-tight">
            Спробуйте продукт перед тим, як реєструватись
          </h2>
          <p className="text-sm text-slate-400 mt-3">
            Помацайте обидві частини системи в дії: як виглядає швидка оплата для вашого покупця та наскільки
            зручно керувати замовленнями в кабінеті продавця.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* ДЕМО 1: Чекаут покупця */}
          <div className="bg-slate-900/80 border border-slate-800 hover:border-indigo-500/50 rounded-3xl p-6 sm:p-8 flex flex-col justify-between space-y-6 transition-all group hover:shadow-glow">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider">
                      Очима клієнта
                    </span>
                    <h3 className="font-bold text-lg text-white">Чекаут замовлення</h3>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-semibold">
                  Без списання коштів
                </span>
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">
                Перейдіть за тестовим посиланням, наче покупець з Instagram. Оберіть місто доставки, знайдіть своє
                відділення чи поштомат Нової Пошти та протестуйте миттєву генерацію ТТН після кліку на оплату.
              </p>

              <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-2">
                <div className="text-[11px] font-semibold text-slate-300">Що можна протестувати:</div>
                <ul className="space-y-1.5 text-xs text-slate-400">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0" />
                    <span>Живий пошук міст України з бази Нової Пошти</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0" />
                    <span>Фільтрація відділень та поштоматів за номером/вулицею</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0" />
                    <span>Симуляція успішної оплати через Monobank з появою номера ТТН</span>
                  </li>
                </ul>
              </div>
            </div>

            <div>
              <a
                href={checkoutDemoUrl}
                target="_blank"
                rel="noreferrer"
                className="w-full py-3.5 px-5 rounded-xl bg-slate-800 hover:bg-indigo-600 text-white font-semibold text-xs border border-slate-700 hover:border-indigo-500 transition-all flex items-center justify-center gap-2 group-hover:scale-[1.01]"
              >
                <span>Відкрити демо чекауту покупця</span>
                <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-white transition-colors" />
              </a>
              <div className="text-center text-[11px] text-slate-500 mt-2">
                Відкриється у новому вікні у форматі мобільного екрана
              </div>
            </div>
          </div>

          {/* ДЕМО 2: Кабінет продавця */}
          <div className="bg-slate-900/80 border border-slate-800 hover:border-indigo-500/50 rounded-3xl p-6 sm:p-8 flex flex-col justify-between space-y-6 transition-all group hover:shadow-glow">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center">
                    <LayoutDashboard className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider">
                      Очима продавця
                    </span>
                    <h3 className="font-bold text-lg text-white">Кабінет керування</h3>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-[11px] font-semibold">
                  Тестовий простір
                </span>
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">
                Погляньте на робоче місце менеджера Instagram-магазину. Створіть рахунок на будь-яку суму в один клік,
                надішліть його в чат та підтвердіть вручну надходження коштів, щоб побачити як формується ТТН.
              </p>

              <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-2">
                <div className="text-[11px] font-semibold text-slate-300">Що можна протестувати:</div>
                <ul className="space-y-1.5 text-xs text-slate-400">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0" />
                    <span>Листування у стилі Instagram Direct із демо-покупцями</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0" />
                    <span>Створення інвойсу за 5 секунд через зручну панель</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0" />
                    <span>Кнопка «Підтвердити вручну» та миттєве оновлення статусу замовлення</span>
                  </li>
                </ul>
              </div>
            </div>

            <div>
              <a
                href={dashboardDemoUrl}
                target="_blank"
                rel="noreferrer"
                className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white font-semibold text-xs shadow-lg shadow-indigo-500/20 transition-all flex items-center justify-center gap-2 group-hover:scale-[1.01]"
              >
                <span>Відкрити демо кабінету продавця</span>
                <ArrowUpRight className="w-4 h-4 text-white" />
              </a>
              <div className="text-center text-[11px] text-slate-500 mt-2">
                Працює як на комп'ютері, так і на смартфоні (PWA)
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
