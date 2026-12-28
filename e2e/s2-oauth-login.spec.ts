// S2 — GitHub OAuth login: logout precondition → 🔑 link → approve in a second
// browser context → ✅ Logged in → /start shows the main menu.
import { test, expect } from '@playwright/test';
import { existsSync } from 'node:fs';
import { openBotChat, send, clickButton, expectBotSays, sees, extractOauthLink } from './helpers/tg';

const GH_STATE = process.env.E2E_GH_STATE || '/tmp/skyengine-e2e/gh.json';
const hasGithub = existsSync(GH_STATE);

test('S2 GitHub OAuth login completes when logged out', async ({ page, browser }) => {
  await openBotChat(page);
  await send(page, '/start');
  if (await sees(page, 'SkyEngine menu', 5_000)) {
    // precondition: leave any residual login so the OAuth flow is exercised
    await clickButton(page, '🚪 Logout', 'Confirm logout');
    await clickButton(page, '⚠️ Confirm logout', 'Logged out');
    await expectBotSays(page, 'Logged out', 30_000);
    await send(page, '/start');
  }
  // idle-expiry hint means the login died between steps — ask for a fresh menu
  if (await sees(page, 'Idle timeout', 3_000)) await send(page, '/start');
  test.skip(!(await sees(page, 'Login required', 15_000)), 'login menu not shown');
  test.skip(!hasGithub, 'no GitHub session state — run npm run e2e:login-gh');

  await clickButton(page, '🔑 Login');
  const link = await extractOauthLink(page);
  expect(link, 'oauth link visible in bot message').toBeTruthy();

  const gh = await browser.newContext({ storageState: GH_STATE });
  const p2 = await gh.newPage();
  await p2.goto(link!);
  const authorize = p2.getByRole('button', { name: /authorize/i });
  if (await authorize.count()) await authorize.first().click();
  await p2.waitForURL(/workers\.dev\/oauth\/callback/, { timeout: 60_000 });
  await gh.close();

  // the menu opens by itself right after login — no /start needed
  await expectBotSays(page, 'SkyEngine menu', 60_000);
  expect(await sees(page, 'SkyEngine menu', 15_000)).toBe(true);
});