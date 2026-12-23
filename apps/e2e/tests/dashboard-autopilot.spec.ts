import { test, expect, type Page, type Route } from '@playwright/test';

/**
 * Autopilot flows through the dashboard UI (test-plan.md: AC-01, AC-09, AC-15, AC-18).
 *
 * Backend strategy: a signed-in dashboard (token in localStorage, not `?demo=true`, because the
 * Autopilot demo data sits behind a build flag) whose `/api/*` calls are answered by `page.route`
 * from a small in-memory fake that behaves like the contract in contracts/openapi.yaml.
 * The live socket is emulated with `page.routeWebSocket`.
 */

const DOC_URL = 'https://docs.google.com/document/d/1AbC-dEf_GhIjKlMnOpQrStUvWxYz0123456789/edit';
const CHECKED_AT = '2026-10-31T10:15:00.000Z';
const NOT_LINKED = { status: 'not_linked', url: null, checkedAt: null };
const CONVERSATION_ID = 'conv_e2e_customer_1';
const API_CALL = /^https?:\/\/[^/]+\/api\//;

type Linked = { status: string; url: string | null; checkedAt: string | null };
interface FakeBackend {
  card: { available: true; enabled: boolean; instagramConnected: boolean; termsDoc: Linked; stockSheet: Linked };
  history: any[];
  calls: string[];
  settingsFails: boolean;
  termsDocAnswer: { status: number; body: unknown } | null;
}

function newBackend(): FakeBackend {
  return {
    card: { available: true, enabled: false, instagramConnected: true, termsDoc: NOT_LINKED, stockSheet: NOT_LINKED },
    history: [{ id: 'msg_e2e_1', sender: 'customer', text: 'Яка доставка?', time: '10:14', type: 'text' }],
    calls: [],
    settingsFails: false,
    termsDocAnswer: null,
  };
}

const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

async function openSettings(page: Page, backend: FakeBackend) {
  await page.addInitScript(() => {
    localStorage.setItem('indirect_auth_token', 'e2e_token');
    localStorage.setItem(
      'indirect_auth_seller',
      JSON.stringify({ id: 'seller_e2e', igUserId: 'ig_e2e', igUsername: 'e2e.shop' }),
    );
  });

  await page.route(API_CALL, async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const key = `${req.method()} ${path}`;
    backend.calls.push(key);

    if (key === 'GET /api/conversations') {
      return json(route, 200, {
        data: [
          {
            id: CONVERSATION_ID,
            username: 'test_customer',
            fullName: 'Test Customer',
            avatar: '',
            unread: 0,
            lastTime: '10:14',
            lastMessageText: 'Яка доставка?',
            isWithin24hWindow: true,
            pauseReason: null,
          },
        ],
      });
    }
    if (key === `GET /api/conversations/${CONVERSATION_ID}/messages`) {
      return json(route, 200, { data: backend.history, pauseReason: null });
    }
    if (key === 'GET /api/orders') {
      return json(route, 200, { data: [], totalCount: 0, paidCount: 0, draftCount: 0, totalPaidAmount: 0 });
    }
    if (key === 'GET /api/seller/settings') {
      return json(route, 200, {
        data: {
          igUsername: 'e2e.shop',
          igConnected: true,
          monoConnected: false,
          monoTokenMasked: '',
          npConnected: false,
          npApiKeyMasked: '',
          senderCity: '',
          senderCityRef: '',
          senderWarehouse: '',
          senderWarehouseRef: '',
          allowFullPrepayment: true,
          allowCod: false,
          codAdvanceAmount: 0,
        },
      });
    }
    if (key === 'PUT /api/seller/settings') {
      return backend.settingsFails
        ? json(route, 500, { message: 'Збій збереження налаштувань' })
        : json(route, 200, { success: true, message: 'Налаштування успішно збережено!' });
    }
    if (key === 'GET /api/seller/autopilot') return json(route, 200, { data: backend.card });
    if (key === 'PUT /api/seller/autopilot/enabled') {
      backend.card = { ...backend.card, enabled: req.postDataJSON().enabled };
      return json(route, 200, { data: backend.card });
    }
    if (key === 'PUT /api/seller/autopilot/files/terms-doc') {
      if (backend.termsDocAnswer) return json(route, backend.termsDocAnswer.status, backend.termsDocAnswer.body);
      backend.card = {
        ...backend.card,
        termsDoc: { status: 'readable', url: req.postDataJSON().url, checkedAt: CHECKED_AT },
      };
      return json(route, 200, { data: backend.card });
    }
    return json(route, 404, { statusCode: 404, error: 'Not Found', message: `unrouted ${key}` });
  });

  await page.goto('/');
  await page.locator('aside nav button:has-text("Налаштування")').click();
  await expect(page.locator('h1:has-text("Налаштування системи")')).toBeVisible();
}

const autopilotSwitch = (page: Page) => page.getByRole('checkbox', { name: 'Автопілот' });
// The input is visually hidden (sr-only); a user clicks the track drawn inside its label.
const toggleAutopilot = (page: Page) => page.locator('label:has(input[aria-label="Автопілот"])').click();
const saveSettingsButton = (page: Page) => page.locator('button[type="submit"]:has-text("Зберегти зміни")');

async function changeSettingsForm(page: Page) {
  await page.locator('label:has-text("Доставка з післяплатою") input[type="checkbox"]').check();
  await page.locator('input[type="number"][placeholder="0"]').fill('200');
  await expect(saveSettingsButton(page)).toBeEnabled();
}

