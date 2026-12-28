// S1 — /start shows the login menu (logged out) or the main menu (logged in).
import { test, expect } from '@playwright/test';
import { openBotChat, send, whichMenu } from './helpers/tg';

test('S1 /start shows the login menu or the main menu', async ({ page }) => {
  await openBotChat(page);
  await send(page, '/start');
  const kind = await whichMenu(page);
  expect(['login', 'main']).toContain(kind);
});