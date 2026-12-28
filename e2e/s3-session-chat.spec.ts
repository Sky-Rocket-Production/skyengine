// S3 — session chat reaches the model: new session + message → work-log commit on workspace.
import { test, expect } from '@playwright/test';
import { execSync } from 'node:child_process';
import { openBotChat, send, clickButton, sees } from './helpers/tg';

function latestWorkspaceSha(): string {
  return execSync('gh api repos/Sky-Rocket-Production/workspace/commits?per_page=1 --jq .[0].sha', { encoding: 'utf8' }).trim();
}

test('S3 session chat reaches the model (work log committed)', async ({ page }) => {
  await openBotChat(page);
  await send(page, '/start');
  test.skip(!(await sees(page, 'SkyEngine menu', 15_000)), 'not logged in');

  await clickButton(page, '🗂 Sessions', 'New session');
  await clickButton(page, '➕ New session');
  const before = latestWorkspaceSha();
  await send(page, 'e2e ping: reply with the single word pong');
  // success = new work-log commit; failure = visible model error
  let ok = false;
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(5000);
    if (await sees(page, '❌ Model error', 1000)) break;
    if (latestWorkspaceSha() !== before) { ok = true; break; }
  }
  expect(ok, 'model reply published as work log').toBe(true);
});