import { useState } from 'react';

interface FaqItem {
  id: number;
  question: string;
  answer: string | React.ReactNode;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 1,
    question: 'Чи потрібен мені ФОП для підключення Monobank?',
    answer:
      'Так, для офіційного інтернет-еквайрингу Monobank потрібен відкритий рахунок ФОП (2-га або 3-тя група). Токен генерується в веб-кабінеті банку за 1 хвилину. Усі гроші надходять безпосередньо на ваш офіційний рахунок ФОП.',
  },
  {
    id: 2,
    question: 'Як створюється ТТН? Чи списуються гроші з мого кабінету Нової Пошти?',
    answer:
      'Система використовує ваш особистий API-ключ Нової Пошти. ТТН генерується від вашого імені, а доставка оформлюється за тарифами перевізника з оплатою одержувачем.',
  },
  {
    id: 3,
    question: 'Чи не заблокує Instagram мій акаунт за використання сервісу?',
    answer: (
      <>
        Ні. Ми не використовуємо «сірі» методи чи неофіційні парсери. Сервіс працює через
        офіційний <strong>Instagram Graph API (Messenger API)</strong>, дозволений компанією Meta
        для бізнес-акаунтів.
      </>
    ),
  },
  {
    id: 4,
    question: 'Чи можу я створювати посилання з телефону?',
    answer:
      'Так! Кабінет продавця створений як Progressive Web App (PWA). Ви можете додати іконку сервісу на екран iPhone або Android і генерувати рахунки однією рукою, перебуваючи на складі чи по дорозі.',
  },
  {
    id: 5,
    question: 'Чи є автоматична фіскалізація (ПРРО) та як працює повернення?',
    answer:
      'Так! Платформа інтегрована з Checkbox. Після кожної успішної оплати система автоматично реєструє чек у ДПС і надсилає посилання на нього покупцю в чат. Якщо ж клієнт відмовився від замовлення у відділенні Нової Пошти, система фіксує статус повернення посилки та автоматично створює фіскальний чек повернення в Checkbox.',
  },
];

export function FaqSection() {
  const [openId, setOpenId] = useState<number | null>(null);

  const toggle = (id: number) => {
    setOpenId(openId === id ? null : id);
  };

  return (
    <section id="faq" className="py-20 border-t border-slate-800/80 bg-slate-900/30">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-12">
          <span className="text-xs font-bold text-indigo-400 tracking-wider uppercase">
            Відповіді на питання
          </span>
          <h2 className=" font-bold text-2xl sm:text-3xl text-white mt-2">
            Поширені запитання
          </h2>
        </div>

        <div className="space-y-3.5">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div
                key={item.id}
                className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden transition-colors"
              >
                <button
                  type="button"
                  onClick={() => toggle(item.id)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between text-xs font-bold text-white hover:text-indigo-400 transition-colors"
                >
                  <span>{item.question}</span>
                  <span
                    className={`text-base text-slate-500 transition-transform ${
                      isOpen ? 'rotate-45 text-indigo-400' : ''
                    }`}
                  >
                    +
                  </span>
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-xs text-slate-400 leading-relaxed border-t border-slate-800/60 pt-3">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
