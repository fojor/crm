import { FeedbackType } from '@crm/validation';

interface FooterProps {
  dashboardUrl?: string;
  checkoutDemoUrl?: string;
  onOpenFeedback?: (type?: FeedbackType) => void;
}

export function Footer({
  dashboardUrl = 'http://localhost:5174',
  checkoutDemoUrl = 'http://localhost:5173/k9x2w1',
  onOpenFeedback,
}: FooterProps) {
  return (
    <footer className="border-t border-slate-800/80 bg-slate-950 py-10 text-xs text-slate-500">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <span className="font-display font-bold text-white tracking-tight text-sm">
            <span className="text-indigo-400">in</span>Direct
          </span>
          <span>© 2026 Всі права захищено. Зроблено в Україні.</span>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-slate-400">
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
    </footer>
  );
}
