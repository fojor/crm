import { test, expect } from '@playwright/test';

test.describe('Dashboard Settings Flow (Desktop Chrome)', () => {
  test.beforeEach(async ({ page }) => {
    // Ізоляція тестів: очищаємо збережені demo налаштування перед кожним тестом
    await page.addInitScript(() => {
      try {
        localStorage.removeItem('indirect_demo_settings_v1');
        sessionStorage.removeItem('indirect_demo_settings');
        localStorage.removeItem('indirect_auth_token');
        localStorage.removeItem('indirect_auth_seller');
      } catch {}
    });
    // Відкриваємо кабінет у demo режимі
    await page.goto('/?demo=true');
    // Переходимо у вкладку Налаштування
    await page.locator('aside nav button:has-text("Налаштування")').click();
    await expect(page.locator('text=Способи оплати та умови доставки')).toBeVisible();
  });

  test('відображає блок способів оплати та стан кнопки збереження за замовчуванням', async ({ page }) => {
    const saveButton = page.locator('button[type="submit"]:has-text("Зберегти зміни")');
    // Кнопка за замовчуванням вимкнена, оскільки змін не вносилось
    await expect(saveButton).toBeDisabled();

    // За замовчуванням повна передоплата увімкнена
    const fullPrepayCheckbox = page.locator('label:has-text("Повна онлайн-оплата") input[type="checkbox"]');
    await expect(fullPrepayCheckbox).toBeChecked();
  });

  test('увімкнення післяплати відкриває поле авансу та активує кнопку збереження', async ({ page }) => {
    const codCheckbox = page.locator('label:has-text("Доставка з післяплатою") input[type="checkbox"]');
    const saveButton = page.locator('button[type="submit"]:has-text("Зберегти зміни")');

    // Увімкнути післяплату
    await codCheckbox.check();
    await expect(codCheckbox).toBeChecked();

    // Перевіряємо, що з'явилося поле обов'язкового авансу
    await expect(page.locator('text=Сума обов\'язкового авансу (грн)')).toBeVisible();

    // Вводимо аванс 200 грн
    const advanceInput = page.locator('input[type="number"][placeholder="0"]');
    await advanceInput.fill('200');

    // Кнопка збереження стає активною
    await expect(saveButton).toBeEnabled();

    // Зберігаємо налаштування
    await saveButton.click();

    // Перевіряємо тост про успішне збереження
    await expect(page.locator('text=Налаштування успішно збережено!')).toBeVisible();
  });

  test('блокує збереження та показує попередження, якщо вимкнено обидва способи оплати', async ({ page }) => {
    const fullPrepayCheckbox = page.locator('label:has-text("Повна онлайн-оплата") input[type="checkbox"]');
    const codCheckbox = page.locator('label:has-text("Доставка з післяплатою") input[type="checkbox"]');
    const saveButton = page.locator('button[type="submit"]:has-text("Зберегти зміни")');

    // Знімаємо прапорець повної оплати (післяплата вимкнена за замовчуванням)
    await fullPrepayCheckbox.uncheck();
    await expect(codCheckbox).not.toBeChecked();

    // Має з'явитися попередження
    await expect(
      page.locator('text=Будь ласка, оберіть щонайменше один спосіб оплати.')
    ).toBeVisible();

    // Кнопка має бути вимкнена
    await expect(saveButton).toBeDisabled();
  });

  /* -------------------------------------------------------------
   * ТЕСТИ ІНТЕГРАЦІЇ MONOBANK
   * ----------------------------------------------------------- */

  test('Monobank: валідація невалідного токена показує помилку і блокує збереження', async ({ page }) => {
    const monoCard = page.locator('[data-testid="monobank-card"]');
    const monoInput = page.locator('input[placeholder="Введіть токен інтернет-еквайрингу"]');
    const saveButton = page.locator('button[type="submit"]:has-text("Зберегти зміни")');

    // Перехоплюємо запит до API та повертаємо помилку валідації
    await page.route('**/api/seller/mono/validate-token', async (route) => {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          message: 'Недійсний токен еквайрингу Monobank (банк відхилив доступ)',
        }),
      });
    });

    // Очищаємо поле та вводимо невалідний токен
    await monoInput.fill('');
    await monoInput.fill('invalid_mono_token_string_1234567890');

    // Натискаємо кнопку «Перевірити токен»
    const checkBtn = monoCard.locator('button:has-text("Перевірити токен")');
    await checkBtn.click();

    // Перевіряємо відображення повідомлення про помилку
    await expect(
      monoCard.locator('text=Недійсний токен еквайрингу Monobank')
    ).toBeVisible();

    // Кнопка збереження заблокована через невалідний токен
    await expect(saveButton).toBeDisabled();
  });

  test('Monobank: успішна валідація валідного токена активує збереження та статус "Підключено"', async ({ page }) => {
    const monoCard = page.locator('[data-testid="monobank-card"]');
    const monoInput = page.locator('input[placeholder="Введіть токен інтернет-еквайрингу"]');
    const saveButton = page.locator('button[type="submit"]:has-text("Зберегти зміни")');
    const sidebarMonoRow = page.locator('[data-testid="sidebar-monobank-status"]');

    // Перехоплюємо запит валідації на успіх
    await page.route('**/api/seller/mono/validate-token', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            merchantId: 'm_test_123',
            merchantName: 'ФОП Тестовий Магазин',
          },
        }),
      });
    });

    // Вводимо валідний токен
    await monoInput.fill('valid_mono_token_live_1234567890abcdef');

    // Натискаємо «Перевірити токен»
    const checkBtn = monoCard.locator('button:has-text("Перевірити токен")');
    await checkBtn.click();

    // Перевіряємо повідомлення успіху
    await expect(monoCard.locator('text=Токен підтверджено банком')).toBeVisible();

    // Кнопка збереження стає активною
    await expect(saveButton).toBeEnabled();

    // Зберігаємо зміни
    await saveButton.click();
    await expect(page.locator('text=Налаштування успішно збережено!')).toBeVisible();

    // Бейдж у секції Monobank відображає «Підключено»
    await expect(monoCard.locator('span.rounded-full:has-text("Підключено")')).toBeVisible();

    // Бейдж у лівому сайдбарі відображає «Підключено»
    await expect(sidebarMonoRow.locator('span:has-text("Підключено")')).toBeVisible();
  });

  test('Monobank: очищення поля кнопкою ✕ активує збереження та змінює статус на "Не підключено"', async ({ page }) => {
    const monoCard = page.locator('[data-testid="monobank-card"]');
    const monoInput = page.locator('input[placeholder="Введіть токен інтернет-еквайрингу"]');
    const saveButton = page.locator('button[type="submit"]:has-text("Зберегти зміни")');
    const sidebarMonoRow = page.locator('[data-testid="sidebar-monobank-status"]');

    // Переконуємось, що поле спочатку заповнене збереженим токеном
    await expect(monoInput).not.toHaveValue('');

    // Натискаємо кнопку швидкого очищення ✕
    const clearBtn = page.locator('button[title="Очистити токен Monobank"]');
    await clearBtn.click();

    // Поле стає пустим
    await expect(monoInput).toHaveValue('');

    // Кнопка «Зберегти зміни» МИТТЄВО стає активною
    await expect(saveButton).toBeEnabled();

    // Зберігаємо очищення
    await saveButton.click();
    await expect(page.locator('text=Налаштування успішно збережено!')).toBeVisible();

    // Плашка у секції Monobank змінилася на «Не підключено»
    await expect(monoCard.locator('span.rounded-full:has-text("Не підключено")')).toBeVisible();

    // Плашка на бічній панелі також змінилася на «Не підключено»
    await expect(sidebarMonoRow.locator('span:has-text("Не підключено")')).toBeVisible();
  });

  /* -------------------------------------------------------------
   * ТЕСТИ ІНТЕГРАЦІЇ НОВОЇ ПОШТИ
   * ----------------------------------------------------------- */

  test('Нова Пошта: невалідний API-ключ показує помилку резолвінгу', async ({ page }) => {
    const npCard = page.locator('[data-testid="novaposhta-card"]');
    const npInput = page.locator('input[placeholder="Введіть 32-значний API ключ Нової Пошти"]');
    const saveButton = page.locator('button[type="submit"]:has-text("Зберегти зміни")');

    // Перехоплюємо помилку доступу Нової Пошти
    await page.route('**/api/seller/np/resolve-sender', async (route) => {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          message: 'Недійсний API-ключ або помилка доступу до Нової Пошти',
        }),
      });
    });

    // Очищаємо і вводимо невалідний 32-значний ключ
    await npInput.fill('');
    await npInput.fill('00000000000000000000000000000000');

    // Клікаємо кнопку резолвінгу даних відправника
    const resolveBtn = npCard.locator('button:has-text("Підтягнути мої дані з НП")');
    if (await resolveBtn.isVisible()) {
      await resolveBtn.click();
    }

    // Перевіряємо відображення помилки
    await expect(
      npCard.locator('text=Недійсний API-ключ або помилка доступу до Нової Пошти')
    ).toBeVisible();

    // Кнопка збереження заблокована через невалідний ключ без адреси
    await expect(saveButton).toBeDisabled();
  });

  test('Нова Пошта: очищення поля кнопкою ✕ активує збереження та змінює плашку на "Не підключено"', async ({ page }) => {
    const npCard = page.locator('[data-testid="novaposhta-card"]');
    const npInput = page.locator('input[placeholder="Введіть 32-значний API ключ Нової Пошти"]');
    const saveButton = page.locator('button[type="submit"]:has-text("Зберегти зміни")');
    const sidebarNpRow = page.locator('[data-testid="sidebar-novaposhta-status"]');

    // Перевіряємо, що ключ присутній
    await expect(npInput).not.toHaveValue('');

    // Натискаємо кнопку швидкого очищення ✕
    const clearBtn = page.locator('button[title="Очистити ключ Нової Пошти"]');
    await clearBtn.click();

    // Поле очистилося
    await expect(npInput).toHaveValue('');

    // Кнопка «Зберегти зміни» МИТТЄВО стає активною
    await expect(saveButton).toBeEnabled();

    // Зберігаємо зміни
    await saveButton.click();
    await expect(page.locator('text=Налаштування успішно збережено!')).toBeVisible();

    // Плашка у секції Нової Пошти змінилася на «Не підключено»
    await expect(npCard.locator('span.rounded-full:has-text("Не підключено")')).toBeVisible();

    // Плашка у лівому сайдбарі також змінилася на «Не підключено»
    await expect(sidebarNpRow.locator('span:has-text("Не підключено")')).toBeVisible();
  });

  /* -------------------------------------------------------------
   * ДОДАТКОВІ КЕЙСИ: TRIM, ЗБЕРЕЖЕННЯ ІНШОЇ ІНТЕГРАЦІЇ, F5 ТА DANGER ZONE
   * ----------------------------------------------------------- */

  test('Monobank: введення токена з пробілами по краях відсікає їх (trim) та успішно валідує і зберігає', async ({ page }) => {
    const monoCard = page.locator('[data-testid="monobank-card"]');
    const monoInput = page.locator('input[placeholder="Введіть токен інтернет-еквайрингу"]');
    const saveButton = page.locator('button[type="submit"]:has-text("Зберегти зміни")');

    let interceptedToken = '';
    await page.route('**/api/seller/mono/validate-token', async (route) => {
      const postData = route.request().postDataJSON();
      interceptedToken = postData?.token || '';
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            merchantId: 'm_trimmed_123',
            merchantName: 'Магазин Трім',
          },
        }),
      });
    });

    // Вводимо токен із пробілами на початку і в кінці
    const rawTokenWithSpaces = '   live_token_with_spaces_1234567890abcdef   ';
    await monoInput.fill(rawTokenWithSpaces);

    // Натискаємо «Перевірити токен»
    const checkBtn = monoCard.locator('button:has-text("Перевірити токен")');
    await checkBtn.click();

    // Перевіряємо, що у запит валідації потрапив очищений токен без пробілів
    expect(interceptedToken).toBe(rawTokenWithSpaces.trim());

    // Перевіряємо успішне підтвердження та збереження
    await expect(monoCard.locator('text=Токен підтверджено банком')).toBeVisible();
    await expect(saveButton).toBeEnabled();
    await saveButton.click();
    await expect(page.locator('text=Налаштування успішно збережено!')).toBeVisible();
  });

  test('Збереження Monobank не зачіпає та не скидає замаскований ключ Нової Пошти', async ({ page }) => {
    const monoCard = page.locator('[data-testid="monobank-card"]');
    const monoInput = page.locator('input[placeholder="Введіть токен інтернет-еквайрингу"]');
    const npInput = page.locator('input[placeholder="Введіть 32-значний API ключ Нової Пошти"]');
    const saveButton = page.locator('button[type="submit"]:has-text("Зберегти зміни")');
    const sidebarNpRow = page.locator('[data-testid="sidebar-novaposhta-status"]');

    // Запам'ятовуємо значення замаскованого ключа Нової Пошти
    const initialNpMasked = await npInput.inputValue();
    expect(initialNpMasked).toContain('••••');

    // Мокаємо валідацію Monobank
    await page.route('**/api/seller/mono/validate-token', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: { merchantId: 'm_preserve_np', merchantName: 'Preserve NP Shop' },
        }),
      });
    });

    // Оновлюємо тільки Monobank токен
    await monoInput.fill('new_mono_token_1234567890abcdef');
    await monoCard.locator('button:has-text("Перевірити токен")').click();
    await expect(monoCard.locator('text=Токен підтверджено банком')).toBeVisible();

    // Зберігаємо зміни
    await expect(saveButton).toBeEnabled();
    await saveButton.click();
    await expect(page.locator('text=Налаштування успішно збережено!')).toBeVisible();

    // Переконуємось, що ключ Нової Пошти не стерся і залишається підключеним
    await expect(npInput).toHaveValue(initialNpMasked);
    await expect(sidebarNpRow.locator('span:has-text("Підключено")')).toBeVisible();
  });

  test('Оновлення сторінки (F5/reload) скасовує незбережене очищення токена Monobank', async ({ page }) => {
    const monoInput = page.locator('input[placeholder="Введіть токен інтернет-еквайрингу"]');
    const sidebarMonoRow = page.locator('[data-testid="sidebar-monobank-status"]');

    // Початково токен присутній і статус «Підключено»
    await expect(monoInput).not.toHaveValue('');
    await expect(sidebarMonoRow.locator('span:has-text("Підключено")')).toBeVisible();

    // Натискаємо очищення ✕
    await page.locator('button[title="Очистити токен Monobank"]').click();
    await expect(monoInput).toHaveValue('');

    // Користувач не зберігає, а оновлює сторінку (F5)
    await page.reload();
    await page.locator('aside nav button:has-text("Налаштування")').click();

    // Після оновлення збережений токен відновлюється, плашка залишається «Підключено»
    const restoredMonoInput = page.locator('input[placeholder="Введіть токен інтернет-еквайрингу"]');
    await expect(restoredMonoInput).not.toHaveValue('');
    await expect(sidebarMonoRow.locator('span:has-text("Підключено")')).toBeVisible();
  });

  test('Нова Пошта: успішне підтягування міста та відділення за кнопкою "Підтягнути мої дані з НП"', async ({ page }) => {
    const npCard = page.locator('[data-testid="novaposhta-card"]');
    const npInput = page.locator('input[placeholder="Введіть 32-значний API ключ Нової Пошти"]');
    const cityInput = page.locator('input[placeholder="Почніть вводити назву міста..."]');
    const warehouseInput = page.locator('input[placeholder="Введіть номер або адресу відділення..."]');
    const saveButton = page.locator('button[type="submit"]:has-text("Зберегти зміни")');

    // Мокаємо запит підтягування профілю відправника
    await page.route('**/api/seller/np/resolve-sender', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            senderCityName: 'Львів',
            senderCityRef: 'db5c88f5-391c-11dd-90d9-001a92567626',
            senderWarehouseName: 'Відділення №1: вул. Городоцька, 355',
            senderWarehouseRef: '12345678-e1c2-11e3-8c4a-0050568002cf',
          },
        }),
      });
    });

    // Вводимо новий 32-значний ключ
    await npInput.fill('aabbccddeeff00112233445566778899');

    // Натискаємо кнопку підтягування даних
    const resolveBtn = npCard.locator('button:has-text("Підтягнути мої дані з НП")');
    if (await resolveBtn.isVisible()) {
      await resolveBtn.click();
    }

    // Перевіряємо, що місто і відділення автоматично заповнилися
    await expect(cityInput).toHaveValue('Львів');
    await expect(warehouseInput).toHaveValue('Відділення №1: вул. Городоцька, 355');

    // Кнопка збереження стає активною
    await expect(saveButton).toBeEnabled();
    await saveButton.click();
    await expect(page.locator('text=Налаштування успішно збережено!')).toBeVisible();
  });

  test('Нова Пошта: блокує збереження, якщо місто очищено або не вибрано зі списку', async ({ page }) => {
    const cityInput = page.locator('input[placeholder="Почніть вводити назву міста..."]');
    const saveButton = page.locator('button[type="submit"]:has-text("Зберегти зміни")');

    // Очищаємо обов'язкове поле міста відправника
    await cityInput.fill('');

    // Кнопка збереження повинна бути заблокована
    await expect(saveButton).toBeDisabled();
  });

  test('Danger Zone: вимагає обов\'язкового введення "ВИДАЛИТИ" перед видаленням акаунту', async ({ page }) => {
    // Знаходимо блок небезпечної зони та клікаємо кнопку "Видалити акаунт"
    const deleteAccountBtn = page.locator('button:has-text("Видалити акаунт")');
    await deleteAccountBtn.scrollIntoViewIfNeeded();
    await deleteAccountBtn.click();

    // Перевіряємо відкриття модального вікна
    await expect(page.locator('text=Ви дійсно хочете видалити акаунт?')).toBeVisible();

    const confirmInput = page.locator('input[placeholder="ВИДАЛИТИ"]');
    const submitDeleteBtn = page.locator('button:has-text("Видалити назавжди")');

    // За замовчуванням кнопка видалення заблокована
    await expect(submitDeleteBtn).toBeDisabled();

    // При введенні довільного тексту кнопка залишається заблокованою
    await confirmInput.fill('випадковий текст');
    await expect(submitDeleteBtn).toBeDisabled();

    // При введенні точного слова "ВИДАЛИТИ" кнопка розблоковується
    await confirmInput.fill('ВИДАЛИТИ');
    await expect(submitDeleteBtn).toBeEnabled();

    // Мокаємо запит на видалення облікового запису
    await page.route('**/api/seller/account', async (route) => {
      if (route.request().method() === 'DELETE') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, message: 'Акаунт успішно видалено' }),
        });
      } else {
        await route.continue();
      }
    });

    // Натискаємо кнопку видалення
    await submitDeleteBtn.click();

    // Після видалення модалка закривається
    await expect(page.locator('text=Ви дійсно хочете видалити акаунт?')).not.toBeVisible();
  });
});

