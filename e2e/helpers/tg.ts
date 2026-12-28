// helpers/tg.ts — resilient Telegram Web drivers (text/role based, version tolerant).
import { expect, Page } from '@playwright/test';

export const TG_URL = 'https://web.telegram.org/a/';

/** Telegram Web shows 'updating…' in the header while its websocket reconnects;
 *  clicks do not dispatch during that window and the view may reset. Wait it
 *  out, and if it persists, reload and re-open the chat. */
export async function ensureStable(page: Page, name = 'skyengine') {
  for (let i = 0; i < 2; i++) {
    const up = page.getByText(/updating/i);
    if (!(await up.count())) return;
    await page.waitForTimeout(5000);
    if (!(await page.getByText(/updating/i).count())) return;
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);
    try { await openBotChat(page, name); } catch { /* retry loop continues */ }
  }
}

/** Open the chat with the bot, retrying until the composer is ready. */
export async function openBotChat(page: Page, name = 'skyengine') {
  await ensureStable(page, name);
  for (let attempt = 0; attempt < 3; attempt++) {
    await page.goto(TG_URL);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(1500);
    const chat = page.locator(`text=${name}`).first();
    try {
      await chat.click({ timeout: 20_000 });
    } catch { /* list still loading — retry */ }
    try {
      await page.locator('div[contenteditable="true"]').last().waitFor({ timeout: 15_000 });
      return;
    } catch {
      // chat didn't open — retry
    }
  }
  throw new Error(`could not open chat with ${name}`);
}

/** Type a message into the chat composer (contenteditable) and send it. */
export async function send(page: Page, text: string) {
  await ensureStable(page);
  await ensureChatOpen(page);
  // defensive: close leftover modals (e.g. Telegram Web's "Open Link" dialog)
  await closeDialogIfAny(page);
  const composer = page.locator('div[contenteditable="true"]').last();
  await composer.waitFor({ timeout: 20_000 });
  await composer.click();
  await composer.fill(text);
  await composer.press('Enter');
  await page.waitForTimeout(800);
}

/** Close Telegram Web's "Open Link" confirmation dialog if one is open. */
export async function closeDialogIfAny(page: Page) {
  const dlg = page.locator('dialog[open]');
  if (!(await dlg.count())) return;
  const cancel = dlg.locator('button:has-text("Cancel")').first();
  if (await cancel.count()) await cancel.click({ timeout: 5_000 }).catch(() => {});
  else await page.keyboard.press('Escape').catch(() => {});
  await page.waitForTimeout(300);
}

/** The view can reset to the chat list when Telegram Web's socket drops.
 *  No composer means we are not inside a chat — reopen it. */
export async function ensureChatOpen(page: Page) {
  if (await page.locator('div[contenteditable="true"]').count()) return;
  await openBotChat(page);
}

/** Click an inline keyboard button by visible label. Telegram Web renders emoji
 *  as <img> and splits text nodes, so accessible names are unreliable — try
 *  role, full text, bare word (bubbles to the button), then :has-text.
 *  With `expectText`, verify the page actually switched and retry the click:
 *  transient non-dispatches are Telegram Web's dominant flake. */
export async function clickButton(page: Page, label: string, expectText?: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    await ensureStable(page);
    await ensureChatOpen(page);
    await closeDialogIfAny(page);
    if (await clickOnce(page, label)) {
      if (!expectText) {
        await page.waitForTimeout(800);
        return;
      }
      if (await sees(page, expectText, 10_000)) return;
      // page did not switch — loop and click again
    }
  }
  throw new Error(`clickButton: '${label}' never led to '${expectText ?? 'a click'}'`);
}

async function clickOnce(page: Page, label: string): Promise<boolean> {
  const byRole = page.getByRole('button', { name: label });
  if (await byRole.count()) {
    await byRole.last().click();
    return true;
  }
  const byText = page.getByText(label, { exact: false });
  if (await byText.count()) {
    await byText.last().click();
    return true;
  }
  const word = label.replace(/^[^\p{L}\p{N}]+/u, '').trim(); // strip leading emoji/symbols
  // the word lives in a text node inside the button — clicking it bubbles to the button
  const byWord = page.getByText(word, { exact: false });
  if (await byWord.count()) {
    await byWord.last().click();
    return true;
  }
  const byHas = page.locator(`button:has-text("${word}")`);
  if (await byHas.count()) {
    await byHas.last().click({ timeout: 15_000 });
    return true;
  }
  return false;
}

/** Wait until the bot has said something containing `text`. */
export async function expectBotSays(page: Page, text: string, timeout = 45_000) {
  await ensureChatOpen(page);
  await expect(page.getByText(text, { exact: false }).last()).toBeVisible({ timeout });
}

/** True if `text` is currently visible on screen. */
export async function sees(page: Page, text: string, timeout = 15_000) {
  try {
    await expect(page.getByText(text, { exact: false }).first()).toBeVisible({ timeout });
    return true;
  } catch {
    return false;
  }
}

/** Extract the OAuth login link. Polls: Telegram Web may show an "Open Link"
 *  confirmation dialog with the URL split across text nodes — reconstruct it
 *  from the dialog, else scan the DOM for a contiguous URL (href attributes).
 *  Query params are sanitized: dialog text can glue button labels onto the
 *  query (e.g. `n=abc?CancelOpen`), while nonces are alphanumeric and chat ids numeric. */
export async function extractOauthLink(page: Page, timeout = 20_000): Promise<string | null> {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    let raw: string | null = null;
    const dialog = page.locator('[role="dialog"], dialog');
    if (await dialog.count()) {
      const txt = (await dialog.first().textContent().catch(() => '')) || '';
      const m = txt.match(/https:\/\/[^\s"']*oauth\/start\?[^\s"']*/);
      if (m) raw = m[0];
    }
    if (!raw) {
      const body = await page.content();
      const m = body.match(/https:\/\/[^\s"'<>]*oauth\/start\?[^\s"'<>]*/);
      if (m) raw = m[0].replace(/&amp;/g, '&'); // DOM hrefs HTML-escape &
    }
    if (raw) {
      try {
        const u = new URL(raw);
        // dialog text can glue button labels onto the query ('n=abc?CancelOpen');
        // a legit param value never contains '?' — cut there, then keep alnum/digits
        const n = (u.searchParams.get('n') || '').split('?')[0].replace(/[^A-Za-z0-9]/g, '');
        const chat = (u.searchParams.get('chat') || '').split('?')[0].replace(/[^0-9]/g, '');
        if (n && chat) {
          await closeDialogIfAny(page); // don't leave the modal blocking the page
          return `https://${u.host}/oauth/start?chat=${chat}&n=${n}`;
        }
      } catch { /* unparseable — keep polling */ }
    }
    await page.waitForTimeout(1000);
  }
  return null;
}

/** Which menu is showing: 'login', 'main', or 'unknown'.
 *  Main is checked first: stale login-menu text lingers in the DOM briefly
 *  while the bot deletes the old message after switching menus. */
export async function whichMenu(page: Page): Promise<'login' | 'main' | 'unknown'> {
  if (await sees(page, 'SkyEngine menu', 5_000)) return 'main';
  if (await sees(page, 'Login required', 15_000)) return 'login';
  return 'unknown';
}