test.describe('Dashboard Autopilot card (Desktop Chrome)', () => {
  test('AC-01: the Seller turns Autopilot on and the switch still shows on after reload', async ({ page }) => {
    const backend = newBackend();
    await openSettings(page, backend);
    await expect(autopilotSwitch(page)).not.toBeChecked();

    await toggleAutopilot(page);

    await expect(autopilotSwitch(page)).toBeChecked();
    expect(backend.card.enabled).toBe(true);

    await page.reload();
    await page.locator('aside nav button:has-text("Налаштування")').click();
    await expect(autopilotSwitch(page)).toBeChecked();
  });

  test('AC-09: a pasted Terms Doc link is saved and shows «читається» with the check time', async ({ page }) => {
    const backend = newBackend();
    await openSettings(page, backend);
    const field = page.locator('[data-testid="terms-doc-field"]');
    await expect(field.getByText('Не підключено')).toBeVisible();

    await field.locator('input').fill(DOC_URL);
    await page.getByRole('button', { name: 'Зберегти посилання' }).click();

    await expect(field.getByText(/^Читається · перевірено \d{2}\.\d{2}, \d{2}:\d{2}$/)).toBeVisible();
    expect(backend.card.termsDoc).toEqual({ status: 'readable', url: DOC_URL, checkedAt: CHECKED_AT });

    await page.reload();
    await page.locator('aside nav button:has-text("Налаштування")').click();
    await expect(field.locator('input')).toHaveValue(DOC_URL);
    await expect(field.getByText(/^Читається · перевірено /)).toBeVisible();
  });

  test('AC-18: a failing settings save does not undo the Autopilot switch', async ({ page }) => {
    const backend = newBackend();
    backend.settingsFails = true;
    await openSettings(page, backend);

    await toggleAutopilot(page);
    await expect(autopilotSwitch(page)).toBeChecked();

    await changeSettingsForm(page);
    await saveSettingsButton(page).click();
    await expect(page.locator('text=Збій збереження налаштувань')).toBeVisible();

    // Two independent requests: the form save and the switch save.
    expect(backend.calls).toContain('PUT /api/seller/settings');
    expect(backend.calls.filter((c) => c === 'PUT /api/seller/autopilot/enabled')).toHaveLength(1);
    await expect(autopilotSwitch(page)).toBeChecked();
    expect(backend.card.enabled).toBe(true);

    await page.reload();
    await page.locator('aside nav button:has-text("Налаштування")').click();
    await expect(autopilotSwitch(page)).toBeChecked();
  });

  test('AC-18: a failing Autopilot link does not block or undo the settings save and the switch', async ({ page }) => {
    const backend = newBackend();
    backend.termsDocAnswer = {
      status: 422,
      body: {
        statusCode: 422,
        code: 'autopilot.not_shared',
        error: 'Unprocessable Entity',
        message: 'Файл недоступний',
        details: { field: 'termsDoc' },
      },
    };
    await openSettings(page, backend);

    await toggleAutopilot(page);
    await expect(autopilotSwitch(page)).toBeChecked();

    const field = page.locator('[data-testid="terms-doc-field"]');
    await field.locator('input').fill(DOC_URL);
    await page.getByRole('button', { name: 'Зберегти посилання' }).click();
    await expect(field.getByRole('alert')).toContainText('Відкрийте доступ');

    // The settings form still saves on its own, and the switch is untouched by the link failure.
    await changeSettingsForm(page);
    await saveSettingsButton(page).click();
    await expect(page.locator('text=Налаштування успішно збережено!')).toBeVisible();
    await expect(autopilotSwitch(page)).toBeChecked();
    expect(backend.card.enabled).toBe(true);
    expect(backend.card.termsDoc).toEqual(NOT_LINKED);

    await page.reload();
    await page.locator('aside nav button:has-text("Налаштування")').click();
    await expect(autopilotSwitch(page)).toBeChecked();
    await expect(field.getByText('Не підключено')).toBeVisible();
  });
});

test.describe('Dashboard Autopilot chat (Desktop Chrome)', () => {
  test('AC-15: an AI message arriving in the open thread shows with the AI label', async ({ page }) => {
    const backend = newBackend();
    let pushToPage: ((payload: string) => void) | null = null;
    await page.routeWebSocket(/\/api\/ws/, (ws) => {
      pushToPage = (payload) => ws.send(payload);
    });
    await openSettings(page, backend);
    await page.locator('aside nav button:has-text("Чати Direct")').click();

    await expect(page.getByText('Яка доставка?').first()).toBeVisible();
    await expect(page.getByText('ШІ', { exact: true })).toHaveCount(0);

    await expect.poll(() => pushToPage !== null).toBe(true);
    // NEW_MESSAGE as in contracts/events.md
    pushToPage!(
      JSON.stringify({
        type: 'NEW_MESSAGE',
        sellerId: 'seller_e2e',
        data: {
          conversationId: CONVERSATION_ID,
          message: { id: 'msg_e2e_ai', sender: 'ai', text: 'Доставляємо Новою Поштою', time: '10:14', type: 'text' },
        },
      }),
    );

    const bubble = page.locator('p', { hasText: 'Доставляємо Новою Поштою' }).locator('..');
    await expect(bubble).toBeVisible({ timeout: 2000 });
    await expect(bubble.getByText('ШІ', { exact: true })).toBeVisible();
  });
});
