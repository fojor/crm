import React from 'react';
import { LegalLayout } from './LegalLayout';
import { AlertTriangle } from 'lucide-react';

interface TermsPageProps {
  onNavigate: (path: string) => void;
}

export const TermsPage: React.FC<TermsPageProps> = ({ onNavigate }) => {
  return (
    <LegalLayout
      title="Умови використання (Terms of Service)"
      subtitle="Цей документ є публічним договором (офертою), що регулює порядок використання онлайн-сервісу inDirect, взаємні права та обов'язки між платформою, продавцями та покупцями."
      lastUpdated="17 жовтня 2026 р."
      activePath="/terms"
      onNavigate={onNavigate}
    >
      {/* Table of contents quick navigation */}
      <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800">
        <h2 className="text-white font-semibold text-sm mb-3">Зміст документа:</h2>
        <ol className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-indigo-400">
          <li><a href="#section-1" className="hover:underline">1. Загальні положення та терміни</a></li>
          <li><a href="#section-2" className="hover:underline">2. Опис послуг та предмет договору</a></li>
          <li><a href="#section-3" className="hover:underline">3. Реєстрація та інтеграція Meta API</a></li>
          <li><a href="#section-4" className="hover:underline">4. Тарифи, підписка та повернення коштів</a></li>
          <li><a href="#section-5" className="hover:underline">5. Правила використання та заборони</a></li>
          <li><a href="#section-6" className="hover:underline">6. Взаємодія з третіми сторонами</a></li>
          <li><a href="#section-7" className="hover:underline">7. Відповідальність та відмова від гарантій</a></li>
          <li><a href="#section-8" className="hover:underline">8. Зміна умов та розірвання договору</a></li>
          <li><a href="#section-9" className="hover:underline">9. Застосовне право та контакти</a></li>
        </ol>
      </div>

      {/* Section 1 */}
      <section id="section-1" className="space-y-4">
        <h2 className="text-xl font-bold text-white font-display border-b border-slate-800 pb-2">
          1. Загальні положення та терміни
        </h2>
        <p>
          1.1. Цей Публічний договір про надання послуг (далі — «Договір» або «Умови») є офіційною пропозицією
          (публічною офертою) сервісу <strong>inDirect</strong> (далі — «Платформа», «Сервіс», «Ми») відповідно до
          ст. 633 та 641 Цивільного кодексу України для невизначеного кола осіб (далі — «Користувач», «Продавець»).
        </p>
        <p>
          1.2. Реєстрація в Сервісі, авторизація через Instagram / Facebook Business Login, використання особистого кабінету
          або створення рахунку на оплату означає повне й беззастережне прийняття (акцепт) усіх положень цього Договору.
          Якщо ви не погоджуєтеся з цими Умовами, ви зобов'язані припинити використання Сервісу.
        </p>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2 text-xs">
          <p><strong>Визначення термінів:</strong></p>
          <ul className="list-disc pl-5 space-y-1 text-slate-400">
            <li><strong>inDirect</strong> — програмний комплекс (SaaS), що надає інструменти автоматизації комунікацій у Instagram Direct, генерації рахунків на оплату та створення поштових накладних.</li>
            <li><strong>Продавець</strong> — фізична особа-підприємець (ФОП) або юридична особа, яка зареєструвалася в Сервісі для продажу власних товарів чи послуг через соціальні мережі.</li>
            <li><strong>Покупець</strong> — кінцевий споживач, який здійснює замовлення та оплату товару через захищений чекаут Сервісу або веде діалог у Direct.</li>
            <li><strong>Чекаут (In-App Checkout)</strong> — оптимізована веб-сторінка оплати (піддомен <code>pay.indirect.biz</code>), де Покупець обирає параметри доставки Новою Поштою та здійснює оплату.</li>
          </ul>
        </div>
      </section>

      {/* Section 2 */}
      <section id="section-2" className="space-y-4">
        <h2 className="text-xl font-bold text-white font-display border-b border-slate-800 pb-2">
          2. Опис послуг та предмет договору
        </h2>
        <p>
          2.1. Сервіс inDirect надає Продавцям хмарний програмний доступ до робочого кабінету (CRM), що забезпечує:
        </p>
        <ul className="list-disc pl-6 space-y-2 text-slate-300">
          <li>Агрегацію та обробку вхідних повідомлень з Instagram Direct у єдиному веб-інтерфейсі;</li>
          <li>Швидку генерацію індивідуальних посилань на оплату замовлення в 1 клік;</li>
          <li>Автоматизовану передачу реквізитів замовлення до платіжного еквайрингу Monobank (АТ «УНІВЕРСАЛ БАНК»);</li>
          <li>Автоматичне створення експрес-накладних (ТТН) в системі ТОВ «Нова Пошта» після успішного підтвердження оплати;</li>
          <li>Автоматичне сповіщення Покупця в чаті Direct про статус оплати та номер відправлення (ТТН).</li>
        </ul>
        <p>
          2.2. inDirect виступає виключно технічним посередником (провайдером програмного забезпечення) і не є стороною
          договору купівлі-продажу між Продавцем та Покупцем. Платформа не є банком, фінансовою компанією або логістичним перевізником.
        </p>
      </section>

      {/* Section 3 */}
      <section id="section-3" className="space-y-4">
        <h2 className="text-xl font-bold text-white font-display border-b border-slate-800 pb-2">
          3. Реєстрація та інтеграція Meta API
        </h2>
        <p>
          3.1. Для доступу до функціоналу Сервісу Продавець здійснює вхід через офіційний механізм автентифікації
          <strong> Facebook / Instagram Business Login</strong> або створює обліковий запис у Сервісі.
        </p>
        <p>
          3.2. Надаючи дозвіл на підключення Instagram-акаунта, Продавець підтверджує, що має всі законні повноваження
          управляти відповідною бізнес-сторінкою, та зобов'язується дотримуватися Правил платформи Meta
          (Meta Platform Terms and Developer Policies).
        </p>
        <p>
          3.3. Продавець несе повну відповідальність за збереження конфіденційності своїх облікових даних, API-ключів
          Monobank та Нової Пошти, які він вносить в налаштуваннях особистого кабінету.
        </p>
      </section>

      {/* Section 4 */}
      <section id="section-4" className="space-y-4">
        <h2 className="text-xl font-bold text-white font-display border-b border-slate-800 pb-2">
          4. Тарифи, підписка та повернення коштів
        </h2>
        <p>
          4.1. Використання Сервісу регулюється тарифними планами, опублікованими на веб-сайті Сервісу:
        </p>
        <ul className="list-disc pl-6 space-y-1.5 text-slate-300">
          <li><strong>Тариф Free (Базовий):</strong> базовий доступ із фіксованим лімітом активних діалогів або замовлень.</li>
          <li><strong>Тариф Pro:</strong> розширений функціонал, необмежена кількість замовлень, пріоритетна підтримка згідно з місячною або річною платою.</li>
        </ul>
        <p>
          4.2. Оплата платної підписки здійснюється авансовим платежем за обраний розрахунковий період (місяць або рік).
          Підписка продовжується автоматично, доки Користувач не скасує її в розділі налаштувань кабінету.
        </p>
        <div className="p-4 rounded-xl bg-indigo-950/40 border border-indigo-800/60 text-xs text-indigo-200">
          <p className="font-semibold mb-1">Політика повернення коштів (Refund Policy):</p>
          <p>
            Користувач має право запросити повне повернення коштів протягом <strong>14 (чотирнадцяти) календарних днів</strong> з моменту
            першої оплати підписки, якщо Сервіс не задовольнив очікування або виникли непереборні технічні складнощі.
            Для оформлення повернення достатньо надіслати запит на адресу{' '}
            <a href="mailto:support@indirect.biz" className="underline font-medium text-white">support@indirect.biz</a>.
            Повернення здійснюється протягом 5–10 робочих днів на ту ж банківську картку, з якої було здійснено платіж.
          </p>
        </div>
      </section>

      {/* Section 5 */}
      <section id="section-5" className="space-y-4">
        <h2 className="text-xl font-bold text-white font-display border-b border-slate-800 pb-2">
          5. Правила використання та заборонена діяльність
        </h2>
        <p>5.1. Використовуючи Сервіс inDirect, Продавець зобов'язується:</p>
        <ul className="list-disc pl-6 space-y-1 text-slate-300">
          <li>Здійснювати торговельну діяльність у повній відповідності до законодавства України;</li>
          <li>Надавати достовірні дані про товари, строки доставки та гарантійні зобов'язання;</li>
          <li>Не використовувати функціонал повідомлень для спаму, нав'язливої реклами або шахрайських дій;</li>
          <li>Дотримуватися стандартів спільноти Instagram та правил торгівлі Meta Commerce Policies.</li>
        </ul>
        <div className="p-4 rounded-xl bg-rose-950/30 border border-rose-900/60 text-xs text-rose-200">
          <p className="font-semibold mb-1 flex items-center gap-1.5 text-rose-300">
            <AlertTriangle className="w-4 h-4" />
            Категорично заборонено використовувати Сервіс для:
          </p>
          <p>
            Продажу зброї, боєприпасів, наркотичних і психотропних речовин, тютюнових виробів, контрафактної продукції,
            порнографічних матеріалів, азартних ігор, фінансових пірамід або будь-яких інших товарів і послуг, обіг яких
            обмежений або заборонений чинним законодавством України та правилами платіжних систем.
          </p>
        </div>
      </section>

      {/* Section 6 */}
      <section id="section-6" className="space-y-4">
        <h2 className="text-xl font-bold text-white font-display border-b border-slate-800 pb-2">
          6. Взаємодія з третіми сторонами
        </h2>
        <p>
          6.1. Сервіс inDirect інтегрований із зовнішніми технологічними платформами:
        </p>
        <ul className="list-disc pl-6 space-y-2 text-slate-300">
          <li><strong>Meta Platforms (Instagram Graph API):</strong> для передачі та синхронізації повідомлень Direct. inDirect не контролює зміни правил доступу до API або технічні збої на стороні серверів Meta.</li>
          <li><strong>Monobank (АТ «УНІВЕРСАЛ БАНК»):</strong> для інтернет-еквайрингу. Усі платежі картками Visa/Mastercard або через Apple Pay / Google Pay проводяться на серверах банку. inDirect не має доступу до банківських даних платіжних карток.</li>
          <li><strong>ТОВ «Нова Пошта»:</strong> для розрахунку вартості доставки та формування ЕН (ТТН). Доставка замовлень регулюється правилами надання послуг перевізника.</li>
        </ul>
      </section>

      {/* Section 7 */}
      <section id="section-7" className="space-y-4">
        <h2 className="text-xl font-bold text-white font-display border-b border-slate-800 pb-2">
          7. Відповідальність та відмова від гарантій
        </h2>
        <p>
          7.1. Послуги надаються за принципом «ЯК Є» («AS IS») та «У МІРУ ДОСТУПНОСТІ» («AS AVAILABLE»). Ми докладаємо
          всіх розумних зусиль для забезпечення безперебійної та стабільної роботи Платформи 24/7, проте не гарантуємо
          відсутність тимчасових технічних перерв, зумовлених роботами на серверах або форс-мажорними обставинами.
        </p>
        <p>
          7.2. inDirect не несе відповідальності за якість, комплектність або безпеку товарів, що реалізуються Продавцем,
          а також за невиконання Продавцем зобов'язань перед Покупцями щодо відправки замовлень.
        </p>
        <p>
          7.3. У будь-якому випадку загальна сукупна відповідальність Сервісу за будь-якими претензіями обмежується
          сумою, сплаченою Користувачем за платну підписку inDirect протягом останніх трьох місяців, що передували виникненню претензії.
        </p>
      </section>

      {/* Section 8 */}
      <section id="section-8" className="space-y-4">
        <h2 className="text-xl font-bold text-white font-display border-b border-slate-800 pb-2">
          8. Зміна умов та припинення дії договору
        </h2>
        <p>
          8.1. Ми залишаємо за собою право в односторонньому порядку вносити зміни до цього Договору. Актуальна версія
          завжди доступна за адресою <code className="text-indigo-400">https://indirect.biz/terms</code>. Продовження
          використання Сервісу після внесення змін означає згоду Користувача з новою редакцією.
        </p>
        <p>
          8.2. Сервіс має право негайно призупинити або видалити обліковий запис Продавця у разі виявлення фактів
          шахрайства, порушення прав інтелектуальної власності, скарг від покупців або порушення правил Meta Platform Terms.
        </p>
      </section>

      {/* Section 9 */}
      <section id="section-9" className="space-y-4">
        <h2 className="text-xl font-bold text-white font-display border-b border-slate-800 pb-2">
          9. Застосовне право та контактна інформація
        </h2>
        <p>
          9.1. Усі відносини, що виникають із цього Договору або пов'язані з його виконанням, регулюються чинним законодавством України.
          Усі спори, що не можуть бути вирішені шляхом переговорів, підлягають розгляду у компетентних судах України.
        </p>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-1">
          <p className="font-semibold text-white">Контакти адміністрації inDirect:</p>
          <p>Служба клієнтської та технічної підтримки: <a href="mailto:support@indirect.biz" className="text-indigo-400 underline">support@indirect.biz</a></p>
          <p>Юридичний відділ: <a href="mailto:privacy@indirect.biz" className="text-indigo-400 underline">privacy@indirect.biz</a></p>
          <p>Офіційний веб-сайт: <a href="https://indirect.biz" className="text-indigo-400 underline">https://indirect.biz</a></p>
        </div>
      </section>
    </LegalLayout>
  );
};
