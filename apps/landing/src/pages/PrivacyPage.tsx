import React from 'react';
import { LegalLayout } from './LegalLayout';
import { Lock, Trash2, Globe } from 'lucide-react';

interface PrivacyPageProps {
  onNavigate: (path: string) => void;
}

export const PrivacyPage: React.FC<PrivacyPageProps> = ({ onNavigate }) => {
  return (
    <LegalLayout
      title="Політика конфіденційності (Privacy Policy)"
      subtitle="Ця Політика пояснює, як сервіс inDirect збирає, використовує, зберігає та захищає персональні дані продавців та покупців, зокрема при взаємодії з Meta Platforms (Instagram Graph API)."
      lastUpdated="17 жовтня 2026 р."
      activePath="/privacy"
      onNavigate={onNavigate}
    >
      {/* English notice for Meta App Reviewers */}
      <div className="p-5 rounded-2xl bg-indigo-950/40 border border-indigo-700/60 space-y-2">
        <div className="flex items-center gap-2 text-indigo-300 font-semibold text-xs uppercase tracking-wider">
          <Globe className="w-4 h-4 text-indigo-400" />
          <span>Meta / Facebook App Review Notice (Summary for Reviewers)</span>
        </div>
        <p className="text-xs text-indigo-100 leading-relaxed">
          <strong>inDirect</strong> (<code>https://indirect.biz</code>) is a Social Commerce CRM and checkout tool for Ukrainian
          Instagram merchants. We utilize official Meta APIs (<code>instagram_basic</code>, <code>instagram_manage_messages</code>,
          <code>pages_manage_metadata</code>) solely to allow merchants to respond to customer inquiries from a unified inbox, generate
          safe 1-click checkout links, and send order tracking updates. We <strong>never sell, share, or broker</strong> data received from
          Meta APIs for advertising, tracking, or profiling. Users may request full data deletion at any time via{' '}
          <a
            href="/data-deletion"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/data-deletion');
            }}
            className="underline font-bold text-white hover:text-indigo-200"
          >
            our Data Deletion Instructions
          </a>{' '}
          or by emailing <a href="mailto:privacy@indirect.biz" className="underline text-white">privacy@indirect.biz</a>.
        </p>
      </div>

      {/* Quick Nav */}
      <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800">
        <h2 className="text-white font-semibold text-sm mb-3">Зміст документа:</h2>
        <ol className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-indigo-400">
          <li><a href="#section-1" className="hover:underline">1. Загальні положення та хто ми</a></li>
          <li><a href="#section-2" className="hover:underline">2. Які дані ми збираємо</a></li>
          <li><a href="#section-3" className="hover:underline">3. Специфіка використання Meta / Instagram API</a></li>
          <li><a href="#section-4" className="hover:underline">4. Цілі та правові підстави обробки даних</a></li>
          <li><a href="#section-5" className="hover:underline">5. Передача даних третім сторонам (Субпроцесори)</a></li>
          <li><a href="#section-6" className="hover:underline">6. Безпека та шифрування даних</a></li>
          <li><a href="#section-7" className="hover:underline">7. Права користувачів та видалення даних</a></li>
          <li><a href="#section-8" className="hover:underline">8. Терміни зберігання та контакти</a></li>
        </ol>
      </div>

      {/* Section 1 */}
      <section id="section-1" className="space-y-4">
        <h2 className="text-xl font-bold text-white font-display border-b border-slate-800 pb-2">
          1. Загальні положення та хто ми
        </h2>
        <p>
          1.1. Ця Політика конфіденційності (далі — «Політика») розроблена відповідно до Закону України «Про захист персональних даних»,
          Загального регламенту захисту даних ЄС (GDPR) та Політики розробників Meta (Meta Platform Terms & Developer Policies).
        </p>
        <p>
          1.2. Володільцем та розпорядником персональних даних користувачів платформи є сервіс <strong>inDirect</strong>
          (веб-ресурси: <code>indirect.biz</code>, <code>app.indirect.biz</code>, <code>pay.indirect.biz</code>, <code>api.indirect.biz</code>).
        </p>
        <p>
          1.3. Ми ставимося до конфіденційності як до базового права кожного користувача і дотримуємося принципу мінімізації даних:
          ми збираємо лише ту інформацію, яка є критично необхідною для функціонування CRM, оформлення замовлення, оплати та доставки.
        </p>
      </section>

      {/* Section 2 */}
      <section id="section-2" className="space-y-4">
        <h2 className="text-xl font-bold text-white font-display border-b border-slate-800 pb-2">
          2. Які дані ми збираємо
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
            <h3 className="text-white font-semibold text-sm flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-indigo-400"></span>
              Дані Продавця (Користувача CRM)
            </h3>
            <ul className="text-xs text-slate-300 space-y-1.5 list-disc pl-4">
              <li>Ідентифікатори облікового запису Instagram (User ID, Username);</li>
              <li>Назва та ідентифікатор пов’язаної бізнес-сторінки Facebook;</li>
              <li>Електронна пошта та аватар профілю;</li>
              <li>Зашифровані токени доступу (Instagram OAuth Token);</li>
              <li>Зашифровані API-ключі платіжного еквайрингу Monobank та поштової служби Нова Пошта.</li>
            </ul>
          </div>

          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
            <h3 className="text-white font-semibold text-sm flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              Дані Покупця (Клієнта чекауту та Direct)
            </h3>
            <ul className="text-xs text-slate-300 space-y-1.5 list-disc pl-4">
              <li>Ім'я та прізвище отримувача доставки;</li>
              <li>Контактний номер телефону (у валідованому форматі +380...);</li>
              <li>Місто та обране відділення або поштомат Нової Пошти;</li>
              <li>Нікнейм в Instagram та історія листування щодо замовлення;</li>
              <li>Інформація про замовлення (опис товару, сума, статус платежу, номер ТТН).</li>
            </ul>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-800/60 text-xs text-amber-200">
          <p className="font-semibold mb-1">Важливо: Банківські платіжні реквізити</p>
          <p>
            Сервіс inDirect <strong>не збирає, не обробляє і не зберігає</strong> номери банківських платіжних карток, терміни їх дії чи CVC/CVV-коди.
            Введення карткових даних здійснюється Покупцем виключно на захищеній платіжній сторінці банку Monobank (АТ «УНІВЕРСАЛ БАНК»),
            що має найвищий рівень сертифікації безпеки PCI DSS Level 1.
          </p>
        </div>
      </section>

      {/* Section 3 */}
      <section id="section-3" className="space-y-4">
        <h2 className="text-xl font-bold text-white font-display border-b border-slate-800 pb-2">
          3. Специфіка використання Meta / Instagram Graph API
        </h2>
        <p>
          3.1. Для надання основного функціоналу CRM сервіс inDirect запитує у Продавця наступні офіційні дозволи
          через Facebook Login for Business:
        </p>
        <div className="space-y-3 text-xs">
          <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="font-mono text-indigo-400 font-semibold">instagram_basic</span>
              <p className="text-slate-400 mt-0.5">Використовується для ідентифікації профілю Продавця та відображення назви магазину в кабінеті.</p>
            </div>
            <span className="text-[11px] text-emerald-400 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 shrink-0">
              Мінімально необхідний
            </span>
          </div>

          <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="font-mono text-indigo-400 font-semibold">instagram_manage_messages</span>
              <p className="text-slate-400 mt-0.5">Використовується для відображення вхідних повідомлень клієнтів у веб-чаті CRM, надсилання відповідей продавцем, автоматичного надсилання посилання на оплату та трек-номера ТТН покупцю.</p>
            </div>
            <span className="text-[11px] text-indigo-400 px-2 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20 shrink-0">
              Ядро функціоналу CRM
            </span>
          </div>

          <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="font-mono text-indigo-400 font-semibold">pages_show_list, pages_manage_metadata</span>
              <p className="text-slate-400 mt-0.5">Необхідні для виявлення та підключення бізнес-сторінки Facebook, з якою пов'язаний професійний Instagram-акаунт Продавця.</p>
            </div>
            <span className="text-[11px] text-slate-400 px-2 py-0.5 rounded bg-slate-800 shrink-0">
              Налаштування зв'язку
            </span>
          </div>
        </div>

        <p className="text-xs text-slate-400">
          3.2. <strong>Гарантії дотримання правил Meta:</strong> inDirect суворо дотримується політик Meta щодо даних.
          Ми <strong>не передаємо</strong> інформацію, отриману через Meta API, рекламним мережам чи аналітичним посередникам,
          не використовуємо її для перехресного стеження (cross-app tracking) та не застосовуємо дані переписки для навчання моделей штучного інтелекту
          без явного дозволу користувача.
        </p>
      </section>

      {/* Section 4 */}
      <section id="section-4" className="space-y-4">
        <h2 className="text-xl font-bold text-white font-display border-b border-slate-800 pb-2">
          4. Цілі та правові підстави обробки даних
        </h2>
        <ul className="list-disc pl-6 space-y-2 text-slate-300">
          <li><strong>Виконання договору та надання послуг:</strong> створення та обслуговування особистого кабінету, синхронізація діалогів, створення рахунків та формування накладних Нової Пошти.</li>
          <li><strong>Законний інтерес:</strong> захист від кібератак, виявлення шахрайських дій, забезпечення технічної стабільності інфраструктури.</li>
          <li><strong>Виконання законодавчих зобов'язань:</strong> фінансовий та податковий облік операцій відповідно до законодавства України.</li>
          <li><strong>Згода користувача:</strong> надання дозволу при авторизації через Facebook Login та заповненні форми чекауту.</li>
        </ul>
      </section>

      {/* Section 5 */}
      <section id="section-5" className="space-y-4">
        <h2 className="text-xl font-bold text-white font-display border-b border-slate-800 pb-2">
          5. Передача даних третім сторонам (Субпроцесори)
        </h2>
        <p>Для забезпечення роботи інфраструктури дані можуть передаватися виключно наступним довіреним субпроцесорам:</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
            <span className="font-semibold text-white">Meta Platforms Ireland Ltd.</span>
            <p className="text-slate-400 mt-1">Передача та синхронізація повідомлень Direct згідно з ліцензією Graph API.</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
            <span className="font-semibold text-white">АТ «УНІВЕРСАЛ БАНК» (Monobank)</span>
            <p className="text-slate-400 mt-1">Проведення інтернет-еквайрингу та отримання статусів успішної оплати замовлень.</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
            <span className="font-semibold text-white">ТОВ «Нова Пошта»</span>
            <p className="text-slate-400 mt-1">Генерація експрес-накладних (ТТН), автокомпліт адрес і відстеження статусу доставки.</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
            <span className="font-semibold text-white">Cloudflare Inc.</span>
            <p className="text-slate-400 mt-1">Хостинг веб-клієнтів, глобальний CDN, захист від DDoS-атак та безпечне шифрування трафіку TLS 1.3.</p>
          </div>
        </div>
      </section>

      {/* Section 6 */}
      <section id="section-6" className="space-y-4">
        <h2 className="text-xl font-bold text-white font-display border-b border-slate-800 pb-2">
          6. Безпека та шифрування даних
        </h2>
        <div className="flex items-start gap-3 p-4 rounded-xl bg-slate-900 border border-slate-800 text-xs">
          <Lock className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-white">Шифрування банківського рівня AES-256-GCM:</p>
            <p className="text-slate-400">
              Усі конфіденційні токени Продавців (токени доступу Instagram, токени еквайрингу Monobank, API-ключі Нової Пошти)
              зберігаються в базі даних виключно в зашифрованому вигляді за алгоритмом <strong>AES-256-GCM</strong> із захищеними майстер-ключами.
              Усі комунікації між клієнтом, бекендом та зовнішніми API відбуваються через захищені канали HTTPS/TLS 1.3.
            </p>
          </div>
        </div>
      </section>

      {/* Section 7 */}
      <section id="section-7" className="space-y-4">
        <h2 className="text-xl font-bold text-white font-display border-b border-slate-800 pb-2">
          7. Права користувачів та видалення даних (Data Deletion)
        </h2>
        <p>Користувачі сервісу мають повний комплекс прав, передбачених законодавством про захист персональних даних:</p>
        <ul className="list-disc pl-6 space-y-1 text-slate-300">
          <li>Право знати, які саме персональні дані зберігаються сервісом;</li>
          <li>Право вимагати виправлення неточних або застарілих даних;</li>
          <li>Право на відкликання згоди та повне видалення персональних даних («право бути забутим»);</li>
          <li>Право на експорт персональних даних у структурованому форматі.</li>
        </ul>

        {/* Highlight Data Deletion URL */}
        <div className="p-4 rounded-xl bg-indigo-950/40 border border-indigo-700/60 text-xs text-indigo-200 space-y-2">
          <p className="font-semibold text-white flex items-center gap-2">
            <Trash2 className="w-4 h-4 text-rose-400" />
            Інструкція з видалення персональних даних користувача (Meta Data Deletion)
          </p>
          <p>
            Ви можете в будь-який момент видалити інтеграцію з inDirect через свій обліковий запис Facebook або надіслати нам прямий запит на видалення всіх ваших персональних даних.
            Детальні покрокові інструкції доступні на окремій сторінці:{' '}
            <a
              href="/data-deletion"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/data-deletion');
              }}
              className="text-white underline font-semibold hover:text-indigo-200"
            >
              https://indirect.biz/data-deletion
            </a>.
          </p>
        </div>
      </section>

      {/* Section 8 */}
      <section id="section-8" className="space-y-4">
        <h2 className="text-xl font-bold text-white font-display border-b border-slate-800 pb-2">
          8. Терміни зберігання та контакти
        </h2>
        <p>
          8.1. Дані Продавця зберігаються протягом терміну дії облікового запису. У разі видалення акаунта дані видаляються
          або деперсоналізуються протягом 72 годин, за винятком фінансових даних, обов'язкове зберігання яких вимагається податковим законодавством України.
        </p>
        <p>
          8.2. Дані чатів та клієнтів зберігаються виключно протягом періоду активної співпраці Продавця з Сервісом і можуть бути
          очищені за запитом Продавця або Покупця.
        </p>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-1">
          <p className="font-semibold text-white">Відповідальна особа з питань захисту даних (DPO):</p>
          <p>Email для запитів щодо конфіденційності та видалення даних: <a href="mailto:privacy@indirect.biz" className="text-indigo-400 underline">privacy@indirect.biz</a></p>
          <p>Загальна підтримка клієнтів: <a href="mailto:support@indirect.biz" className="text-indigo-400 underline">support@indirect.biz</a></p>
        </div>
      </section>
    </LegalLayout>
  );
};
