// S5 — finance: record a cost, then open the revenue-vs-cost chart.
import { test } from '@playwright/test';
import { openBotChat, send, clickButton, expectBotSays, sees } from './helpers/tg';

test('S5 finance: record cost + open chart', async ({ page }) => {
  await openBotChat(page);
  await send(page, '/start');
  test.skip(!(await sees(page, 'SkyEngine menu', 15_000)), 'not logged in');

  await clickButton(page, '💰 Finance', 'Balance');
  await clickButton(page, '🧾 Cost');
  await send(page, '1.23');
  await expectBotSays(page, 'Recorded cost', 30_000);
  await clickButton(page, '« Back'); // cost prompt page pops back to the finance page
  await clickButton(page, '📈 Chart');
  await expectBotSays(page, 'Revenue', 30_000);
});