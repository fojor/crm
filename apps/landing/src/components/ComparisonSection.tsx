import { Check, X } from 'lucide-react';

export function ComparisonSection() {
  return (
    <section id="comparison" className="py-20 border-t border-slate-800/80">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-xl mx-auto mb-14">
          <span className="text-xs font-bold text-indigo-400 tracking-wider uppercase">
            Ефективність
          </span>
          <h2 className="font-bold text-2xl sm:text-3xl text-white mt-2">
            Чому продажі через IBAN вбивають конверсію
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Як працюють зазвичай (Біль) */}
          <div className="bg-rose-950/20 border border-rose-500/20 rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-rose-400 font-bold text-sm">
              <X className="w-5 h-5 flex-shrink-0" />
              <span>Як працюють зазвичай (Ручний хаос)</span>
            </div>

            <ul className="space-y-3 text-xs text-slate-400">
              <li className="flex items-start gap-2.5">
                <span className="text-rose-400 font-bold">•</span>
                <span>
                  Скидаєте довгий IBAN: клієнту ліньки копіювати цифри у свій банкінг, 25% просто
                  зливаються на цьому кроці.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-rose-400 font-bold">•</span>
                <span>
                  Питаєте місто, номер відділення, прізвище: клієнти роблять одруківки, надсилають
                  неповні дані.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-rose-400 font-bold">•</span>
                <span>
                  Ручна звірка виписки: менеджер сидить у додатку банку і шукає, від кого прийшли 850
                  гривень.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-rose-400 font-bold">•</span>
                <span>
                  Ручне оформлення замовлення займає 5–8 хвилин на кожну посилку.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-rose-400 font-bold">•</span>
                <span>
                  Ручне вибивання чеків та повернень у ПРРО: треба пам'ятати про кожен продаж і
                  відмову на пошті, щоб уникнути штрафів податкової.
                </span>
              </li>
            </ul>
          </div>

          {/* Як працює inDirect (Рішення) */}
          <div className="bg-indigo-950/30 border border-indigo-500/30 rounded-3xl p-6 space-y-4 shadow-glow">
            <div className="flex items-center gap-2 text-indigo-400 font-bold text-sm">
              <Check className="w-5 h-5 text-emerald-400 flex-shrink-0" />
              <span>З сервісом inDirect</span>
            </div>

            <ul className="space-y-3 text-xs text-slate-300">
              <li className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-bold">✓</span>
                <span>
                  Одне коротке посилання: покупець відкриває його в 1 тап і платить за секунду через
                  Apple Pay / Google Pay.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-bold">✓</span>
                <span>
                  Вибір відділення або поштомату Нової Пошти з API: неможливо помилитися в адресі доставки.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-bold">✓</span>
                <span>
                  100% точність зарахування: замовлення автоматично стає «Оплачено» в ту саму
                  секунду.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-bold">✓</span>
                <span>
                  ТТН генерується автоматично, а клієнт одразу отримує трекінг-номер у Direct.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-bold">✓</span>
                <span>
                  Автоматична фіскалізація (Checkbox): чек продажу вибивається в момент оплати, а чек
                  повернення створюється автоматично при відмові від посилки.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
