import { test, expect } from '@playwright/test';

test.describe('Dashboard Settings Flow (Desktop Chrome)', () => {
  test.beforeEach(async ({ page }) => {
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
});
