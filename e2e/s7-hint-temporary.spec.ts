// S7 — plain text without a session (logged out) gets a temporary hint that self-deletes.
import { test, expect } from '@playwright/test';
import { openBotChat, send, clickButton, expectBotSays, sees } from './helpers/tg';

test('S7 login hint is temporary (self-deletes)', async ({ page }) => {
  await openBotChat(page);
  await send(page, '/start');
  if (await sees(page, 'SkyEngine menu', 5_000)) {
    await clickButton(page, '🚪 Logout', 'Confirm logout');
    await clickButton(page, '⚠️ Confirm logout', 'Logged out');
    await expectBotSays(page, 'Logged out', 30_000);
  }
  await send(page, 'hello world');
  // 'open /start' is unique to the temporary hint (the login menu says 'Tap ... Login')
  await expectBotSays(page, 'open /start', 30_000);
  await page.waitForTimeout(9000);
  expect(await sees(page, 'open /start', 3000)).toBe(false);
});