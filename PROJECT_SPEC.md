# Project Specification & Implementation Blueprint
## Social Direct CRM & Fast-Checkout (InstaPay / DirectFlow)

> **Статус документа:** Living Master Document (Single Source of Truth)  
> **Версія:** 1.0.0 (Greenfield Architecture)  
> **Дата створення:** Жовтень 2026  
> **Ціль:** Документ фіксує фінальні архітектурні рішення після фази брейнштормінгу, слугує дорожньою картою розробки та актуалізується по мірі прогресу.

---

## 1. Концепція продукту та бізнес-цілі

### 1.1. Опис проблеми (Problem Statement)
Продажі через Instagram Direct в Україні супроводжуються високим рівнем операційної рутини:
1. **Ручне скидання IBAN / карток:** тривале листування, очікування переказу, втрата імпульсивних покупок.
2. **Ручний збір даних доставки:** опитування покупця щодо ПІБ, телефону, міста та номера відділення Нової Пошти, що призводить до помилок при ручному внесенні.
3. **Ручне формування ТТН:** необхідність копіювати дані з чату в кабінет Нової Пошти для кожної посилки.
4. **Хаос у комунікації:** продавці змушені постійно перемикатися між додатком Instagram, онлайн-банкінгом та кабінетом перевізника.

### 1.2. Продуктове рішення (Solution)
**Social Direct CRM & Fast-Checkout** — це спеціалізований робочий хаб (Social Commerce CRM) для малого та середнього бізнесу в Instagram:
* **Для продавця:** єдиний PWA-кабінет (розділи: *Чати*, *Замовлення*, *Налаштування*). Усі вхідні повідомлення з Direct надходять у реальному часі. Продавець створює посилання на оплату безпосередньо у вікні чату в 1 клік.
* **Для покупця:** миттєвий чекаут через Instagram In-App Browser (завантаження до 1 сек, бандл до 50–70 КБ). Автокомпліт міст/відділень Нової Пошти та оплата через Apple Pay / Google Pay / Monobank.
* **Автоматизація після оплати:** вебхук від банку автоматично змінює статус замовлення, генерує експрес-накладну (ТТН) в API Нової Пошти, відправляє трек-номер покупцю прямо в чат Direct та оновлює статус у кабінеті продавця.

---

## 2. Скоуп проєкту (Scope Definition)

### 2.1. Входить у MVP
* [x] **Авторизація продавця:** вхід через Instagram Graph API (Business Login) або безпечне збереження API-ключів на старті.
* [x] **Онбординг та налаштування:** підключення токенів Monobank Acquiring та API-ключа Нової Пошти (з вибором контрагента та адреси відправки).
* [x] **PWA-хаб продавця:**
  * **Чати (Direct):** перегляд контактів, історія переписки, надсилання повідомлень, live-оновлення через WebSocket/SSE.
  * **1-Click Invoice:** формування рахунку на фіксовану суму з описом прямо з чату.
  * **Замовлення:** реєстр транзакцій, статуси оплат, перегляд створених ТТН, швидкий друк маркувальних стікерів (PDF/термодрук).
* [x] **Публічний ультралегкий чекаут (`pay.domain`):** форма введення ПІБ, валідованого номера телефону (+380), вибір міста та відділення/поштомату НП з автокомплітом, ініціалізація інвойсу Monobank.
* [x] **Асинхронний бекенд-пайплайн:**
  * Обробка вебхуків Meta та банку з перевіркою підписів та ідемпотентністю.
  * Черга задач (BullMQ) для автостворення ТТН у Новій Пошті.
  * Автоматичне повідомлення покупцю в Direct з номером ТТН.
* [x] **Маркетинговий лендінг (`domain`):** опис переваг, інтерактивний калькулятор вигоди, тарифи, CTA на реєстрацію.

