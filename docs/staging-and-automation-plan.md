# Покроковий план: Staging-оточення та E2E Автотести (Playwright + Coolify + CI/CD)

> **Мета:** Створити ізольоване тестове середовище (Staging) та автоматизований конвеєр перевірки коду (CI/CD + Playwright), щоб унеможливити збої, баги та втрату даних на продакшені.  
> **Бюджет:** 0 грн ($0) — 100% у межах безкоштовних лімітів та наявного VPS.  
> **Час реалізації:** ~1.5–2 години.

---

## 🏗 Архітектурна схема релізного циклу

```mermaid
flowchart TD
    subgraph Local["1. Локальна розробка"]
        Dev["Розробка нової фічі"] --> Branch["Гілка: feature/* або staging"]
    end

    subgraph CI["2. GitHub Actions (Безкоштовно)"]
        Branch -->|Push / Pull Request| PreChecks["Type Check + Unit Tests (vitest)"]
        PreChecks -->|Успішно| E2E["Playwright E2E (Мобільний чекаут + Кабінет)"]
    end

    subgraph Staging["3. Staging-оточення (Coolify + Cloudflare)"]
        E2E -->|Всі тести зелені| DeployStaging["Автодеплой на Staging"]
        DeployStaging --> StagingAPI["staging-api.indirect.biz"]
        DeployStaging --> StagingDB[("indirect_staging_db")]
        DeployStaging --> StagingPay["staging-pay.indirect.biz"]
        DeployStaging --> StagingApp["staging-app.indirect.biz"]
    end

    subgraph QA["4. Ручна перевірка фічі"]
        StagingPay --> ManualQA["Перевірка в реальному телефоні / WebView"]
        ManualQA -->|Все працює ідеально| MergePR["Мердж у гілку main"]
    end

    subgraph Production["5. Production (Coolify + Cloudflare)"]
        MergePR --> ProdDeploy["Реліз на Продакшен"]
        ProdDeploy --> ProdAPI["api.indirect.biz"]
        ProdDeploy --> ProdPay["pay.indirect.biz"]
        ProdDeploy --> ProdApp["app.indirect.biz"]
    end
```

---

## 📋 Етап 1: Налаштування Staging-оточення в Coolify та Cloudflare

### Крок 1.1. База даних Staging у Coolify
1. Відкрийте панель Coolify $\to$ **Projects** $\to$ відкрийте поточний проєкт.
2. Створіть нове оточення: натисніть `+ Environment` $\to$ назва: `staging`.
3. У середовищі `staging` створіть базу даних PostgreSQL:
   - **Name:** `indirect-postgres-staging`
   - **Database Name:** `indirect_staging_db`
   - **User:** `indirect_staging_user`
   - **Password:** згенеруйте надійний пароль.
4. Створіть Redis (або використовуйте окремий префікс/індекс наявної бази):
   - **Name:** `indirect-redis-staging`

