export function FeaturesSection() {
  return (
    <section id="features" className="py-20 border-t border-slate-800/80 bg-slate-900/30">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <span className="text-xs font-bold text-indigo-400 tracking-wider uppercase">
            Простий флоу
          </span>
          <h2 className="font-bold text-2xl sm:text-4xl text-white mt-2">
            Автоматизація замовлень: 3 кроки від ліда до відправки
          </h2>
          <p className="text-sm text-slate-400 mt-3">
            Більше ніяких скріншотів чеків, втрачених адрес та ручного
            внесення даних у кабінет Нової Пошти.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Крок 1 */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 relative hover:border-slate-700 transition-colors group">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400  font-bold text-base flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
              01
            </div>
            <h3 className="font-bold text-lg text-white mb-2">Генерація в 1 клік</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Коли клієнт хоче купити річ, менеджер прямо у веб-кабінеті або боті вказує суму та назву товару.
              Готовий платіжний лінк миттєво відправляється в чат Direct.
            </p>
          </div>

          {/* Крок 2 */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 relative hover:border-slate-700 transition-colors group">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400  font-bold text-base flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
              02
            </div>
            <h3 className="font-bold text-lg text-white mb-2">Зручний чекаут для покупця</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Клієнт переходить за посиланням, обирає місто та відділення Нової Пошти зі списку та оплачує
              замовлення через Apple Pay, Google Pay або карткою.
            </p>
          </div>

          {/* Крок 3 */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 relative hover:border-slate-700 transition-colors group">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400  font-bold text-base flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
              03
            </div>
            <h3 className="font-bold text-lg text-white mb-2">Миттєва ТТН та сповіщення</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Щойно оплата пройшла, система створює експрес-накладну в Новій Пошті, фіскалізує чек через
              Checkbox та надсилає трек-номер з електронним чеком покупцю в Direct. А якщо покупець
              відмовиться на пошті — система автоматично сформує чек повернення.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
