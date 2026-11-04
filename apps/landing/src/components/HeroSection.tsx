import { useState } from 'react';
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
  const [isTtnCopied, setIsTtnCopied] = useState(false);
  return (
    <section className="relative pt-12 pb-20 md:pt-20 md:pb-32 px-4 sm:px-6 max-w-6xl mx-auto flex flex-col items-center text-center">
      {/* Бейдж з актуальною фічею */}
      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-semibold mb-6 animate-pulse">
        <span className="w-2 h-2 rounded-full bg-indigo-400"></span>
        CRM для Instagram • Monobank • Нова Пошта • ПРРО Checkbox
      </div>

      {/* Заголовок */}
      <h1 className="font-display font-extrabold text-3xl sm:text-5xl md:text-6xl tracking-tight text-white max-w-4xl leading-[1.15]">
        Забудьте про IBAN у Direct. <br />
        <span className="text-brand-gradient">Продавайте в 1 клік</span> з авто-генерацією ТТН.
      </h1>

      {/* Підзаголовок */}
      <p className="mt-6 text-sm sm:text-base md:text-lg text-slate-400 max-w-2xl leading-relaxed">
        Створюйте платіжні посилання прямо під час спілкування з клієнтом в Instagram Direct.
        Покупець вказує відділення й платить через Apple Pay, Google Pay або банківською карткою. А система створює накладну Нової Пошти за вас.
      </p>

      {/* Головні кнопки дії */}
      <div className="mt-8 flex flex-col sm:flex-row items-center gap-3.5 w-full sm:w-auto">
        <a
          href={dashboardUrl}
          className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-gradient-to-r from-indigo-500 via-indigo-600 to-indigo-700 hover:from-indigo-600 hover:to-indigo-800 text-white font-bold text-sm shadow-xl shadow-indigo-500/25 active:scale-95 transition-all flex items-center justify-center gap-2"
        >
          <span>Почати роботу</span>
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
              <div className="w-fit bg-slate-800 text-slate-200 p-2.5 rounded-2xl rounded-bl-none">
                Доброго дня! Хочу замовити лляну сорочку M. Як оплатити?
              </div>
              <div className="w-fit max-w-[85%] ml-auto bg-indigo-600 text-white p-3 rounded-2xl rounded-br-none space-y-1.5 text-xs shadow-md">
                <div>💳 Рахунок на оплату: Лляна сорочка (M) (1 450 грн)</div>
                <div>
                  👉 Оформити доставку та сплатити:{' '}
                  <a
                    href={checkoutDemoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-2 font-mono text-[11px] text-indigo-100 hover:text-white transition-colors break-all inline-flex items-center gap-1 font-medium"
                  >
                    <span>https://pay.indirect.biz/k9x2w1</span>
                    <span className="no-underline text-[9px] bg-indigo-500/40 px-1.5 py-0.5 rounded text-white font-sans">
                      демо ↗
                    </span>
                  </a>
                </div>

                {/* Кнопки дій під повідомленням з рахунком: Копіювати посилання та Підтвердити оплату вручну */}
                {/* <div className="mt-2.5 pt-2 border-t border-white/20 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(checkoutDemoUrl);
                      setIsCopied(true);
                      setTimeout(() => setIsCopied(false), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all shadow-sm bg-white/15 hover:bg-white/25 text-white border border-white/25 active:scale-95"
                    title="Скопіювати посилання на рахунок"
                  >
                    <svg className="w-3.5 h-3.5 opacity-90 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3"
                      />
                    </svg>
                    <span>{isCopied ? 'Скопійовано!' : 'Копіювати посилання'}</span>
                  </button>

                  {isDemoPaid ? (
                    <button
                      type="button"
                      onClick={() => setIsDemoPaid(false)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 text-xs font-semibold transition-all active:scale-95"
                      title="Клікніть щоб скинути статус"
                    >
                      <svg className="w-3.5 h-3.5 text-emerald-300 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                      </svg>
                      Оплачено
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsDemoPaid(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/30 hover:bg-emerald-500/45 text-emerald-100 border border-emerald-400/40 text-xs font-medium transition-all active:scale-95 shadow-sm"
                      title="Підтвердити оплату замовлення вручну"
                    >
                      <svg className="w-3.5 h-3.5 text-emerald-300 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M13 10V3L4 14h7v7l9-11h-7z"
                        />
                      </svg>
                      Підтвердити оплату вручну
                    </button>
                  )}
                </div> */}
              </div>

              <div className="w-fit bg-slate-800 text-slate-200 p-2.5 rounded-2xl rounded-bl-none">
                Оплатила
              </div>

              <div className="flex flex-col gap-2 w-fit max-w-[85%] ml-auto bg-indigo-600 text-white p-3 rounded-2xl rounded-br-none space-y-1.5 text-xs shadow-md animate-in fade-in duration-200">
                <div>🎉 Оплату отримано!</div>
                <div>
                  Ми створили ТТН Нової Пошти:{' '}
                  <strong className="text-white font-mono underline">20450912345678</strong>.
                </div>
                <div>
                🧾 Електронний чек:{' '}
                <a
                  href="https://check.checkbox.ua/cc7877f2-1547-49e0-a899-845001acd8a4"
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2 font-mono text-[11px] text-indigo-100 hover:text-white transition-colors inline-flex items-center gap-1 font-medium"
                >
                  <span>https://check.checkbox.ua/cc7877f2-1547-49e0-a899-845001acd8a4</span>
                </a>
                </div>
                <div>
                  Дякуємо за замовлення!
                </div>
              </div>
              
            </div>
          </div>

          {/* Права частина: Картка замовлення в CRM (Варіант 1) */}
          <div className="md:col-span-5 bg-slate-950/80 rounded-2xl border border-slate-800 p-4 text-left space-y-3 shadow-xl">
            {/* Шапка картки замовлення */}
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
              <div>
                <span className="font-bold text-white text-xs font-mono">Замовлення #k9x2w1</span>
                <span className="block text-[10px] text-slate-400">Сьогодні, 14:20 • Monobank</span>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                Оплачено
              </span>
            </div>

            {/* Товар та сума */}
            <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800/80 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-base shrink-0">📦</span>
                <span className="text-slate-200 font-medium truncate">Лляна сорочка (M)</span>
              </div>
              <span className="font-bold text-white font-mono shrink-0 pl-2">1 450.00 ₴</span>
            </div>

            {/* Контакти покупця та доставка */}
            <div className="space-y-1.5 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800/80 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400 flex items-center gap-1.5">
                    <span>👤</span>
                    <span className="text-slate-200 font-medium">Олена Коваль</span>
                  </span>
                  <span className="text-slate-400 font-mono text-[10px]">+380 97 123 45 67</span>
                </div>
                <div className="pt-1.5 border-t border-slate-800/60 flex items-center gap-1.5 text-[11px] text-slate-300">
                  <span className="text-slate-400 shrink-0">📍</span>
                  <span className="truncate">Нова Пошта: Київ, Відділення №42</span>
                </div>
              </div>

              {/* Блок автоматично згенерованої ТТН */}
              <div className="p-2.5 rounded-xl bg-emerald-950/30 border border-emerald-500/30 flex items-center justify-between text-xs">
                <div className="min-w-0">
                  <span className="text-[10px] text-emerald-400/80 uppercase tracking-wider block font-medium">ТТН Нової Пошти</span>
                  <span className="font-mono text-emerald-300 font-bold tracking-wide text-xs">2045 0912 3456 78</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText('20450912345678');
                    setIsTtnCopied(true);
                    setTimeout(() => setIsTtnCopied(false), 2000);
                  }}
                  className="px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/30 text-[10px] font-medium transition-all active:scale-95 flex items-center gap-1"
                  title="Скопіювати ТТН"
                >
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                  </svg>
                  <span>{isTtnCopied ? 'Скопійовано' : 'Копіювати'}</span>
                </button>
              </div>
            </div>

            {/* Підсумок автоматизації */}
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 px-0.5">
              <span className="text-amber-400">⚡</span>
              <span>Створено автоматично без участі менеджера</span>
            </div>

            {/* Кнопка перегляду кабінету */}
            <div className="pt-0.5">
              <a
                href={dashboardDemoUrl}
                target="_blank"
                rel="noreferrer"
                className="w-full block text-center py-2.5 rounded-xl bg-slate-800 hover:bg-indigo-600 text-xs font-semibold text-white border border-slate-700 hover:border-indigo-500 transition-all shadow-sm"
              >
                Відкрити кабінет продавця (Демо) →
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