### 2.2. Беклог на наступні версії (Виключено з MVP)
* **AI-агент / Режим «Автопілот» (AI Sales Agent):** автономні консультації в Direct, визначення наміру покупки та автоматична генерація лінка на оплату з передачею діалогу людині при ескалації.
* Повноцінний каталог товарів (фотографії, категорії, характеристики, розмірні сітки).
* Складський облік (залишки, резерви, блокування рядків у БД).
* Сценарій дропів через коментарі під постами («Drop / Бронь» з таймерами на 15 хв).
* Кошик на кілька товарів одночасно або кабінет покупця.
* Інтеграція додаткових перевізників (Укрпошта, Meest) та платіжних систем (LiqPay, WayForPay).

---

## 3. Доменна структура та призначення клієнтів

| Домен / Піддомен | Призначення | Технічний стек | Хостинг |
| :--- | :--- | :--- | :--- |
| **`myservice.ua`** | Маркетинговий лендінг (Landing Page), презентація продукту, калькулятор економії, лідогенерація. | Vite + React (або Astro) + Tailwind CSS | Cloudflare Pages (статичний CDN) |
| **`app.myservice.ua`** | PWA-кабінет продавця (Seller Hub): Чати Direct, генерація рахунків, реєстр оплат/ТТН, налаштування. | Vite + React + Tailwind CSS + HeroUI + Lucide | Cloudflare Pages (PWA SPA) |
| **`pay.myservice.ua`** | Ультралегкий чекаут покупця (In-App Checkout) для відкриття всередині Instagram WebView (цільовий бандл 50–70 КБ). | Vite + React + Tailwind CSS (мінімальний runtime, без важких анімацій) | Cloudflare Pages |
| **`api.myservice.ua`** | Центральний бекенд (Core API, API Gateway, черги, вебхуки, WebSocket-сервер). | Node.js, Fastify, TypeScript, Drizzle ORM, BullMQ | Hetzner Cloud VPS (Ubuntu + Coolify / Docker) |

---

## 4. Системна архітектура та компонентна діаграма

```mermaid
flowchart TD
    subgraph Clients["Клієнтські інтерфейси (Cloudflare Pages)"]
        Landing["myservice.ua<br/>(Маркетинговий лендінг)"]
        Dashboard["app.myservice.ua<br/>(PWA-кабінет продавця)"]
        Checkout["pay.myservice.ua<br/>(In-App Чекаут покупця)"]
    end

    subgraph Backend["Бекенд-інфраструктура (Hetzner VPS / Coolify)"]
        Fastify["api.myservice.ua<br/>Fastify API Engine (Node.js + TypeScript)"]
        WS["WebSocket Gateway<br/>(@fastify/websocket)"]
        BullMQ["BullMQ Worker Engine<br/>(Асинхронні фонові задачі)"]
        Redis[("Redis<br/>Кеш + Черги BullMQ")]
        Postgres[("PostgreSQL<br/>Drizzle ORM")]
    end

    subgraph External["Зовнішні сервіси"]
        Meta["Meta Graph API<br/>(Instagram Webhooks & Send API)"]
        Mono["Monobank Acquiring API<br/>(Invoices & Webhooks)"]
        NP["Nova Poshta API<br/>(Довідники & Створення ТТН)"]
    end

    Dashboard <-->|WebSocket: Live-чати та статуси| WS
    Dashboard -->|HTTPS REST| Fastify
    Checkout -->|HTTPS REST| Fastify
    Landing -->|CTA Реєстрація| Dashboard

    Fastify <--> WS
    Fastify --> Postgres
    Fastify --> Redis
    BullMQ <--> Redis
    BullMQ --> Postgres

    Meta -->|POST /api/webhooks/meta| Fastify
    Mono -->|POST /api/webhooks/monobank| Fastify
    BullMQ -->|Створення ТТН| NP
    BullMQ -->|Відправка повідомлення в Direct| Meta
    Fastify -->|Ініціалізація інвойсу| Mono
    Fastify -->|Пошук міст/відділень| NP
```

---

## 5. Технологічний стек та обґрунтування рішень (ADR)

