import { FeedbackType } from '@crm/validation';
import { Shield } from 'lucide-react';

interface FooterProps {
  dashboardUrl?: string;
  checkoutDemoUrl?: string;
  onOpenFeedback?: (type?: FeedbackType) => void;
  onNavigate?: (path: string) => void;
}

export function Footer({
  dashboardUrl = 'http://localhost:5174',
  checkoutDemoUrl = 'http://localhost:5173/k9x2w1',
  onOpenFeedback,
  onNavigate,
}: FooterProps) {
  const handleLink = (path: string, e: React.MouseEvent) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  return (
    <footer className="border-t border-slate-800/80 bg-slate-950 py-12 text-xs text-slate-500">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
        {/* Upper Row: Main Navigation Links */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pb-6 border-b border-slate-900">
          <div className="flex items-center gap-3">
            <a
              href="/"
              onClick={(e) => handleLink('/', e)}
              className="flex items-center gap-2 group cursor-pointer"
            >
              <div className="w-7 h-7 rounded-lg bg-indigo-600/30 border border-indigo-500/30 flex items-center justify-center font-bold text-white text-xs">
                iD
              </div>
              <span className="font-bold text-white tracking-tight text-sm">
                <span className="text-indigo-400">in</span>Direct
              </span>
            </a>
            <span className="text-slate-600">|</span>
            <span className="text-slate-400">Social Commerce CRM & Fast-Checkout</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 text-slate-400">
            <a href="#features" className="hover:text-white transition-colors">
              Можливості
            </a>
            <a href="#demo" className="text-indigo-400 hover:text-indigo-300 font-semibold transition-colors">
              Живе Демо
            </a>
            <a href="#pricing" className="hover:text-white transition-colors">
              Тарифи
            </a>
            <button
              type="button"
              onClick={() => onOpenFeedback?.('FEATURE_REQUEST')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Запропонувати ідею
            </button>
            <a
              href={checkoutDemoUrl}
              target="_blank"
              rel="noreferrer"
              className="hover:text-white transition-colors"
            >
              Демо чекауту
            </a>
            <a
              href={`${dashboardUrl}?demo=true`}
              target="_blank"
              rel="noreferrer"
              className="hover:text-white transition-colors"
            >
              Демо кабінету
            </a>
          </div>
        </div>

        {/* Lower Row: Legal, Compliance & Copyright */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-4 text-center sm:text-left">
            <span>© 2026 inDirect. Всі права захищено. Зроблено в Україні.</span>
            <span className="hidden sm:inline text-slate-700">•</span>
            <span className="inline-flex items-center gap-1.5 text-slate-400">
              <Shield className="w-3.5 h-3.5 text-indigo-400" />
              <span>Сумісно з Meta Platforms API & Monobank</span>
            </span>
          </div>

          {/* Legal Pages Links */}
          <div className="flex flex-wrap items-center justify-center gap-5 text-slate-400">
            <a
              href="/terms"
              onClick={(e) => handleLink('/terms', e)}
              className="hover:text-indigo-300 transition-colors cursor-pointer"
            >
              Умови використання
            </a>
            <a
              href="/privacy"
              onClick={(e) => handleLink('/privacy', e)}
              className="hover:text-indigo-300 transition-colors cursor-pointer"
            >
              Політика конфіденційності
            </a>
            <a
              href="/data-deletion"
              onClick={(e) => handleLink('/data-deletion', e)}
              className="hover:text-indigo-300 transition-colors cursor-pointer"
            >
              Видалення даних
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
