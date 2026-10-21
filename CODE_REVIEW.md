# Код-рев'ю змін: Післяплата (COD) та авансові платежі

> **Дата перевірки:** 21 жовтня 2026 р.  
> **Гілка:** `main` (staged diff)  
> **Обсяг змін:** 20 файлів (+949 / -76 рядків)  
> **Статус:** ✅ Всі зауваження виправлено (Approved)

---

## 📌 Короткий підсумок (Executive Summary)

Впровадження функціоналу **післяплати (COD) та авансів** спроєктовано системно та охоплює весь ланцюжок: налаштування продавця, створення ТТН Нової Пошти з післяплатою (`BackwardDeliveryData`), генерацію інвойсу Monobank на суму авансу, сторінку чекауту, модалки чека та відображення в панелі замовлень.

У процесі детального код-рев'ю виявлено **5 критичних зауважень** (безпека, обхід налаштувань, втрата даних у кабінеті, відсутність міграції БД), **3 логічні крайові випадки** та **3 UX-зауваження**.

---

## 🔴 1. Критичні зауваження (Bugs & Security)

### 1.1. Відсутність перевірки дозволених способів оплати на бекенді
* **Файл:** [`apps/api/src/routes/checkout.ts`](file:///Users/bober/POC/crm/apps/api/src/routes/checkout.ts#L179-L219)
* **Проблема:** Бекенд не перевіряє налаштування продавця (`seller.allowCod` та `seller.allowFullPrepayment`) під час сабміту форми чекауту:
  ```ts
  const isCod = formData.paymentType === 'COD';
  let advanceAmount = 0;
  let codAmount = 0;

  if (isCod) {
    const advanceUah = Math.min(order.amount / 100, seller?.codAdvanceAmount ?? 0);
    advanceAmount = Math.round(advanceUah * 100);
    codAmount = order.amount - advanceAmount;
  }
  ```
* **Вплив:** Якщо продавець заборонив післяплату (`allowCod: false`), будь-хто через модифікований HTTP-запит може надіслати `{ paymentType: 'COD' }`. Якщо `seller.codAdvanceAmount = 0`, замовлення одразу маркується як `PAID`, у Новій Пошті генерується реальна ТТН і надсилається повідомлення в Direct, всупереч забороні продавця.
* **Рекомендоване виправлення:**
  ```ts
  if (isCod && !seller?.allowCod) {
    return reply.badRequest('Післяплата не підтримується для цього магазину');
  }
  if (!isCod && seller?.allowFullPrepayment === false) {
    return reply.badRequest('Повна онлайн-оплата вимкнена продавцем');
  }
  ```

---

### 1.2. Баг ініціалізації `paymentType` у формі чекауту
* **Файл:** [`apps/checkout/src/App.tsx`](file:///Users/bober/POC/crm/apps/checkout/src/App.tsx#L82-L91)
* **Проблема:** У схемі бази даних дефолтне значення для `orders.paymentType` — `'FULL'`. При завантаженні замовлення в статусі `DRAFT` ендпоінт `GET /api/checkout/:id` повертає `paymentType: 'FULL'`.
  Фронтенд виконує наступну перевірку:
  ```ts
  if (data.paymentType) {
    setPaymentType(data.paymentType);
  } else if (data.allowFullPrepayment === false && data.allowCod) {
    setPaymentType('COD');
  } else {
    setPaymentType('FULL');
  }
  ```
* **Вплив:** Оскільки `data.paymentType` завжди повертає `'FULL'`, гілка `else if` **ніколи не виконується**. Якщо продавець вимкнув повну оплату і дозволив лише післяплату (`allowFullPrepayment: false, allowCod: true`), у покупця за замовчуванням залишається вибраною повна оплата, якої навіть немає у списку вибору.
* **Рекомендоване виправлення:**
  ```ts
  if (data.status === 'DRAFT') {
    setPaymentType(!data.allowFullPrepayment && data.allowCod ? 'COD' : 'FULL');
  } else if (data.paymentType) {
    setPaymentType(data.paymentType);
  }
  ```

---

### 1.3. Втрата полів післяплати у відповіді `GET /api/orders`
* **Файл:** [`apps/api/src/routes/orders.ts`](file:///Users/bober/POC/crm/apps/api/src/routes/orders.ts#L25-L42)
* **Проблема:** У відповіді ендпоінту `GET /api/orders` для кабінету продавця не повертаються поля `paymentType`, `advanceAmount` та `codAmount`.
* **Вплив:** Компонент [`OrdersView.tsx`](file:///Users/bober/POC/crm/apps/dashboard/src/components/orders/OrdersView.tsx#L106-L151) очікує ці властивості для виведення бейджів (`Аванс ... • Післяплата ...`), але на реальних даних з сервера вони завжди будуть `undefined`. У результаті всі замовлення відображаються як звичайні 100% оплачені.
* **Рекомендоване виправлення:**
  ```ts
  const allOrders = dbOrders.map((o) => ({
    id: o.id,
    customerName: o.customerName || 'Покупець',
    customerPhone: o.customerPhone || 'Очікує заповнення',
    item: o.description || 'Товар',
    amount: Math.round(o.amount / 100),
    status: o.status,
    paymentType: o.paymentType,
    advanceAmount: o.advanceAmount,
    codAmount: o.codAmount,
    city: o.deliveryCityName || 'Не вказано',
    warehouse: o.deliveryWarehouseNum ? `№${o.deliveryWarehouseNum}` : 'Не вказано',
    ttn: o.ttnNumber || null,
    // ...
  }));
  ```

---

### 1.4. Спотворення фінансової статистики (`totalPaidAmount`)
* **Файл:** [`apps/api/src/routes/orders.ts`](file:///Users/bober/POC/crm/apps/api/src/routes/orders.ts#L49-L51)
* **Проблема:** Замовлення з післяплатою без авансу маркуються статусом `PAID`. Підрахунок загальної каси бере всю суму `o.amount`:
  ```ts
  const totalPaid = allOrders
    .filter((o) => o.status === 'PAID')
    .reduce((sum, o) => sum + o.amount, 0);
  ```
* **Вплив:** Гроші за післяплату ще не надійшли продавцю (покупець сплатить їх лише при отриманні на Новій Пошті), але вони плюсуються в показник «Оплачено / Каса» в дашборді.
* **Рекомендоване виправлення:** Рахувати лише фактично сплачену онлайн суму:
  ```ts
  const totalPaid = allOrders
    .filter((o) => o.status === 'PAID')
    .reduce((sum, o) => {
      if (o.paymentType === 'COD') {
        return sum + Math.round((o.advanceAmount || 0) / 100);
      }
      return sum + o.amount;
    }, 0);
  ```

---

### 1.5. Відсутність файлу міграції бази даних
* **Файл:** [`packages/db/src/schema.ts`](file:///Users/bober/POC/crm/packages/db/src/schema.ts#L45-L103)
* **Проблема:** У схему таблиць `sellers` та `orders` додано 6 нових колонок:
  * `sellers.allow_full_prepayment`
  * `sellers.allow_cod`
  * `sellers.cod_advance_amount`
  * `orders.payment_type`
  * `orders.advance_amount`
  * `orders.cod_amount`
  Але у директорії `packages/db/drizzle/` відсутній згенерований SQL-файл міграції.
* **Вплив:** При розгортанні на новому оточенні або застосуванні міграцій у продакшені база даних не матиме цих колонок, що призведе до помилок виконання SQL-запитів `column does not exist`.
* **Рекомендоване виправлення:** Виконати команду:
  ```bash
  pnpm db:generate
  ```
  та закомітити згенерований файл `drizzle/0002_*.sql` і `drizzle/meta/`.

---

## 🟡 2. Зауваження до бізнес-логіки та крайові випадки (Edge Cases)

### 2.1. Часткове оновлення налаштувань продавця
* **Файл:** [`apps/api/src/routes/seller.ts`](file:///Users/bober/POC/crm/apps/api/src/routes/seller.ts#L181-L183)
* **Проблема:** Перевірка `if (allowFullPrepayment === false && allowCod === false)` не враховує значення, які вже збережені в базі, якщо одне з полів не надіслано в запиті (`undefined`).
* **Вплив:** Якщо у продавця `allowCod === false`, і надсилається запит `{ allowFullPrepayment: false }`, перевірка пройде, і продавець залишиться без жодного активного способу оплати.
* **Рекомендоване виправлення:**
  ```ts
  const effectiveFull = allowFullPrepayment !== undefined ? allowFullPrepayment : seller.allowFullPrepayment;
  const effectiveCod = allowCod !== undefined ? allowCod : seller.allowCod;
  if (!effectiveFull && !effectiveCod) {
    return reply.badRequest('Оберіть хоча б один спосіб оплати');
  }
  ```

---

### 2.2. Замовлення на суму, меншу або рівну авансу
* **Файли:** [`apps/checkout/src/components/Footer.tsx`](file:///Users/bober/POC/crm/apps/checkout/src/components/Footer.tsx#L24), [`apps/checkout/src/App.tsx`](file:///Users/bober/POC/crm/apps/checkout/src/App.tsx#L450)
* **Проблема:** Якщо сума замовлення становить, наприклад, 150 грн, а налаштований аванс — 200 грн:
  * У `Footer.tsx` обчислення `codUah = amountUah - advanceUah` стає **від'ємним (`-50 грн`)**.
  * У `SuccessModal` та `ReceiptModal` передається `order.codAdvanceAmount`, через що показується «Сплачено аванс 200 грн» для замовлення на 150 грн.
* **Рекомендоване виправлення:** Завжди обмежувати аванс сумою замовлення:
  ```ts
  const advanceAmountKopiykas = Math.min(order.amount, (order.codAdvanceAmount || 0) * 100);
  ```

---

### 2.3. Генерація рахунку в чаті без налаштованого Monobank
* **Файл:** [`apps/api/src/routes/conversations.ts`](file:///Users/bober/POC/crm/apps/api/src/routes/conversations.ts#L464-L466)
* **Проблема:** Ендпоінт створення рахунку в чаті вимагає обов'язкової наявності `seller.monoToken`.
* **Вплив:** Якщо продавець працює **виключно за післяплатою без авансу** (`allowFullPrepayment: false, allowCod: true, codAdvanceAmount: 0`), йому не потрібен Monobank (тільки Нова Пошта), проте система блокує створення посилання на чекаут.
* **Рекомендоване виправлення:** Якщо у продавця ввімкнено виключно післяплату без авансу, дозволяти генерацію посилання без токена Monobank.

---

## 🟢 3. UX / UI зауваження

### 3.1. Несиметричне приховування вибору способу оплати
* **Файл:** [`apps/checkout/src/components/PaymentMethodSection.tsx`](file:///Users/bober/POC/crm/apps/checkout/src/components/PaymentMethodSection.tsx#L22-L25)
* **Опис:** У коментарі вказано: *«якщо післяплата взагалі не підключена продавцем і дозволена лише повна оплата, або навпаки, не відображаємо вибір»*. Проте умова `if (!allowCod && allowFullPrepayment) return null;` приховує блок лише для повної оплати. Якщо доступна лише післяплата, показується блок з єдиною радіо-кнопкою. Доцільно приховувати блок вибору в обох випадках, якщо вибору немає.

### 3.2. Передчасне повідомлення про створення ТТН у модалці успіху
* **Файл:** [`apps/checkout/src/components/SuccessModal.tsx`](file:///Users/bober/POC/crm/apps/checkout/src/components/SuccessModal.tsx#L79-L85)
* **Опис:** Для замовлень з післяплатою (`isCod`) модалка завжди повідомляє: *«накладна Нової Пошти вже створена»*, навіть якщо створення ТТН ще триває у воркері або зазнало помилки (і `ttnNumber === null`). Рекомендується перевіряти наявність `ttnNumber` аналогічно до гілки повної оплати.

### 3.3. Редагування суми обов'язкового авансу в налаштуваннях
* **Файл:** [`apps/dashboard/src/components/settings/SettingsView.tsx`](file:///Users/bober/POC/crm/apps/dashboard/src/components/settings/SettingsView.tsx#L969)
* **Опис:** Обробник `onChange={(e) => setCodAdvanceAmount(Math.max(0, parseInt(e.target.value) || 0))}` при очищенні інпуту клавішею Backspace одразу скидає значення в `0`. Через це користувачеві незручно прати старе число для введення нового. Краще дозволяти тимчасовий порожній рядок у стані або використовувати `placeholder="0"`.

---

## ✅ Чеклист дій перед мерджем (Action Checklist)

- [x] Згенерувати міграцію бази даних (`pnpm db:generate`).
- [x] Додати валідацію дозволених методів оплати в `apps/api/src/routes/checkout.ts`.
- [x] Додати `paymentType`, `advanceAmount`, `codAmount` у вибірку `GET /api/orders`.
- [x] Оновити підрахунок `totalPaidAmount`, щоб не включати несплачену післяплату.
- [x] Виправити логіку встановлення дефолтного `paymentType` у `apps/checkout/src/App.tsx`.
- [x] Додати обмеження `Math.min(order.amount, advanceAmount)` у `Footer.tsx` та викликах модальних вікон.
- [x] Врахувати збережений стан при валідації налаштувань у `apps/api/src/routes/seller.ts`.