### 5.1. Бекенд
* **Node.js + TypeScript + Fastify:**
  * *Чому Fastify замість NestJS:* мінімальний оверхед на роутинг, миттєва серіалізація JSON (`fast-json-stringify`), холодний старт ~100–200 мс, споживання пам'яті лише ~30–50 МБ. Мета-вебхуки вимагають відповіді `200 OK` до 3 секунд — Fastify відповідає за 15–25 мс.
  * *Чому без NestJS boilerplate:* чистий функціональний підхід без важких декораторів `@Controller()`, фабрик модулів та рефлексії `reflect-metadata`.
* **PostgreSQL + Drizzle ORM:**
  * *Чому Drizzle замість TypeORM/Prisma:* TypeORM страждає від хронічних проблем мейнтейнансу та слабкої типізації `QueryBuilder`. Prisma тягне важкі бінарники Rust. Drizzle — тонкий, 100% типобезпечний SQL-білдер із нульовим оверхедом і автогенерацією схем валідації (`drizzle-zod`).
  * *Чому збережено PostgreSQL для MVP (замість без-БД/JWT):* Банки при надсиланні вебхука про оплату не повертають довільні параметри URL. Щоб зв'язати `payment_id` банку з `instagram_recipient_id`, зберегти адресу доставки під час 3D-Secure та гарантувати ідемпотентність вебхуків (уникнути подвійного створення ТТН), надійне реляційне сховище є обов'язковим.
* **Redis + BullMQ:**
  * Буферизація вхідних вебхуків Meta для захисту від пікових навантажень.
  * Асинхронне виконання повільних HTTP-запитів (створення ТТН у Новій Пошті, відправка повідомлень у Meta Send API) з експоненційним retry при помилках.
  * Кешування міст і популярних відділень Нової Пошти для зменшення навантаження на API перевізника.

### 5.2. Фронтенд
* **Кабінет продавця (`app.myservice.ua`):** Vite + React + HeroUI (NextUI) + Tailwind CSS + Lucide Icons. HeroUI надає дорогий, естетичний вигляд компонентів «з коробки», модалки, таби та елементи керування.
* **Чекаут покупця (`pay.myservice.ua`):** Vite + React + чистий Tailwind CSS (з легкими примітивами Radix UI). Жодних важких бібліотек анімацій (Framer Motion) для збереження ультралегкого бандла (~40–50 КБ gzipped), що критично для вбудованого браузера Instagram на слабкому 3G.
* **Стейт-менеджмент та форми:** TanStack Query v5 (фонове оновлення, кешування), React Hook Form, Zod.

---

## 6. Модель даних (Drizzle ORM Schema)

Схема побудована за принципом Lean MVP: мінімальна кількість пласких таблиць для високої швидкості запуску із закладеним полем `metadata (JSONB)` для безболісного майбутнього переходу до каталогу та складського обліку.

