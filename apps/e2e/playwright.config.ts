import { defineConfig, devices } from '@playwright/test';

declare const process: {
  env: Record<string, string | undefined>;
};

const isCI = Boolean(process.env.CI);
const checkoutBaseUrl = process.env.CHECKOUT_BASE_URL || 'http://localhost:5173';
const dashboardBaseUrl = process.env.DASHBOARD_BASE_URL || 'http://localhost:5174';
const shouldStartWebServer = !process.env.CHECKOUT_BASE_URL && !process.env.SKIP_WEBSERVER;

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  retries: isCI ? 2 : 0,
  workers: isCI ? 2 : undefined,
  reporter: [
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
    ['list'],
  ],
  use: {
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    // 1. Пріоритет: мобільний чекаут (Instagram In-App WebView / iPhone 14)
    {
      name: 'Mobile Checkout (iPhone 14)',
      use: {
        ...devices['iPhone 14'],
        baseURL: checkoutBaseUrl,
      },
      testMatch: /.*checkout\.spec\.ts/,
    },
    // 2. Кабінет продавця (Desktop Chrome)
    {
      name: 'Dashboard Desktop (Chrome)',
      use: {
        ...devices['Desktop Chrome'],
        baseURL: dashboardBaseUrl,
      },
      testMatch: /.*dashboard.*\.spec\.ts/,
    },
  ],
  webServer: shouldStartWebServer
    ? [
        {
          command: 'pnpm --filter @crm/checkout dev',
          url: 'http://localhost:5173',
          reuseExistingServer: !isCI,
          timeout: 60 * 1000,
        },
        {
          command: 'pnpm --filter @crm/dashboard dev',
          url: 'http://localhost:5174',
          reuseExistingServer: !isCI,
          timeout: 60 * 1000,
          env: {
            VITE_MONO_TOKEN:
              process.env.VITE_MONO_TOKEN || 'demo_mono_token_mock_1234567890',
            VITE_NOVA_POSHTA_API_KEY:
              process.env.VITE_NOVA_POSHTA_API_KEY || 'demo_nova_poshta_key_32_chars_ok',
          },
        },
      ]
    : undefined,
});
