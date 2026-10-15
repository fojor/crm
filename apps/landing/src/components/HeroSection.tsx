import { ArrowRight, Check, Play, Smartphone, LayoutDashboard } from 'lucide-react';

interface HeroSectionProps {
  dashboardUrl?: string;
  checkoutDemoUrl?: string;
  dashboardDemoUrl?: string;
}

export function HeroSection({
  dashboardUrl = 'http://localhost:5174',
  checkoutDemoUrl = 'http://localhost:5173/k9x2w1',
  dashboardDemoUrl = 'http://localhost:5174?demo=true',
}: HeroSectionProps) {
  return (
    <section className="relative pt-12 pb-20 md:pt-20 md:pb-32 px-4 sm:px-6 max-w-6xl mx-auto flex flex-col items-center text-center">
      {/* Бейдж з актуальною фічею */}
      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-semibold mb-6 animate-pulse">
        <span className="w-2 h-2 rounded-full bg-indigo-400"></span>
        Автоматична інтеграція з Monobank та Новою Поштою
      </div>

      {/* Заголовок */}
      <h1 className="font-display font-extrabold text-3xl sm:text-5xl md:text-6xl tracking-tight text-white max-w-4xl leading-[1.15]">
        Забудьте про IBAN у Direct. <br />
        <span className="text-brand-gradient">Продавайте в 1 клік</span> з авто-генерацією ТТН.
      </h1>

      {/* Підзаголовок */}
      <p className="mt-6 text-sm sm:text-base md:text-lg text-slate-400 max-w-2xl leading-relaxed">
        Створюйте платіжні посилання прямо під час спілкування з клієнтом в Instagram.
        Покупець вказує відділення й платить через Apple Pay, а система створює накладну Нової Пошти за вас.
      </p>

      {/* Головні кнопки дії */}
      <div className="mt-8 flex flex-col sm:flex-row items-center gap-3.5 w-full sm:w-auto">
        <a
          href={dashboardUrl}
          className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-gradient-to-r from-indigo-500 via-indigo-600 to-indigo-700 hover:from-indigo-600 hover:to-indigo-800 text-white font-bold text-sm shadow-xl shadow-indigo-500/25 active:scale-95 transition-all flex items-center justify-center gap-2"
        >
          <span>Почати роботу (15 замовлень безкоштовно)</span>
          <ArrowRight className="w-4 h-4" />
        </a>
        <a
          href="#demo"
          className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-indigo-500/60 hover:bg-slate-800 text-slate-300 hover:text-white font-semibold text-sm transition-all flex items-center justify-center gap-2"
        >
          <Play className="w-3.5 h-3.5 fill-indigo-400 text-indigo-400" />
          <span>Спробувати живе демо</span>
        </a>
      </div>

      {/* Швидкі посилання на демо */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-xs text-slate-400">
        <span className="text-slate-500">Спробуйте наживо:</span>
        <a
          href={checkoutDemoUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-indigo-400 hover:text-indigo-300 font-medium underline underline-offset-4 transition-colors"
        >
          <Smartphone className="w-3 h-3" />
          <span>Демо чекауту</span>
        </a>
        <span className="text-slate-600">•</span>
        <a
          href={dashboardDemoUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-indigo-400 hover:text-indigo-300 font-medium underline underline-offset-4 transition-colors"
        >
          <LayoutDashboard className="w-3 h-3" />
          <span>Демо кабінету</span>
        </a>
      </div>

      {/* Довіра / Соціальний доказ */}
      <div className="mt-6 flex items-center gap-6 text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-400" />
          <span>Без встановлення важких програм</span>
        </div>
        <div className="flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-400" />
          <span>Підключення за 5 хвилин</span>
        </div>
      </div>

      {/* ІНТЕРАКТИВНИЙ МОКАП (UI SHOWCASE) */}
      <div className="mt-14 w-full max-w-4xl p-2.5 sm:p-4 rounded-3xl bg-gradient-to-b from-slate-800/60 to-slate-900/40 border border-slate-800 shadow-card relative">
        <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-80 h-32 bg-indigo-500/20 blur-3xl pointer-events-none rounded-full"></div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          {/* Ліва частина: Листування в Instagram Direct */}
          <div className="md:col-span-7 bg-slate-900/90 rounded-2xl border border-slate-800 p-4 text-left space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-800 text-xs">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                <span className="font-bold text-white">Instagram Direct</span>
                <span className="text-slate-500">• @olena_koval</span>
              </div>
              <span className="text-[10px] text-slate-400">Сьогодні</span>
            </div>

            {/* Бульбашки діалогу */}
            <div className="space-y-2 text-xs">
              <div className="max-w-[80%] bg-slate-800 text-slate-200 p-2.5 rounded-2xl rounded-bl-none">
                Доброго дня! Хочу замовити лляну сорочку M. Як оплатити?
              </div>
              <div className="max-w-[85%] ml-auto bg-indigo-600 text-white p-2.5 rounded-2xl rounded-br-none space-y-2">
                <p>Вітаю! Ось посилання на швидку форму замовлення та оплату:</p>
                <a
                  href={checkoutDemoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="block p-2.5 rounded-xl bg-slate-950/60 border border-indigo-400/30 text-[11px] space-y-1 hover:border-indigo-400 transition-colors"
                >
                  <div className="flex justify-between font-bold">
                    <span>Лляна сорочка (M)</span>
                    <span>1 450 грн</span>
                  </div>
                  <div className="text-indigo-300 font-mono text-[10px] flex items-center justify-between">
                    <span>pay.indirect.ua/k9x2w1</span>
                    <span className="text-[9px] bg-indigo-500/30 px-1.5 py-0.5 rounded text-white font-sans">
                      Натисніть для демо ↗
                    </span>
                  </div>
                </a>
              </div>
              <div className="max-w-[80%] bg-slate-800 text-slate-200 p-2.5 rounded-2xl rounded-bl-none text-[11px]">
                Оплатила через Apple Pay та вказала 42 відділення!
              </div>
              <div className="max-w-[85%] ml-auto bg-emerald-950/80 border border-emerald-500/30 text-emerald-200 p-2.5 rounded-2xl rounded-br-none text-[11px]">
                🎉 Оплату отримано! Ваша ТТН Нової Пошти:{' '}
                <strong className="text-white font-mono">2045 0912 3456 78</strong>. Дякуємо!
              </div>
            </div>
          </div>

          {/* Права частина: Що отримує продавець */}
          <div className="md:col-span-5 bg-slate-950/80 rounded-2xl border border-slate-800 p-4 text-left space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-800">
              <div className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-xs">
                ✓
              </div>
              <span className="text-xs font-bold text-white">Автоматизовано на 100%</span>
            </div>

            <div className="space-y-2 text-xs text-slate-300">
              <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400">Гроші на рахунку:</span>
                <span className="font-bold text-emerald-400 font-mono">+1 450.00 грн</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400">ТТН Нової Пошти:</span>
                <span className="font-bold text-white font-mono text-[11px]">Створено в базі</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400">Час менеджера:</span>
                <span className="font-bold text-indigo-400">0 секунд</span>
              </div>
            </div>

            <div className="pt-1">
              <a
                href={dashboardDemoUrl}
                target="_blank"
                rel="noreferrer"
                className="w-full block text-center py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 transition-colors"
              >
                Переглянути кабінет продавця (Демо) →
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