```typescript
// packages/db/src/schema.ts
import { pgTable, text, integer, timestamp, jsonb, pgEnum, boolean } from 'drizzle-orm/pg-core';

// 1. Статуси замовлення (State Machine)
export const orderStatusEnum = pgEnum('order_status', [
  'DRAFT',      // Лінк згенеровано продавцем, очікує переходу покупця
  'PROCESSING', // Покупець заповнив контакти/доставку, перейшов до оплати
  'PAID',       // Оплату підтверджено банком, ТТН згенеровано
  'FAILED'      // Помилка оплати або скасовано
]);

// 2. Продавці (Sellers)
export const sellers = pgTable('sellers', {
  id: text('id').primaryKey(), // CUID або nanoid
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  igUserId: text('ig_user_id').unique(), // Scoped ID з Instagram Graph API
  igUsername: text('ig_username'),
  igAccessToken: text('ig_access_token'),
  
  // Інтеграційні ключі
  npApiKey: text('np_api_key'),
  npSenderRef: text('np_sender_ref'),             // Ref контрагента відправника
  npContactSenderRef: text('np_contact_sender_ref'), // Ref контактної особи
  npDefaultCityRef: text('np_default_city_ref'),
  monoToken: text('mono_token'),
  
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
});

// 3. Діалоги Instagram (Conversations)
export const conversations = pgTable('conversations', {
  id: text('id').primaryKey(), // Scoped conversation ID від Meta
  sellerId: text('seller_id').notNull().references(() => sellers.id, { onDelete: 'cascade' }),
  customerIgId: text('customer_ig_id').notNull(),
  customerUsername: text('customer_username'),
  lastMessageText: text('last_message_text'),
  lastMessageAt: timestamp('last_message_at').defaultNow().notNull(),
  isWithin24hWindow: boolean('is_within_24h_window').default(true).notNull(),
  isAutopilotEnabled: boolean('is_autopilot_enabled').default(false).notNull() // Перемикач режиму ШІ-автопілоту для діалогу
});

// 4. Повідомлення чату (Messages)
export const messages = pgTable('messages', {
  id: text('id').primaryKey(), // MID повідомлення від Meta або внутрішній ID
  conversationId: text('conversation_id').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
  senderType: text('sender_type').notNull(), // 'CUSTOMER' | 'SELLER' | 'SYSTEM' | 'AI_AGENT'
  text: text('text'),
  orderId: text('order_id'), // Посилання на order, якщо це картка рахунку
  createdAt: timestamp('created_at').defaultNow().notNull()
});

// 5. Замовлення та доставка (Orders)
export const orders = pgTable('orders', {
  id: text('id').primaryKey(), // Короткий slug для URL (напр. "k9x2w1")
  sellerId: text('seller_id').notNull().references(() => sellers.id),
  conversationId: text('conversation_id').references(() => conversations.id),
  igRecipientId: text('ig_recipient_id').notNull(),
  
  // Фінанси та опис товару
  amount: integer('amount').notNull(), // Сума в копійках (120000 = 1200.00 грн)
  description: text('description'),    // Назва товару/опис (напр. "Светр беж M")
  
  // Дані доставки (заповнює покупець на чекауті)
  customerName: text('customer_name'),
  customerPhone: text('customer_phone'),
  deliveryCityRef: text('delivery_city_ref'),
  deliveryCityName: text('delivery_city_name'),
  deliveryWarehouseRef: text('delivery_warehouse_ref'),
  deliveryWarehouseNum: text('delivery_warehouse_num'),
  
  // Статус та інтеграційні результати
  status: orderStatusEnum('status').default('DRAFT').notNull(),
  paymentId: text('payment_id'), // Invoice ID від Monobank
  ttnNumber: text('ttn_number'), // Згенерований номер ТТН Нової Пошти
  
  // Поле для майбутнього розширення (знижки, промокоди, кастомні поля без міграцій)
  metadata: jsonb('metadata').$type<Record<string, unknown>>().default({}),
  
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
});
```

---

## 7. Наскрізний сценарій взаємодії (End-to-End User Flow)

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Покупець (Instagram Direct)
    actor Seller as Продавець (PWA Dashboard)
    participant Fastify as Fastify Backend (API)
    participant DB as PostgreSQL (Drizzle)
    participant Queue as Redis + BullMQ
    participant Mono as Monobank API
    participant NP as Nova Poshta API
    participant Meta as Meta Graph API

    Customer->>Meta: Повідомлення: "Хочу цей светр M"
    Meta->>Fastify: POST /api/webhooks/meta
    Fastify->>DB: Зберегти повідомлення
    Fastify->>Seller: WebSocket push: нове повідомлення в чаті
    
    Seller->>Fastify: POST /api/orders/quick-link { amount: 120000, desc: "Светр M" }
    Fastify->>DB: INSERT order (status: DRAFT)
    Fastify->>Meta: Send Direct Message: "Ваш рахунок: pay.myservice.ua/k9x2w1"
    Meta->>Customer: Отримує повідомлення з лінком

    Customer->>Fastify: Відкриває pay.myservice.ua/k9x2w1 у WebView
    Fastify-->>Customer: GET /api/checkout/:id (сума, опис, назва магазину)
    Customer->>Fastify: POST /api/checkout/:id/pay (ПІБ, телефон, місто, відділення НП)
    Fastify->>DB: UPDATE order (status: PROCESSING, контакти, доставка)
    Fastify->>Mono: Створення інвойсу (/api/merchant/invoice/create)
    Mono-->>Fastify: Повертає paymentUrl
    Fastify-->>Customer: Редирект на оплату (Apple Pay / Mono)

    Customer->>Mono: Підтвердження оплати
    Mono->>Fastify: POST /api/webhooks/monobank (status: success)
    Fastify->>DB: UPDATE order (status: PAID, paymentId)
    Fastify->>Queue: jobs.add('create-ttn-and-notify', { orderId })
    Fastify-->>Mono: 200 OK

    Queue->>NP: Створення експрес-накладної (InternetDocument/save)
    NP-->>Queue: Номер ТТН: 20450912345678
    Queue->>DB: Зберегти ttn_number
    Queue->>Meta: Send Direct Message: "Дякуємо за оплату! Ваша ТТН: 20450912345678"
    Meta->>Customer: Отримує номер ТТН у чаті
    Queue->>Seller: WebSocket push: Оновлення статусу замовлення та друк ТТН
