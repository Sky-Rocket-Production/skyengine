// playwright.config.ts — E2E tests driving the real Telegram Web UI against the SkyEngine bot.
// One-time interactive logins (run once, states live OUTSIDE the repo):
//   npm run e2e:login-tg   → scan QR / enter code in web.telegram.org, then close the browser
//   npm run e2e:login-gh   → log in to github.com (needed only to approve the OAuth login once)
import { defineConfig } from '@playwright/test';

const TG_STATE = process.env.E2E_TG_STATE || '/tmp/skyengine-e2e/tg.json';

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 180_000,
  expect: { timeout: 45_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: '/tmp/skyengine-e2e/report' }]],
  use: {
    headless: true,
    storageState: TG_STATE,
    viewport: { width: 1280, height: 900 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
});