import { test, expect } from '@playwright/test';

test.describe('Mobile Checkout Flow (Instagram In-App WebView)', () => {
  test.beforeEach(async ({ page }) => {
    // Intercept checkout order details and pay requests for deterministic test execution
    await page.route('**/api/checkout/k9x2w1', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'k9x2w1',
          amount: 145000, // 1450.00 UAH
          description: 'Лляна сорочка Oversize (Беж, L)',
          status: 'DRAFT',
          allowFullPrepayment: true,
          allowCod: true,
          codAdvanceAmount: 0,
          paymentType: 'FULL',
          shop: {
            id: 'linen_mood',
            username: 'linen_mood.ua',
            name: '@linen_mood.ua',
            avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop',
          },
        }),
      });
    });

    await page.route('**/api/delivery/novaposhta/cities*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: [
            {
              ref: '8d5a980d-391c-11dd-90d9-001a92567626',
              name: 'Київ',
              area: 'Київська',
              present: 'м. Київ, Київська обл.',
            },
          ],
        }),
      });
    });

    await page.route('**/api/delivery/novaposhta/warehouses*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: [
            {
              ref: 'wh-1-kyiv',
              name: 'Відділення №1: вул. Пирогівський шлях, 135',
              number: '1',
              type: 'branch',
            },
            {
              ref: 'wh-42-kyiv',
              name: 'Відділення №42: вул. Саксаганського, 119',
              number: '42',
              type: 'branch',
            },
          ],
        }),
      });
    });

    await page.route('**/api/checkout/**/pay', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'CONFIRMED_COD',
          ttnNumber: '2045 1234 5678 90',
        }),
      });
    });
  });

  test('успішно завантажує товар та відображає коректну ціну 1 450 грн', async ({ page }) => {
    await page.goto('/k9x2w1?demo=true');

    // Перевірка назви товару та ціни
    await expect(page.locator('text=Лляна сорочка Oversize')).toBeVisible();
    await expect(page.locator('text=1 450 грн').first()).toBeVisible();
    await expect(page.locator('#payButton')).toContainText('Перейти до оплати 1 450 грн');
  });

  test('перемикання способів оплати змінює текст та суму в кнопці сабміту', async ({ page }) => {
    await page.goto('/k9x2w1?demo=true');

    // За замовчуванням обрана повна онлайн-оплата
    await expect(page.locator('#payButton')).toContainText('Перейти до оплати 1 450 грн');

    // Перемикаємо на післяплату
    await page.locator('text=Доставка з післяплатою').click();
    await expect(page.locator('#payButton')).toContainText('Оформити замовлення з післяплатою');

    // Повертаємось на повну оплату
    await page.locator('text=Повна онлайн-оплата').click();
    await expect(page.locator('#payButton')).toContainText('Перейти до оплати 1 450 грн');
  });

  test('повне заповнення чекауту: отримувач, Нова Пошта, вибір післяплати та створення замовлення з ТТН', async ({
    page,
  }) => {
    await page.goto('/k9x2w1?demo=true');

    // 1. Заповнення ПІБ та номера телефону
    await page.fill('#fullName', 'Олена Коваль');
    await page.fill('#phone', '971234567');
    await expect(page.locator('#phone')).toHaveValue('97 123 45 67');

    // 2. Вибір швидкого міста "Київ"
    await page.locator('button:has-text("Київ")').click();

    // 3. Відкриття та вибір відділення Нової Пошти
    const warehouseInput = page.locator('#warehouseInput');
    await expect(warehouseInput).toBeEnabled();
    await warehouseInput.click();

    // Клікаємо на Відділення №1
    await page.locator('text=Відділення №1: вул. Пирогівський шлях, 135').click();
    await expect(warehouseInput).toHaveValue('Відділення №1: вул. Пирогівський шлях, 135');

    // 4. Обираємо післяплату
    await page.locator('text=Доставка з післяплатою').click();
    await expect(page.locator('#payButton')).toContainText('Оформити замовлення з післяплатою');

    // 5. Натискаємо кнопку оформлення
    await page.locator('#payButton').click();

    // 6. Перевіряємо відображення успішного статусу та номера ТТН
    await expect(page.locator('text=Замовлення оформлено!').first()).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=2045 1234 5678 90').first()).toBeVisible();
  });

  test('показує помилку валідації при спробі відправити без міста та відділення', async ({ page }) => {
    await page.goto('/k9x2w1?demo=true');

    await page.fill('#fullName', 'Олена Коваль');
    await page.fill('#phone', '971234567');

    // Спроба відправити без вибору міста
    await page.locator('#payButton').click();

    // Має з'явитися тост про вибір міста
    await expect(page.locator('text=Будь ласка, оберіть місто доставки зі списку')).toBeVisible();
  });

  test('відображає дружню помилку для покупця, якщо у продавця відсутній ключ Monobank або платіж недоступний', async ({
    page,
  }) => {
    // Перехоплюємо виклик оплати та повертаємо 400 Bad Request від сервера
    await page.route('**/api/checkout/**/pay', async (route) => {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          message:
            'Оплата через Monobank тимчасово недоступна. Будь ласка, зверніться безпосередньо до продавця для узгодження оплати.',
        }),
      });
    });

    await page.goto('/k9x2w1?demo=true');

    // Заповнюємо дані покупця
    await page.fill('#fullName', 'Марія Шевченко');
    await page.fill('#phone', '509876543');

    // Обираємо швидке місто Київ
    await page.locator('button:has-text("Київ")').click();

    // Обираємо відділення
    const warehouseInput = page.locator('#warehouseInput');
    await warehouseInput.click();
    await page.locator('text=Відділення №1: вул. Пирогівський шлях, 135').click();

    // Залишаємо обрану повну оплату та натискаємо кнопку оплати
    await page.locator('#payButton').click();

    // Перевіряємо відображення дружньої помилки
    await expect(
      page.locator(
        'text=Оплата через Monobank тимчасово недоступна. Будь ласка, зверніться безпосередньо до продавця для узгодження оплати.'
      )
    ).toBeVisible({ timeout: 5000 });

    // Екран успіху не повинен відображатися
    await expect(page.locator('text=Замовлення оформлено!')).not.toBeVisible();
  });

  test('оформлення замовлення з післяплатою при авансі 0 грн не викликає Monobank та одразу підтверджує замовлення', async ({
    page,
  }) => {
    // Мокаємо замовлення з підтримкою післяплати та авансом 0 грн
    await page.route('**/api/checkout/k9x2w1', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'k9x2w1',
          amount: 210000, // 2 100 грн
          description: 'Теплий костюм з вовни (Графіт, M)',
          status: 'DRAFT',
          allowFullPrepayment: true,
          allowCod: true,
          codAdvanceAmount: 0, // Без авансу
          paymentType: 'COD',
          shop: {
            id: 'linen_mood',
            username: 'linen_mood.ua',
            name: '@linen_mood.ua',
          },
        }),
      });
    });

    await page.route('**/api/checkout/**/pay', async (route) => {
      // Підтвердження післяплати повертає статус CONFIRMED_COD без paymentUrl
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'CONFIRMED_COD',
          ttnNumber: '2045 7777 8888 99',
        }),
      });
    });

    await page.goto('/k9x2w1?demo=true');

    // Заповнюємо дані покупця
    await page.fill('#fullName', 'Андрій Мельник');
    await page.fill('#phone', '671112233');

    // Обираємо місто та відділення
    await page.locator('button:has-text("Київ")').click();
    const warehouseInput = page.locator('#warehouseInput');
    await warehouseInput.click();
    await page.locator('text=Відділення №1: вул. Пирогівський шлях, 135').click();

    // Перемикаємо на післяплату (якщо не вибрано)
    const codOption = page.locator('text=Доставка з післяплатою');
    await codOption.click();

    // Кнопка має показувати оформлення з післяплатою
    const payBtn = page.locator('#payButton');
    await expect(payBtn).toContainText('Оформити замовлення з післяплатою');

    // Натискаємо кнопку
    await payBtn.click();

    // Отримуємо екран успіху з номером накладної Нової Пошти
    await expect(page.locator('text=Замовлення оформлено!').first()).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=2045 7777 8888 99').first()).toBeVisible();
  });
});

