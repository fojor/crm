import { useState } from 'react';

export function CalculatorSection() {
  const [ordersPerDay, setOrdersPerDay] = useState(25);

  const totalOrdersMonth = ordersPerDay * 30;
  const hours = ((totalOrdersMonth * 3) / 60).toFixed(1);
  const conversionBoost = ordersPerDay > 40 ? '+22%' : '+18%';
  const money = Math.round(Number(hours) * 200).toLocaleString('uk-UA') + ' грн';
  const workDays = Math.max(1, Math.round(Number(hours) / 8));

  return (
    <section id="calculator" className="py-20 border-t border-slate-800/80 bg-slate-900/40">
      <div className="max-w-4xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-xl mx-auto mb-12">
          <span className="text-xs font-bold text-indigo-400 tracking-wider uppercase">
            Калькулятор економії
          </span>
          <h2 className="font-display font-bold text-2xl sm:text-3xl text-white mt-2">
            Скільки годин ви звільните щомісяця?
          </h2>
          <p className="text-xs text-slate-400 mt-2">
            Вкажіть середню кількість замовлень вашого магазину на день
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-8">
          {/* Слайдер вибору замовлень */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label htmlFor="ordersRange" className="text-xs font-semibold text-slate-300">
                Замовлень на день:
              </label>
              <span className="font-display font-bold text-2xl text-indigo-400">
                {ordersPerDay}
              </span>
            </div>
            <input
              id="ordersRange"
              type="range"
              min={5}
              max={150}
              value={ordersPerDay}
              step={5}
              onChange={(e) => setOrdersPerDay(Number(e.target.value))}
              className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>5 замовлень</span>
              <span>50 замовлень</span>
              <span>100+ замовлень</span>
            </div>
          </div>

          {/* Результати розрахунку */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-800 text-center">
            <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800">
              <div className="text-2xl sm:text-3xl font-display font-bold text-white">
                {hours}
              </div>
              <div className="text-xs text-slate-400 mt-1">Годин зекономлено / міс</div>
              <span className="text-[10px] text-indigo-400 font-medium">
                ~{workDays} робочих днів менеджера
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800">
              <div className="text-2xl sm:text-3xl font-display font-bold text-emerald-400">
                {conversionBoost}
              </div>
              <div className="text-xs text-slate-400 mt-1">Ріст конверсії в оплату</div>
              <span className="text-[10px] text-emerald-500 font-medium">
                Завдяки Apple Pay в 1 клік
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800">
              <div className="text-2xl sm:text-3xl font-display font-bold text-white">
                {money}
              </div>
              <div className="text-xs text-slate-400 mt-1">Орієнтовна економія / міс</div>
              <span className="text-[10px] text-slate-500 font-medium">
                На рутинній праці оператора
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
