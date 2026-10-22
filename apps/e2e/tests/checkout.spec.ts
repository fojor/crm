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
});