### Крок 1.2. Розгортання Staging Backend API в Coolify
1. У середовищі `staging` додайте новий ресурс: **+ New Resource** $\to$ оберіть ваш GitHub репозиторій.
2. Вкажіть параметри:
   - **Branch:** `staging`
   - **Build Pack:** `Dockerfile`
   - **Dockerfile Location:** `./apps/api/Dockerfile`
   - **Domains:** `https://staging-api.indirect.biz` (Coolify автоматично створить SSL Let's Encrypt).
3. Змінні оточення (Environment Variables):
   ```env
   NODE_ENV=production
   PORT=3000
   HOST=0.0.0.0
   DATABASE_URL=postgresql://indirect_staging_user:<PASSWORD>@indirect-postgres-staging:5432/indirect_staging_db
   REDIS_URL=redis://indirect-redis-staging:6379
   CORS_ORIGINS=https://staging-pay.indirect.biz,https://staging-app.indirect.biz,https://staging.indirect.biz
   APP_SECRET=<НОВИЙ_ЗГЕНЕРОВАНИЙ_32_СИМВ_СЕКРЕТ>
   META_APP_ID=28993465816942067
   META_APP_SECRET=<ВАШ_META_APP_SECRET>
   MONO_TOKEN=<ТЕСТОВИЙ_АБО_ОСНОВНИЙ_ТОКЕН>
   APP_ENV=staging
   AUTOPILOT_ROLLOUT=early_access
   ```
   `APP_ENV=staging` дозволяє `pnpm --filter @crm/api autopilot:admin seed <sellerId>` (на production — `APP_ENV=production`, сід відхиляється). `AUTOPILOT_ROLLOUT` (`off` | `early_access` | `all`) — етап розгортання Автопілота; на production `off` до кроку 2 роадмапу.
4. У вкладці **Post-deployment Commands** або в Terminal додайте виконання міграцій:
   ```bash
   pnpm db:migrate
   ```

### Крок 1.3. Налаштування Staging для фронтендів у Cloudflare Pages
1. У панелі Cloudflare Dashboard $\to$ **Compute (Workers & Pages)**.
2. У наявних проєктах чекауту (`pay.indirect.biz`) та кабінету (`app.indirect.biz`):
   - У розділі **Settings** $\to$ **Builds & deployments** $\to$ **Preview branch controls** увімкніть авто-деплой гілки `staging`.
   - У розділі **Environment variables (Preview)** вкажіть:
     - `VITE_API_URL`: `https://staging-api.indirect.biz`
   - Лише для кабінету (`app.indirect.biz`): `VITE_AUTOPILOT_DEMO` — показ Автопілота в демо-режимі (`?demo=true`). Не задано / `false` на всіх середовищах; `true` лише коли Автопілот відкрито для всіх продавців (етап `all`).
3. У вкладці **Custom Domains** додайте піддомени:
   - `staging-pay.indirect.biz`
   - `staging-app.indirect.biz`

### Крок 1.4. Оновлення налаштувань Instagram (Meta for Developers)
1. Зайдіть у [Meta for Developers](https://developers.facebook.com/) $\to$ ваш додаток.
2. Перейдіть: **Instagram** $\to$ **Basic Display** (або **Instagram Login Settings**).
3. У поле **Valid OAuth Redirect URIs** додайте:
   ```text
   https://staging-app.indirect.biz/
   https://staging-app.indirect.biz
   ```
4. Натисніть **Save Changes**. Тепер авторизація через Instagram працює і на тестовому домені.

---

## 🎭 Етап 2: Впровадження Playwright у монорепозиторій

### Крок 2.1. Встановлення Playwright
Створюємо окремий пакет автотестів `apps/e2e`:
```bash
pnpm add -D -w @playwright/test
```

### Крок 2.2. Конфігурація Playwright (`apps/e2e/playwright.config.ts`)
```ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [['html', { open: 'never' }], ['list']],
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    // 1. Пріоритет: мобільний чекаут (Instagram In-App WebView)
    {
      name: 'Mobile Checkout (iPhone 14 Safari)',
      use: { ...devices['iPhone 14'] },
      testMatch: /.*checkout\.spec\.ts/,
    },
    // 2. Кабінет продавця (Desktop)
    {
      name: 'Dashboard Desktop (Chrome)',
      use: { ...devices['Desktop Chrome'] },
      testMatch: /.*dashboard\.spec\.ts/,
    },
  ],
});
```

### Крок 2.3. Пріоритетні сценарії автотестів (Critical Tests)

#### Сценарій 1: Повне оформлення замовлення через мобільний чекаут
* **Файл:** `apps/e2e/tests/checkout.spec.ts`
* **Що перевіряє:**
  1. Завантаження товару (назва, сума 1 450 грн).
  2. Заповнення ПІБ та валідація номера телефону `+380...`.
  3. Пошук міста «Київ» через API Нової Пошти, вибір відділення зі списку.
  4. Перемикання способу оплати: «Повна онлайн-оплата» $\leftrightarrow$ «Доставка з післяплатою».
  5. Перевірка динамічної суми у кнопці сабміту.
  6. Натискання кнопки $\to$ відкриття квитанції або перехід на шлюз оплати.

#### Сценарій 2: Налаштування способів оплати та авансу в кабінеті
* **Файл:** `apps/e2e/tests/dashboard-settings.spec.ts`
* **Що перевіряє:**
  1. Відкриття розділу «Налаштування» $\to$ блок «Способи оплати та умови доставки».
  2. Увімкнення чекбокса післяплати $\to$ поява поля введення авансу.
  3. Введення суми авансу (наприклад, 200 грн) $\to$ кнопка «Зберегти налаштування».
  4. Перезавантаження сторінки $\to$ перевірка збереження стану з бази даних.
  5. Спроба вимкнути обидва чекбокси $\to$ блокування кнопки та показ попередження.

---

## ⚡️ Етап 3: Налаштування безкоштовного CI конвеєра в GitHub Actions

Оновлюємо файл `.github/workflows/ci.yml`:

```yaml
name: CI & Quality Assurance

on:
  pull_request:
    branches: [main, staging]
  push:
    branches: [staging, main]

jobs:
  validate:
    name: Type Check & Unit Tests
    runs-on: ubuntu-latest
    steps:
      - name: Checkout Code
        uses: actions/checkout@v4

      - name: Setup Node.js & pnpm
        uses: pnpm/action-setup@v3
        with:
          version: 12.11.2

      - name: Install Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: 'pnpm'

      - name: Install Dependencies
        run: pnpm install --frozen-lockfile

      - name: TypeScript Check
        run: pnpm check-types

      - name: Unit Tests (Vitest)
        run: pnpm test

  e2e:
    name: Playwright E2E Tests
    needs: validate
    runs-on: ubuntu-latest
    steps:
      - name: Checkout Code
        uses: actions/checkout@v4

      - name: Setup Node.js & pnpm
        uses: pnpm/action-setup@v3
        with:
          version: 12.11.2

      - name: Install Dependencies
        run: pnpm install --frozen-lockfile

      - name: Cache Playwright Browsers
        uses: actions/cache@v4
        id: playwright-cache
        with:
          path: ~/.cache/ms-playwright
          key: ${{ runner.os }}-playwright-${{ hashFiles('**/pnpm-lock.yaml') }}

      - name: Install Playwright Browsers
        if: steps.playwright-cache.outputs.cache-hit != 'true'
        run: npx playwright install --with-deps chromium

      - name: Run Playwright Tests
        run: pnpm --filter @crm/e2e test

      - name: Upload Test Report (on failure)
        uses: actions/upload-artifact@v4
        if: failure()
        with:
          name: playwright-report
          path: apps/e2e/playwright-report/
          retention-days: 7

  deploy-staging:
    name: Deploy to Staging (Coolify)
    needs: [validate, e2e]
    if: github.ref == 'refs/heads/staging' && success()
    runs-on: ubuntu-latest
    steps:
      - name: Trigger Staging Coolify Webhook
        run: |
          curl -s -X POST "${{ secrets.COOLIFY_STAGING_DEPLOY_WEBHOOK }}"

  deploy-production:
    name: Deploy to Production (Coolify)
    needs: [validate, e2e]
    if: github.ref == 'refs/heads/main' && success()
    runs-on: ubuntu-latest
    steps:
      - name: Trigger Production Coolify Webhook
        run: |
          curl -s -X POST "${{ secrets.COOLIFY_DEPLOY_WEBHOOK }}"
```

---

## 🔍 Етап 4: Логування та відстеження помилок (0 грн)

1. **Sentry (Безкоштовний тариф Developer)**:
   - 5 000 помилок на місяць — більш ніж достатньо для нашого обсягу.
   - Миттєве сповіщення в Telegram / Email, якщо у клієнта на чекауті виникла JS-помилка або бекенд повернув 500.
2. **Coolify Logs**:
   - У панелі Coolify у вкладці кожного сервісу доступні живі стріми логів Fastify (JSON-формат Pino), які зберігаються локально на VPS і не споживають сторонніх платних ресурсів.

---

## ⏱ Графік та черговість впровадження

| Крок | Дія | Очікуваний час | Хто виконує |
| :---: | :--- | :---: | :---: |
| **1** | Додати `pnpm check-types` та `pnpm test` у GitHub Actions | 10 хв | AI Assistant |
| **2** | Створити оточення `staging` у Coolify + тестову БД PostgreSQL | 15 хв | Користувач у Coolify |
| **3** | Додати домен `staging-app.indirect.biz` у Meta Developers | 3 хв | Користувач у Meta |
| **4** | Встановити Playwright та написати 3 критичні E2E тести | 30 хв | AI Assistant |
| **5** | Зв'язати повний пайплайн у GitHub Actions | 15 хв | AI Assistant |

---

## 💡 Головний результат
Після впровадження цього плану:
1. **Продакшен на 100% захищений:** жоден битий білд або код із помилкою не потрапить до клієнтів.
2. **Повна свобода розробки:** будь-які нові фічі пушаться на Staging, де їх можна покрутити в реальному браузері на телефоні перед релізом.
3. **Фінансова вартість:** **0 грн** додаткових платежів.
