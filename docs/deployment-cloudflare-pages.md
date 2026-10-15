# Деплой Публічного Чекауту (pay.myservice.ua) на Cloudflare Pages

Додаток чекауту розроблено як ультралегкий Single Page Application (SPA) на базі Vite + React + Tailwind CSS. Його розмір у стисненому вигляді становить лише ~70 кБ, що забезпечує миттєве завантаження всередині In-App WebView Instagram навіть на повільному мобільному зв'язку.

---

## 1. Автоматичний білд через Cloudflare Pages Dashboard

1. Увійдіть у [Cloudflare Dashboard](https://dash.cloudflare.com/) -> **Compute (Workers & Pages)** -> **Create application** -> **Pages** -> **Connect to Git**.
2. Оберіть репозиторій проєкту.
3. Вкажіть налаштування збірки:
   * **Framework preset:** `Vite`
   * **Build command:** `pnpm --filter @crm/checkout build`
   * **Build output directory:** `apps/checkout/dist`
   * **Root directory:** `/` (корінь монорепозиторію)
4. Змінні оточення (Environment Variables):
   * `NODE_VERSION`: `20` або `22`
   * `PNPM_VERSION`: `12.11.2`
   * `VITE_API_URL`: `https://api.myservice.ua`

---

## 2. Налаштування власного домену (Custom Domain)

1. У панелі створеного проєкту Pages перейдіть у вкладку **Custom domains**.
2. Натисніть **Set up a custom domain** та вкажіть `pay.myservice.ua`.
3. Cloudflare автоматично створить CNAME-запис у DNS та видасть безкоштовний SSL-сертифікат.

---

## 3. SPA Routing та Кешування

* Файл `apps/checkout/public/_redirects` (`/*  /index.html  200`) автоматично копіюється в білд і забезпечує коректну роботу прямих посилань на замовлення (`pay.myservice.ua/:id`).
* Файл `apps/checkout/public/_headers` налаштовує безпечні заголовки та кешування статичних асетів (`/assets/*`) строком на 1 рік (`immutable`).
