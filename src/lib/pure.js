// pure.js — pure helpers extracted from the bot so every edge case is unit-testable
// without Telegram, GitHub, or the network. Monitor/telegram delegate to these.

// ── webhook dedupe ──
/** Recent-update-id list helpers: a small window of seen ids instead of a
 *  watermark, so one out-of-band high id can never blacklist real updates. */
export function isDupUpdate(recent, uid) {
  if (!uid) return false;
  return (recent || []).includes(uid);
}

export function rememberUpdate(recent, uid, cap = 20) {
  if (!uid) return recent || [];
  const next = (recent || []).filter((x) => x !== uid);
  next.push(uid);
  return next.length > cap ? next.slice(-cap) : next;
}

// ── login gate ──
/** /start always passes (it shows the login menu when logged out); everything else needs login. */
export function gateAllows(cmdName, logged) {
  if (logged) return true;
  return cmdName === 'start';
}

/** Idle expiry check: true when the login has been idle longer than idleMs. */
export function isIdle(login, now, idleMs) {
  if (!login) return false;
  return now - (login.ts || 0) > idleMs;
}

// ── OAuth nonce lifecycle ──
/** Result of checking an issued nonce: 'ok' (valid), 'extend' (expired → refresh), 'reject'. */
export function nonceCheck(issued, n, chat, now) {
  if (!issued || issued.n !== n || String(issued.chatId) !== String(chat)) return 'reject';
  if (!(issued.exp > now)) return 'extend'; // missing/invalid exp → treat as expired (fail safe)
  return 'ok';
}

/** Drop states older than ttl ms; returns a new map. */
export function sweepStates(states, now, ttlMs) {
  const out = {};
  for (const [k, v] of Object.entries(states || {})) {
    if (now - v.ts <= ttlMs) out[k] = v;
  }
  return out;
}

// ── model input ──
/** Parse "<url> <api key> [model name]" — model optional, default handled by caller. */
export function parseModelInput(text) {
  const [url, key, model] = String(text || '').trim().split(/\s+/);
  if (!url || !/^https?:\/\/\S+$/i.test(url)) return { error: 'bad url' };
  if (!key) return { error: 'missing key' };
  return model ? { url, key, model } : { url, key, model: null };
}

