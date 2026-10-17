import { useState } from 'react';
import { ArrowRight, Menu, X, Play, MessageSquarePlus } from 'lucide-react';
import { FeedbackType } from '@crm/validation';

interface NavbarProps {
  dashboardUrl?: string;
  checkoutDemoUrl?: string;
  onOpenFeedback?: (type?: FeedbackType) => void;
}

export function Navbar({
  dashboardUrl = 'http://localhost:5174',
  onOpenFeedback,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 backdrop-blur-xl bg-slate-950/75 border-b border-slate-800/80">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        {/* Логотип inDirect */}
        <a href="#" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-purple-500 p-0.5 shadow-lg shadow-indigo-500/20 group-hover:scale-105 transition-transform">
            <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center font-bold text-white text-base">
              iD
            </div>
          </div>
          <span className="font-bold text-xl tracking-tight text-white">
            <span className="text-indigo-400">in</span>Direct
          </span>
        </a>

        {/* Меню якірних посилань для десктопу */}
        <nav className="hidden md:flex items-center gap-7 text-xs font-semibold text-slate-300">
          <a href="#features" className="hover:text-white transition-colors">
            Як це працює
          </a>
          <a
            href="#demo"
            className="text-indigo-400 hover:text-indigo-300 font-bold transition-colors inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20"
          >
            <Play className="w-3 h-3 fill-indigo-400" />
            <span>Живе Демо</span>
          </a>
          <a href="#comparison" className="hover:text-white transition-colors">
            Порівняння
          </a>
          <a href="#calculator" className="hover:text-white transition-colors">
            Калькулятор економії
          </a>
          <a href="#pricing" className="hover:text-white transition-colors">
            Тарифи
          </a>
          <a href="#faq" className="hover:text-white transition-colors">
            FAQ
          </a>
          <button
            type="button"
            onClick={() => onOpenFeedback?.('GENERAL_FEEDBACK')}
            className="hover:text-indigo-300 transition-colors inline-flex items-center gap-1 text-slate-400 cursor-pointer"
          >
            <MessageSquarePlus className="w-3.5 h-3.5 text-indigo-400" />
            <span>Фідбек</span>
          </button>
        </nav>

        {/* Дії (CTA) */}
        <div className="flex items-center gap-3">
          <a
            href={dashboardUrl}
            className="text-xs font-semibold text-slate-300 hover:text-white px-3 py-2 transition-colors hidden sm:block"
          >
            Увійти
          </a>
          <a
            href={dashboardUrl}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shadow-lg shadow-indigo-500/25 hover:shadow-indigo-500/40 transition-all active:scale-95 flex items-center gap-1.5"
          >
            <span>Спробувати безкоштовно</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </a>

          {/* Кнопка мобільного меню */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 text-slate-400 hover:text-white transition-colors"
            aria-label="Меню"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Мобільне меню */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-slate-800 bg-slate-950/95 px-4 py-4 space-y-3">
          <a
            href="#features"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-sm font-semibold text-slate-300 hover:text-white"
          >
            Як це працює
          </a>
          <a
            href="#demo"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-sm font-semibold text-indigo-400 hover:text-indigo-300"
          >
            Живе Демо (без реєстрації)
          </a>
          <a
            href="#comparison"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-sm font-semibold text-slate-300 hover:text-white"
          >
            Порівняння
          </a>
          <a
            href="#calculator"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-sm font-semibold text-slate-300 hover:text-white"
          >
            Калькулятор економії
          </a>
          <a
            href="#pricing"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-sm font-semibold text-slate-300 hover:text-white"
          >
            Тарифи
          </a>
          <a
            href="#faq"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-sm font-semibold text-slate-300 hover:text-white"
          >
            FAQ
          </a>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenFeedback?.('GENERAL_FEEDBACK');
            }}
            className="w-full text-left py-2 text-sm font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-2"
          >
            <MessageSquarePlus className="w-4 h-4" />
            <span>Зворотний зв’язок / Ідеї</span>
          </button>
          <div className="pt-2 border-t border-slate-800">
            <a
              href={dashboardUrl}
              className="block py-2 text-sm font-semibold text-indigo-400"
            >
              Увійти в кабінет
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
