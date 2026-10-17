import React, { useEffect } from 'react';
import { ArrowLeft, Shield, ExternalLink } from 'lucide-react';

interface LegalLayoutProps {
  title: string;
  subtitle: string;
  lastUpdated: string;
  activePath: '/terms' | '/privacy' | '/data-deletion';
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}

export const LegalLayout: React.FC<LegalLayoutProps> = ({
  title,
  subtitle,
  lastUpdated,
  activePath,
  onNavigate,
  children,
}) => {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activePath]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-200 selection:bg-indigo-500 selection:text-white">
      {/* Top Header */}
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-slate-950/80 border-b border-slate-800/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/');
              }}
              className="flex items-center gap-2 group cursor-pointer"
            >
              <span className="font-display font-extrabold text-xl text-white tracking-tight">
                <span className="text-indigo-400 group-hover:text-indigo-300 transition-colors">in</span>Direct
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-medium">
                Legal Hub
              </span>
            </a>

            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>На головну</span>
            </button>
          </div>

          {/* Quick document tabs */}
          <nav className="flex items-center gap-1 sm:gap-2 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('/terms')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
                activePath === '/terms'
                  ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              Умови
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/privacy')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
                activePath === '/privacy'
                  ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              Конфіденційність
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/data-deletion')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
                activePath === '/data-deletion'
                  ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              Видалення даних
            </button>
          </nav>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-grow py-10 sm:py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          {/* Document Header Banner */}
          <div className="mb-10 sm:mb-12 pb-8 border-b border-slate-800/80">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-semibold mb-4">
              <Shield className="w-3.5 h-3.5" />
              <span>Офіційний юридичний документ платформи inDirect</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white font-display tracking-tight mb-3">
              {title}
            </h1>
            <p className="text-slate-400 text-base leading-relaxed mb-4">
              {subtitle}
            </p>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
              <span>Остання редакція: {lastUpdated}</span>
              <span>•</span>
              <span>Юрисдикція: Україна</span>
              <span>•</span>
              <span>Сумісно з Meta Platforms Developer Policy & GDPR</span>
            </div>
          </div>

          {/* Document Content */}
          <div className="legal-content space-y-10 text-slate-300 text-sm sm:text-base leading-relaxed">
            {children}
          </div>

          {/* Help & Questions Box */}
          <div className="mt-16 p-6 rounded-2xl bg-slate-900/80 border border-slate-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-white font-semibold text-base mb-1">Маєте юридичні питання або запити щодо даних?</h3>
              <p className="text-xs text-slate-400">
                Зв’яжіться з нашою службою підтримки або юридичним відділом за адресою{' '}
                <a href="mailto:privacy@indirect.biz" className="text-indigo-400 hover:underline">
                  privacy@indirect.biz
                </a>
              </p>
            </div>
            <a
              href="mailto:support@indirect.biz"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium transition-colors shrink-0"
            >
              <span>Написати в підтримку</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-slate-950 py-10 text-xs text-slate-500 mt-auto">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-bold text-white tracking-tight text-sm">
              <span className="text-indigo-400">in</span>Direct
            </span>
            <span>© 2026 Всі права захищено.</span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-slate-400">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Головна
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/terms')}
              className={`hover:text-white transition-colors cursor-pointer ${
                activePath === '/terms' ? 'text-indigo-400 font-semibold' : ''
              }`}
            >
              Умови використання
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/privacy')}
              className={`hover:text-white transition-colors cursor-pointer ${
                activePath === '/privacy' ? 'text-indigo-400 font-semibold' : ''
              }`}
            >
              Політика конфіденційності
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/data-deletion')}
              className={`hover:text-white transition-colors cursor-pointer ${
                activePath === '/data-deletion' ? 'text-indigo-400 font-semibold' : ''
              }`}
            >
              Видалення даних
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