test.describe('Mobile Checkout Demo Mode Flow', () => {
  test('демо-режим чекауту: показує банер демо, завантажує товар та оформлює замовлення з ТТН', async ({
    page,
  }) => {
    // Відкриваємо чекаут у чистому демо-режимі
    await page.goto('/k9x2w1?demo=true');

    // 1. Перевіряємо відображення демо-банера у шапці
    await expect(page.locator('text=Інтерактивне демо (без списання коштів)')).toBeVisible();

    // 2. Перевіряємо товар за замовчуванням
    await expect(page.locator('text=Лляна сорочка Oversize')).toBeVisible();
    await expect(page.locator('text=1 450 грн').first()).toBeVisible();

    // 3. Заповнюємо дані отримувача
    await page.fill('#fullName', 'Вікторія Бондар');
    await page.fill('#phone', '931112233');

    // 4. Обираємо швидке місто Київ
    const cityBtn = page.locator('button:has-text("Київ")');
    await expect(cityBtn).toBeVisible();
    await cityBtn.click();

    // 5. Обираємо відділення
    const warehouseInput = page.locator('#warehouseInput');
    await expect(warehouseInput).toBeEnabled();
    await warehouseInput.click();
    await page.locator('text=Відділення №1: вул. Пирогівський шлях, 135').click();

    // 6. Оформлюємо замовлення у демо-режимі
    await page.route('**/api/checkout/**/pay', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'CONFIRMED_COD',
          ttnNumber: '2045 1111 2222 33',
        }),
      });
    });

    await page.locator('#payButton').click();

    // 7. Перевіряємо успішне оформлення та наявність номера ТТН Нової Пошти
    await expect(page.locator('text=Замовлення оформлено!').first()).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=2045 1111 2222 33').first()).toBeVisible();
  });

  test('демо-режим чекауту: повернення після успішної оплати (?status=success) показує екран успіху', async ({
    page,
  }) => {
    // Симуляція повернення покупця після успішної оплати на шлюзі Monobank
    await page.goto('/k9x2w1?status=success');

    // Одразу відображається модальне вікно успіху
    await expect(
      page.locator('text=Замовлення оформлено!').or(page.locator('text=Замовлення оплачено!')).first()
    ).toBeVisible();
    await expect(page.locator('text=Дякуємо!').first()).toBeVisible();
  });
});
