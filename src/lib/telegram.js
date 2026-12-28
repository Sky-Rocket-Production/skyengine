// telegram.js — thin helpers around the Telegram Bot API.
import { chunkText } from './pure.js';
export function apiBase(token) {
  return `https://api.telegram.org/bot${token}`;
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
export { escapeHtml };

/** Send a message (HTML). Returns the Telegram JSON response. */
export async function sendMessage(token, chatId, text, opts = {}) {
  const res = await fetch(`${apiBase(token)}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', ...opts }),
  });
  return res.json();
}

/** Send long content, split below Telegram's 4096-char limit. Collects message IDs when `ids` given. */
export async function sendChunked(token, chatId, text, limit = 3800, ids = null) {
  const push = (res) => { if (ids) ids.push(res?.result?.message_id); };
  for (const c of chunkText(text, limit)) push(await sendMessage(token, chatId, c));
}

/** Send a photo (URL, e.g. QuickChart) with an HTML caption. */
export async function sendPhoto(token, chatId, url, caption) {
  const res = await fetch(`${apiBase(token)}/sendPhoto`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, photo: url, caption, parse_mode: 'HTML' }),
  });
  return res.json();
}

/** Answer a callback query (inline keyboard button press). */
export async function answerCallback(token, callbackQueryId, text) {
  const body = { callback_query_id: callbackQueryId };
  if (text) body.text = text;
  const res = await fetch(`${apiBase(token)}/answerCallbackQuery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.json();
}

/** Edit an existing message (used for menu navigation). */
export async function editMessage(token, chatId, messageId, text, keyboard) {
  const res = await fetch(`${apiBase(token)}/editMessageText`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      message_id: messageId,
      text,
      parse_mode: 'HTML',
      reply_markup: keyboard,
    }),
  });
  return res.json();
}

/** Delete a message (used to keep the chat from flooding with old menus). */
export async function deleteMessage(token, chatId, messageId) {
  const res = await fetch(`${apiBase(token)}/deleteMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, message_id: messageId }),
  });
  return res.json();
}

/** Set webhook + secret (run once after deploy). */
export async function setWebhook(token, url, secret) {
  const res = await fetch(`${apiBase(token)}/setWebhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, secret_token: secret, drop_pending_updates: false }),
  });
  return res.json();
}

/** Delete webhook (switch back to polling for local dev). */
export async function deleteWebhook(token) {
  const res = await fetch(`${apiBase(token)}/deleteWebhook`, { method: 'POST' });
  return res.json();
}