test.describe('Dashboard Local Dev Login Flow', () => {
  test('успішний вхід через кнопку "Увійти в локальну CRM (База даних PostgreSQL)"', async ({ page }) => {
    // Мокаємо запит локального входу для повної ізоляції тесту
    await page.route('**/api/auth/dev-login', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          token: 'mock_dev_jwt_token',
          seller: {
            id: 'seller_demo',
            igUsername: 'linen_mood.ua',
            igUserId: 'dev_ig_user_1',
            role: 'seller',
          },
        }),
      });
    });

    // Відкриваємо чистий дашборд без параметра demo
    await page.goto('/');

    // Перевіряємо наявність кнопки локального входу в CRM
    const devLoginBtn = page.locator('button:has-text("Увійти в локальну CRM (База даних PostgreSQL)")');
    if (await devLoginBtn.isVisible()) {
      await devLoginBtn.click();

      // Після входу має відкритися робоча зона CRM із сайдбаром
      await expect(page.locator('aside h2:has-text("inDirect")')).toBeVisible();

      // Переходимо у розділ Налаштування
      await page.locator('aside nav button:has-text("Налаштування")').click();
      await expect(page.locator('h1:has-text("Налаштування системи")')).toBeVisible();
    }
  });
});

test.describe('Dashboard Demo Mode Flow', () => {
  test('демо-режим містить підключені токени з env, дозволяє створювати рахунок та симулювати оплату з авто-генерацією ТТН', async ({
    page,
  }) => {
    // Ізоляція демо-тесту від попередніх тестів
    await page.addInitScript(() => {
      try {
        localStorage.removeItem('indirect_demo_settings_v1');
        sessionStorage.removeItem('indirect_demo_settings');
        localStorage.removeItem('indirect_auth_token');
        localStorage.removeItem('indirect_auth_seller');
      } catch {}
    });

    // Відкриваємо кабінет у demo режимі
    await page.goto('/?demo=true');

    // 1. Перевіряємо відображення плашки демо-режиму
    await expect(page.locator('text=Демо-режим продавця')).toBeVisible();

    // 2. Перевіряємо статуси на лівій бічній панелі
    const sidebarMonoRow = page.locator('[data-testid="sidebar-monobank-status"]');
    const sidebarNpRow = page.locator('[data-testid="sidebar-novaposhta-status"]');
    await expect(sidebarMonoRow.locator('span:has-text("Підключено")')).toBeVisible();
    await expect(sidebarNpRow.locator('span:has-text("Підключено")')).toBeVisible();

    // 3. Переходимо у вкладку Налаштування та перевіряємо попередньо заповнені дані
    await page.locator('aside nav button:has-text("Налаштування")').click();
    await expect(page.locator('h1:has-text("Налаштування системи")')).toBeVisible();

    const monoCard = page.locator('[data-testid="monobank-card"]');
    await expect(monoCard.locator('span.rounded-full:has-text("Підключено")')).toBeVisible();
    const monoInput = page.locator('input[placeholder="Введіть токен інтернет-еквайрингу"]');
    await expect(monoInput).not.toHaveValue('');

    const npCard = page.locator('[data-testid="novaposhta-card"]');
    await expect(npCard.locator('span.rounded-full:has-text("Підключено")')).toBeVisible();
    const npInput = page.locator('input[placeholder="Введіть 32-значний API ключ Нової Пошти"]');
    await expect(npInput).not.toHaveValue('');

    const cityInput = page.locator('input[placeholder="Почніть вводити назву міста..."]');
    await expect(cityInput).not.toHaveValue('');

    // 4. Переходимо у вкладку Чати Direct для створення рахунку
    await page.locator('aside nav button:has-text("Чати Direct")').click();

    // Якщо діалог не відкритий за замовчуванням, клікаємо на перший чат
    const firstChat = page.locator('button:has-text("Олена Коваль")').first();
    if (await firstChat.isVisible()) {
      await firstChat.click();
    }

    // 5. Відкриваємо форму створення швидкого рахунку
    const createInvoiceBtn = page.locator('button:has-text("Створити рахунок")');
    await expect(createInvoiceBtn).toBeVisible();
    await createInvoiceBtn.click();

    // Заповнюємо суму та опис
    const amountInput = page.locator('input[placeholder="Сума (грн)"]');
    const descInput = page.locator('input[placeholder="Назва речі (напр. Лляна сорочка M)"]');
    await amountInput.fill('1200');
    await descInput.fill('Шовкова сукня M');

    // Натискаємо кнопку надіслати лінк
    await page.locator('button:has-text("Надіслати лінк")').click();

    // Перевіряємо показ тосту та появу рахунку в чаті
    await expect(page.locator('text=Рахунок створено та надіслано в Direct!')).toBeVisible();
    await expect(page.locator('text=1200 грн').first()).toBeVisible();

    // 6. Натискаємо «Підтвердити оплату вручну» для симуляції оплати клієнтом
    const confirmPaidBtn = page.locator('button:has-text("Підтвердити оплату вручну")').last();
    await expect(confirmPaidBtn).toBeVisible();
    await confirmPaidBtn.click();

    // Перевіряємо, що з'явилося повідомлення про оплату з ТТН Нової Пошти
    await expect(page.locator('text=Оплату отримано! Ми створили для вас ТТН Нової Пошти: 2045')).toBeVisible();

    // 7. Переходимо у розділ Замовлення та перевіряємо оновлений журнал
    await page.locator('aside nav button:has-text("Замовлення")').click();
    await expect(page.locator('h1:has-text("Журнал замовлень")')).toBeVisible();
    await expect(page.locator('text=Шовкова сукня M').first()).toBeVisible();
  });
});