// ── cost input ──
/** Parse "12.5 [2026-11]" → {usd, month?} or {error}. */
export function parseCost(text) {
  const [raw, month] = String(text || '').trim().split(/\s+/);
  const usd = parseFloat(raw);
  if (!Number.isFinite(usd) || usd < 0) return { error: 'bad amount' };
  if (month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return { error: 'bad month' };
  return month ? { usd, month } : { usd };
}

// ── repo name ──
export function validateRepoName(name) {
  return /^[\w.-]{1,100}$/.test(String(name || '')); // GitHub repo names: 1-100 chars
}

// ── watch input: "chain address" ──
export function parseWatch(text, isValidAddress) {
  const [chainRaw, address] = String(text || '').trim().split(/\s+/);
  const chain = chainRaw ? chainRaw.toLowerCase() : '';
  if (!chain || !address || !isValidAddress(chain, address)) return { error: 'bad format' };
  return { chain, address };
}

// ── message chunking (Telegram 4096 limit) ──
export function chunkText(text, limit = 3800) {
  text = String(text ?? '');
  if (!Number.isFinite(limit) || limit < 1) limit = 3800; // guard: degenerate limit must not loop forever
  if (text.length <= limit) return [text];
  const hi = (c) => c >= 0xd800 && c <= 0xdbff;
  const lo = (c) => c >= 0xdc00 && c <= 0xdfff;
  const chunks = [];
  let rest = text;
  while (rest.length > limit) {
    let cut = rest.lastIndexOf('\n', limit);
    if (cut < limit * 0.5) cut = limit;
    if (cut > 0 && hi(rest.charCodeAt(cut - 1)) && lo(rest.charCodeAt(cut))) cut -= 1; // don't split an emoji pair
    if (cut <= 0) cut = limit;
    chunks.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  if (rest.length) chunks.push(rest);
  return chunks;
}

/** Full history as one readable string: every message with a role icon. */
export function formatFullHistory(msgs) {
  return (msgs || []).map((m) => `${m.role === 'user' ? '🧑' : '🤖'} ${m.content ?? ''}`).join('\n\n');
}

/** Session view body: title, message count and the tail of the conversation,
 *  so selecting a session loads its history like OpenCode's session view. */
export function formatSessionView(title, msgs, cap = 8, each = 200) {
  const all = msgs || [];
  const lines = all.slice(-cap).map((m) => `${m.role === 'user' ? '🧑' : '🤖'} ${String(m.content ?? '').slice(0, each)}`);
  return `🗂 <b>Session «${title}»</b> (${all.length} messages)\n\n${lines.join('\n\n')}`;
}

// ── scope mode ──
/** Effective scope mode: 'org' (default) keeps every GitHub operation on org
 *  credentials; 'outside' (outside-org-mode) re-enables the personal PAT for
 *  resources outside the org. Legacy stored value 'full' maps to 'outside'. */
export function scopeMode(cfg) {
  const s = cfg && cfg.scope;
  return s === 'outside' || s === 'full' ? 'outside' : 'org';
}

/** Which credential org-scope mode may use: the org App installation token,
 *  a dedicated org-scoped fine-grained PAT (GITHUB_ORG_TOKEN), or nothing.
 *  The personal GITHUB_TOKEN is never a valid org-scope credential. */
export function orgTokenSource(env) {
  if (env.SKY_ROCKET_AUTOMATION_PRIVATE_KEY && env.SKY_ROCKET_AUTOMATION_APP_ID) return 'app';
  if (env.GITHUB_ORG_TOKEN) return 'org-pat';
  return 'none';
}

/** Model tool surface per scope mode: the agent loop (org tools) exists only in
 *  org-mode; outside-org-mode runs the model as a plain chatbot without tools. */
export function modelTools(mode, agentTools) {
  return mode === 'org' ? agentTools : undefined;
}

// ── sessions (OpenCode-style: per-session records, recency order, compaction) ──
/** Split the legacy inline-messages sessions map into a slim index plus
 *  per-session message records. Idempotent: new-format entries have no messages. */
export function splitLegacySessions(raw) {
  const index = {};
  const msgs = {};
  let changed = false;
  for (const [id, s] of Object.entries(raw || {})) {
    if (Array.isArray(s.messages)) {
      changed = true;
      msgs[id] = s.messages;
      index[id] = { title: s.title || '', createdAt: s.createdAt || 0, updatedAt: s.updatedAt || s.createdAt || 0, count: s.messages.length };
    } else {
      index[id] = s;
    }
  }
  return { index, msgs, changed };
}

/** Compact when the stored log grows past the threshold (OpenCode compacts near
 *  its context limit instead of dropping history silently). */
export function shouldCompact(messages, threshold = 24) {
  return (messages || []).length > threshold;
}

/** Session ids for the picker, most recently touched first, archived hidden. */
export function sortIndex(index) {
  return Object.entries(index || {})
    .filter(([, e]) => !e.archived)
    .sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0))
    .map(([id]) => id);
}

// ── callback routing ──
/** Normalise a callback data string to its switch key: dynamic suffixes
 *  (m:s:use:<id>) map back to the static case label. */
export function switchKey(data) {
  const d = data || '';
  return d.startsWith('m:s:use:') ? 'm:s:use' : d;
}

// ── sessions ──
/** Cap a message list to the last `cap` entries. */
export function capList(list, cap) {
  const l = list || [];
  return cap <= 0 ? [] : l.slice(-cap); // slice(-0) would return the whole list — guard it
}

/** Truncate a stored message body so DO storage values stay small. */
export function truncateBody(content, cap = 4000) {
  return String(content ?? '').slice(0, cap);
}