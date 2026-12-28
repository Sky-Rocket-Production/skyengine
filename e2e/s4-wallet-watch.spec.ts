// S4 — wallet watch: add an address, see it listed, stop watching it.
import { test } from '@playwright/test';
import { openBotChat, send, clickButton, expectBotSays, sees } from './helpers/tg';

test('S4 wallet watch add + stop', async ({ page }) => {
  await openBotChat(page);
  await send(page, '/start');
  test.skip(!(await sees(page, 'SkyEngine menu', 15_000)), 'not logged in');

  await clickButton(page, '👛 Wallets', 'Add wallet');
  await clickButton(page, '➕ Add wallet');
  await send(page, 'ethereum 0x0000000000000000000000000000000000000001');
  await clickButton(page, '« Back'); // back to the wallets page — list now includes the address
  await expectBotSays(page, '0x0000000000000000000000000000000000000001', 30_000);
  await clickButton(page, '⚙️ Advanced', 'Stop watching');
  await clickButton(page, '⏹ Stop watching');
  await send(page, 'ethereum');
  await expectBotSays(page, 'Stopped', 30_000);
});