```

---

## 8. Специфікація API ендпоінтів

### 8.1. Real-Time & Webhooks
* `GET /api/ws` — WebSocket з'єднання для кабінету продавця (push повідомлень у чаті, зміна статусів замовлень).
* `GET /api/webhooks/meta` — верифікація токена Meta Webhook (Challenge check).
* `POST /api/webhooks/meta` — отримання вхідних повідомлень/подій Instagram. Відповідає `200 OK` за < 50 мс, скидаючи тіло у чергу BullMQ `meta-incoming`.
* `POST /api/webhooks/monobank` — обробник результату оплати. Валідує ECDSA-підпис банку, переводить замовлення в `PAID`, ставить задачу генерації ТТН у BullMQ.

### 8.2. Кабінет продавця (`app.myservice.ua`)
* `GET /api/conversations` — список діалогів продавця з прев'ю останнього повідомлення та статусом 24-годинного вікна.
* `GET /api/conversations/:id/messages` — історія повідомлень конкретного чату.
* `POST /api/conversations/:id/send` — відправка звичайного текстового повідомлення клієнту через Meta Send API.
* `POST /api/orders/quick-link` — створення рахунку з чату: генерує запис `orders`, формує посилання `pay.myservice.ua/:id` та автоматично відправляє його покупцю в Direct.
* `GET /api/orders` — реєстр усіх замовлень із фільтрацією за статусами (`DRAFT`, `PROCESSING`, `PAID`, `FAILED`), пошуком за ТТН та покупцем.
* `GET /api/orders/:id/ttn-print` — отримання PDF-стрічки наклейки або посилання на друк накладної Нової Пошти.
* `POST /api/settings` — перевірка та збереження API-ключів Monobank і Нової Пошти, вибір даних відправника.

### 8.3. Публічний чекаут (`pay.myservice.ua`)
* `GET /api/checkout/:id` — отримання публічної інформації про замовлення (сума, назва магазину, опис речі).
* `GET /api/delivery/novaposhta/cities?query=...` — пошук міст для автокомпліту (з кешуванням у Redis на 24 години).
* `GET /api/delivery/novaposhta/warehouses?cityRef=...&type=...` — список відділень та поштоматів для вибраного міста.
* `POST /api/checkout/:id/pay` — валідація даних одержувача (ПІБ, телефон +380, місто, склад), оновлення замовлення, реєстрація інвойсу в Monobank, повернення `paymentUrl`.

---

## 9. Технічні обмеження та безпека платформ

### 9.1. Обмеження Meta Graph API
1. **Необхідні дозволи (Permissions):**
   * `instagram_basic` — доступ до профілю.
   * `instagram_manage_messages` — доступ до читання та відправки Direct-повідомлень.
   * `pages_manage_metadata` — підписка на вебхуки подій сторінки.
2. **24-годинне вікно комунікації (Standard Messaging Window):**
   * Відповідати клієнту в Direct дозволено лише впродовж 24 годин з моменту його останнього повідомлення.
   * Якщо вікно закрите, кнопка відправки в інтерфейсі блокується з попередженням: *«24-годинне вікно закрито. Очікуйте повідомлення від клієнта»*.
3. **Відсутність історичного бекфілу (Backfill):**
   * Meta не надає API для одномоментного вивантаження історії за минулі роки. Діалоги у системі наповнюються поступово з моменту підключення вебхука.
4. **Meta App Review:**
   * Перед виходом у публічний продакшен застосунок має пройти модерацію Meta (запис скринкасту сценарію, політика конфіденційності, бізнес-верифікація).

### 9.2. Безпека платежів та логістики
1. **Ідемпотентність вебхуків:**
   * Monobank надсилає повторні вебхуки у разі затримок мережі. Обробка побудована на базі транзакційного прапорця `order.status === 'PAID'` — якщо замовлення вже оплачене, повторний вебхук ігнорується, що виключає дублювання накладних у Новій Пошті.
2. **Валідація підписів:**
   * Кожен вебхук Meta перевіряється за заголовком `X-Hub-Signature-256` (HMAC SHA256 з App Secret).
   * Кожен вебхук Monobank перевіряється за публічним ключем банку (`X-Sign`).
3. **Шифрування ключів інтеграцій:**
   * Токени Monobank та API-ключі Нової Пошти шифруються симетричним алгоритмом (AES-256-GCM) перед записом у базу даних.

---

## 10. Архітектура розширення: AI-Агент та Режим «Автопілот» (Future Extension)

Для підтримки майбутнього переходу CRM у режим автономного продавця (AI Co-Pilot / Autopilot) в архітектурі системи закладено такі принципи:

```mermaid
flowchart TD
    ClientMsg["Клієнт пише в Direct"] --> MetaWebhook["Meta Webhook"]
    MetaWebhook --> FastifyBackend["Fastify API"]
    FastifyBackend --> CheckMode{"isAutopilotEnabled == true?"}

    CheckMode -->|Ні (Ручний режим)| NotifySeller["WebSocket Push продавцю<br/>(Очікує ручної відповіді)"]
    CheckMode -->|Так (Автопілот)| BullQueue["Черга BullMQ: ai-agent-queue"]

    BullQueue --> AIAgent["AI Sales Agent Engine<br/>(LLM + Контекст діалогу + FAQ)"]
    AIAgent --> ActionDecision{"Рішення AI Агента"}

    ActionDecision -->|Відповідь на питання| SendText["Meta Send API: відповідь клієнту<br/>(senderType: AI_AGENT)"]
    ActionDecision -->|Готовність купити| CallTool["Виклик Tool: create_quick_link()"]
    ActionDecision -->|Складне питання / Ескалація| Handover["Tool: handover_to_human()<br/>Вимкнути автопілот + Push продавцю"]

    CallTool --> GenOrder["Генерація orders запису"]
    GenOrder --> SendInvoice["Відправка pay.myservice.ua/:id у Direct"]
