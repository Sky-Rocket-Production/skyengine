// S6 — logout cleans the chat and returns to the login menu.
import { test, expect } from '@playwright/test';
import { openBotChat, send, clickButton, expectBotSays, sees } from './helpers/tg';

test('S6 logout cleans the chat and returns to the login menu', async ({ page }) => {
  await openBotChat(page);
  await send(page, '/start');
  test.skip(!(await sees(page, 'SkyEngine menu', 15_000)), 'not logged in — logout N/A');

  await clickButton(page, '🚪 Logout', 'Confirm logout');
  await clickButton(page, '⚠️ Confirm logout', 'Logged out');
  await expectBotSays(page, 'Logged out', 30_000);
  await send(page, '/start');
  expect(await sees(page, 'Login required', 15_000)).toBe(true);
});