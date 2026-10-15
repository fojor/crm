# Інструкція з розгортання: Hetzner Cloud + Coolify

Цей документ описує покроковий процес налаштування сервера на Hetzner Cloud, розгортання Coolify та запуск інстансів PostgreSQL 16, Redis 7 та нашого Fastify API.

---

## 1. Створення VPS на Hetzner Cloud

1. Зайдіть у [Hetzner Cloud Console](https://console.hetzner.cloud/).
2. Створіть новий проєкт (наприклад, `indirect`).
3. Натисніть **Add Server**:
   * **Location:** Nuremberg (nbg1) або Falkenstein (fsn1) — найближчі до України локації в ЄС.
   * **Image:** `Ubuntu 24.04 LTS`.
   * **Type:** 
     * *Arm64 (CAX11)*: 2 vCPU, 4 GB RAM, 40 GB NVMe (~€3.79/міс) — найвигідніший за співвідношенням ціна/продуктивність.
     * *x86 (CX22)*: 2 vCPU, 4 GB RAM, 40 GB NVMe (~€4.35/міс) — стандартна архітектура Intel/AMD.
   * **Networking:** обов'язково увімкніть **Public IPv4** (та IPv6).
   * **SSH Keys:** додайте ваш публічний SSH-ключ (`~/.ssh/id_ed25519.pub`).
   * **Name:** `indirect-vps`.
4. Натисніть **Create & Buy Now**. Через 20–30 секунд сервер буде готовий, ви отримаєте його публічну IP-адресу.

---

## 2. Встановлення Coolify на сервер

1. Підключіться до сервера через термінал:
   ```bash
   ssh root@<YOUR_SERVER_IP>
   ```

2. Оновіть систему та встановіть Coolify однією командою:
   ```bash
   curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
   ```
   *Скрипт автоматично встановить Docker, налаштує необхідні мережі та запустить панель керування Coolify.*

3. Після завершення (2–3 хвилини) відкрийте браузер за адресою:
   ```text
   http://<YOUR_SERVER_IP>:8000
   ```
4. Створіть обліковий запис адміністратора (email та пароль).

---

## 3. Створення інстансів PostgreSQL та Redis у Coolify

### 3.1. PostgreSQL 16
1. У панелі Coolify перейдіть у розділ **Projects** $\to$ оберіть ваш проєкт та оточення **Production**.
2. Натисніть **+ New Resource** $\to$ оберіть **Databases** $\to$ **PostgreSQL**.
3. Вкажіть параметри:
   * **Name:** `indirect-postgres`
   * **PostgreSQL Version:** `16`
   * **Database Name:** `indirect_db`
   * **User:** `indirect_user`
   * **Password:** згенеруйте надійний пароль або залиште згенерований Coolify.
4. Натисніть **Deploy**.
5. Скопіюйте внутрішній рядок підключення (Internal Connection String):
   ```text
   postgresql://indirect_user:<PASSWORD>@indirect-postgres:5432/indirect_db
   ```

### 3.2. Redis 7
1. Натисніть **+ New Resource** $\to$ оберіть **Databases** $\to$ **Redis**.
2. Вкажіть:
   * **Name:** `indirect-redis`
   * **Redis Version:** `7`
3. Натисніть **Deploy**.
4. Скопіюйте внутрішній рядок підключення:
   ```text
   redis://indirect-redis:6379
   ```

---

## 4. Розгортання Fastify API (`api.myservice.ua`)

1. У проєкті натисніть **+ New Resource** $\to$ **Sources** $\to$ підключіть ваш GitHub репозиторій.
2. Оберіть ваш репозиторій (`POC/crm` або ваше посилання на GitHub).
3. Налаштуйте конфігурацію білду:
   * **Build Pack:** `Dockerfile`
   * **Dockerfile Location:** `./apps/api/Dockerfile`
   * **Ports Exposes:** `3000`
4. Вкажіть домен у полі **Domains**:
   ```text
   https://api.indirect.biz
   ```
   *(Coolify автоматично випустить безкоштовний Let's Encrypt SSL-сертифікат через вбудований Traefik).*
5. Перейдіть на вкладку **Environment Variables** і додайте:
   ```env
   NODE_ENV=production
   PORT=3000
   HOST=0.0.0.0
   DATABASE_URL=postgresql://indirect_user:<PASSWORD>@psvr4fndpbwlfmrjlmnhpwvy:5432/indirect_db
   REDIS_URL=redis://default:<PASSWORD>@uipr4svtvbru7xobk5qusghc:6379
   CORS_ORIGINS=https://indirect.biz,https://app.indirect.biz,https://pay.indirect.biz
   APP_SECRET=<ЗГЕНЕРОВАНИЙ_32_СИМВОЛЬНИЙ_СЕКРЕТ>
   META_VERIFY_TOKEN=<ВАШ_ТОКЕН_ДЛЯ_META>
   ```
6. Натисніть **Deploy**.
7. Після першого деплою запустіть міграцію БД через вкладку **Terminal** у Coolify:
   ```bash
   pnpm db:migrate
   ```

---

## 5. Налаштування DNS (Cloudflare)

У вашій панелі керування доменом (Cloudflare DNS) створіть запис:
* **Type:** `A`
* **Name:** `api` (для піддомену `api.indirect.biz`)
* **IPv4 address:** `2.31.0.54`
* **Proxy status:** `DNS only` (сіра хмаринка, щоб Traefik автоматично оновлював SSL-сертифікат Let's Encrypt).