```

### 10.1. Принцип роботи та гнучкість керування
1. **Рівні активації автопілоту:**
   * **Глобальний (для магазину):** можливість увімкнути автопілот, наприклад, у неробочі години (вночі чи на вихідних) або на постійній основі.
   * **Локальний (на рівні діалогу):** поле `conversations.isAutopilotEnabled`. Продавець може будь-якої миті перехопити чат вручну в кабінеті — як тільки продавець сам пише повідомлення в чат, автопілот для цього діалогу автоматично ставиться на паузу.
2. **Асинхронна черга (BullMQ):**
   * Обробка запитів до LLM (Gemini / Anthropic / OpenAI) вимагає 1–3 секунд. Вхідний вебхук Meta негайно квитується `200 OK`, а повідомлення передається у фонову чергу `ai-agent-queue`.
3. **Tool Calling (Function Calling) агента:**
   * `create_quick_link(amount, description)`: коли клієнт погоджується на покупку («Беру бежевий світшот M»), ШІ-агент викликає цю функцію, формує лінк `pay.myservice.ua/:id` та надсилає його в чат з інструкцією оплати.
   * `get_delivery_terms()`: надання інформації про способи доставки (терміни, тарифи Нової Пошти).
   * `handover_to_human(reason)`: вимкнення автопілоту та тривожне сповіщення продавцю, якщо клієнт незадоволений або ставить питання поза компетенцією моделі.
4. **Прозорість у кабінеті продавця:**
   * Усі згенеровані ШІ відповіді маркуються як `senderType = 'AI_AGENT'`.
   * У вебкабінеті такі повідомлення відображаються з іконкою робота `🤖`, щоб продавець завжди бачив, що відповів асистент, а що писала людина.

---

## 11. Структура монорепозиторію

```text
my-checkout-platform/
├── apps/
│   ├── landing/          # myservice.ua (Astro / Vite + React)
│   ├── dashboard/        # app.myservice.ua (Vite + React + HeroUI PWA)
│   ├── checkout/         # pay.myservice.ua (Vite + React ультралегкий бандл)
│   └── api/              # api.myservice.ua (Fastify + TypeScript + BullMQ)
├── packages/
│   ├── db/               # Схеми Drizzle ORM, клієнт PostgreSQL, міграції
│   ├── shared/           # Загальні типи (DTO, статуси, типи Нової Пошти)
│   ├── validation/       # Zod-схеми для форм чекауту, замовлень та налаштувань
│   └── tsconfig/         # Базові конфігурації TypeScript
├── package.json          # pnpm workspaces / Turborepo root
├── pnpm-workspace.yaml
└── turbo.json
```

---

## 12. Дорожня карта реалізації (5 Спринтів)

### Спринт 1: Базова інфраструктура, Монорепо та БД
- [x] **1.1. Інфраструктура:** Запуск локального середовища в OrbStack/Docker (PostgreSQL 16 та Redis 7), підготовка продакшен Dockerfile та інструкції для Hetzner/Coolify.
- [x] **1.2. Робоче середовище:** Ініціалізація `pnpm` монорепозиторію та налаштування `turborepo`.
- [x] **1.3. База даних:** Створення пакету `packages/db`, опис таблиць (`sellers`, `conversations`, `messages`, `orders`) у Drizzle ORM, генерація та накат початкової міграції.
- [x] **1.4. Каркас бекенда:** Створення Fastify застосунку в `apps/api`, налаштування плагінів `@fastify/cors`, підключення пулу Drizzle та клієнта Redis.

### Спринт 2: Інтеграції з API, черги та вебхуки
- [x] **2.1. Клієнт Нової Пошти:** Реалізація бекенд-модуля для пошуку міст/відділень та методу створення накладної (`InternetDocument/save`), кешування міст і відділень у Redis.
- [x] **2.2. Клієнт Monobank Acquiring:** Метод створення інвойсу (`/api/merchant/invoice/create`), верифікація ECDSA-підпису вебхука з публічним ключем банку, ідемпотентний обробник результату оплати.
- [x] **2.3. BullMQ Worker Engine:** Створення черги та воркера `create-ttn-and-notify` з механізмом повторних спроб (exponential backoff).
- [x] **2.4. Meta Graph API Webhook:** Ендпоінт валідації Challenge токена, перевірка HMAC SHA256 підпису, асинхронна черга прийому повідомлень у BullMQ та автоматична відправка сповіщень у Direct через Send API.

### Спринт 3: Публічний ультралегкий чекаут (`pay.myservice.ua`)
- [x] **3.1. Ініціалізація проєкту:** Налаштування мінімалістичного Vite + React + Tailwind застосунку в `apps/checkout` на базі `proto/pay.html`.
- [x] **3.2. Компоненти доставки:** Поле вибору міста з debounce-пошуком Нової Пошти, швидкі міста, випадаючий список відділень/поштоматів та іконка вантажівки.
- [x] **3.3. Валідація форми:** Валідація ПІБ та номера телефону українських операторів (+380) за допомогою Zod (`@crm/validation`).
- [x] **3.4. Оплата:** Інтеграція ініціалізації платежу через `POST /api/checkout/:id/pay` та автоматичний перехід на еквайринг Monobank.
- [x] **3.5. CI/CD:** Налаштування SPA routing (`_redirects`, `_headers`) та інструкції для деплою на Cloudflare Pages для домену `pay.myservice.ua`.

### Спринт 4: Кабінет продавця (`app.myservice.ua`)
- [x] **4.1. Авторизація та каркас кабінету:** Створення застосунку в `apps/dashboard` (Vite + React + чистий Tailwind CSS без HeroUI за рішенням замовника).
- [x] **4.2. Розділ «Чати»:**
  * Список діалогів з аватарами, часом останнього повідомлення, пошуком та індикатором 24h вікна.
  * Вікно активного листування з повідомленнями клієнта та продавця.
  * Швидке створення рахунку над полем вводу (сума + назва товару -> генерація лінка на оплату в 1 клік).
  * Інтерактивна картка рахунку з кнопкою «⚡ Симулювати успішну оплату» для миттєвої перевірки.
- [x] **4.3. Розділ «Замовлення»:** Реєстр усіх замовлень зі статусами (`Очікує оплати`, `Оплачено • ТТН готова`), фільтри (`Всі`, `Оплачено`, `Очікує оплати`), кнопки швидкого копіювання ТТН та лінка, друк маркування.
- [x] **4.4. Розділ «Налаштування»:** Форма введення токенів Monobank та API-ключа Нової Пошти, адреса відправника, стан підключення Instagram Direct.
- [x] **4.5. Інфраструктура деплою:** Конфігурація SPA-роутингу (`_redirects`, `_headers`) для Cloudflare Pages під доменом `app.myservice.ua`.

### Спринт 5: Лендінг, Meta Review та наскрізне E2E тестування
- [ ] **5.1. Маркетинговий лендінг:** Розробка сторінки `myservice.ua` (Hero секція, калькулятор вигоди, тарифи, FAQ, CTA реєстрації).
- [ ] **5.2. Наскрізне E2E тестування:** Перевірка повного циклу від вхідного повідомлення в Direct до отримання покупцем ТТН після тестової оплати в пісочниці.
- [ ] **5.3. Підготовка до Meta App Review:** Запис демонстраційного відео (скринкасту), складання інструкцій тестувальника Meta для отримання прав `instagram_manage_messages`.

---

## 13. Журнал змін та рішень (Changelog & Decision Log)

* **2026-10-15 (v1.2.0):**
  * Реалізовано Спринт 4: розроблено кабінет продавця `apps/dashboard` (`app.myservice.ua`) на базі `proto/app.html`.
  * Затверджено рішення про відмову від HeroUI на користь чистого, легковантажного Tailwind CSS для збереження швидкості та легкості кабінету.
  * Реалізовано бекенд-ендпоінти для діалогів (`/api/conversations`), виставлення рахунків прямо з чату, реєстру замовлень (`/api/orders`) та налаштувань (`/api/seller/settings`).
* **2026-10-15 (v1.1.0):**
  * Додано розділ 10: Архітектура ШІ-агента та режиму «Автопілот» (AI Sales Co-pilot / Full Autopilot).
  * Доповнено схему бази даних: додано поле `conversations.isAutopilotEnabled` та тип відправника `AI_AGENT` у `messages.senderType`.
  * Зафіксовано архітектурні інструменти моделі (Tool Calling: генерація рахунку, FAQ, ескалація людині `handover_to_human`).
* **2026-10-15 (v1.0.0):**
  * Створено початковий документ специфікації на основі фінального брейнштормінгу.
  * Затверджено стек: Fastify + Drizzle ORM + PostgreSQL + Redis/BullMQ (бекенд), Vite + React + HeroUI / Tailwind (фронтенди).
  * Затверджено поділ на 3 клієнтські домени (`myservice.ua`, `app.myservice.ua`, `pay.myservice.ua`).
  * Сформовано Lean схему БД з 4 таблиць (`sellers`, `conversations`, `messages`, `orders`) з полем `metadata` на майбутнє.
