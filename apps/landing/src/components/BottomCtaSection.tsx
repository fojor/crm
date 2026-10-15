import { ArrowRight, Play } from 'lucide-react';

interface BottomCtaSectionProps {
  dashboardUrl?: string;
}

export function BottomCtaSection({ dashboardUrl = 'http://localhost:5174' }: BottomCtaSectionProps) {
  return (
    <section className="py-20 border-t border-slate-800/80 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-r from-indigo-900/20 via-purple-900/20 to-indigo-900/20 pointer-events-none"></div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center relative z-10 space-y-6">
        <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-white tracking-tight">
          Готові автоматизувати продажі у вашому Direct?
        </h2>
        <p className="text-sm text-slate-400 max-w-xl mx-auto">
          Підключення займає 5 хвилин. Перші 15 замовлень повністю безкоштовні — протестуйте вже сьогодні.
        </p>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3.5">
          <a
            href={dashboardUrl}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm shadow-xl shadow-indigo-500/30 hover:scale-105 active:scale-95 transition-all"
          >
            <span>Спробувати inDirect безкоштовно</span>
            <ArrowRight className="w-4 h-4" />
          </a>
          <a
            href="#demo"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-indigo-500/50 text-slate-300 hover:text-white font-semibold text-sm transition-all"
          >
            <Play className="w-3.5 h-3.5 fill-indigo-400 text-indigo-400" />
            <span>Помацати демо без реєстрації</span>
          </a>
        </div>
      </div>
    </section>
  );
}
