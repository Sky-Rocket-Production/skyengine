// Monitor — Durable Object of the personal bot.
// Stores: model URL + key, watched wallets, scan state, payment events, monthly costs.
// Interaction: slash commands (/command) OR the button menu (/start, BotFather style).
// Plain messages go to the model; messages sent while waiting for menu input are used as that value.
import { getChain, symbolForTransfer } from '../chains/index.js';
import { runModel, runModelRaw } from '../lib/model.js';
import { AGENT_TOOLS, AGENT_MAX_ITERATIONS, isAllowedTool, safeToolPath } from '../lib/agent.js';
import { sendMessage, sendChunked, sendPhoto, editMessage, answerCallback, deleteMessage } from '../lib/telegram.js';
import { listRepos, createRepo, putFile, logFileName, workLogMarkdown, paymentLogMarkdown } from '../lib/ledger.js';
import { parseCommand, menuKeyboard, scopeKeyboard, scopeConfirmKeyboard } from '../lib/commands.js';
import { gateAllows, isIdle, nonceCheck, sweepStates, parseCost, validateRepoName, parseWatch, truncateBody, scopeMode, orgTokenSource, switchKey, splitLegacySessions, shouldCompact, sortIndex, modelTools, parseModelInput, isDupUpdate, rememberUpdate, formatSessionView, formatFullHistory } from '../lib/pure.js';
import { findCodespace, codespaceState, startCodespace, stopCodespace, listCodespaces } from '../lib/codespaces.js';
import { githubToken, appInstallationToken } from '../lib/ghapp.js';
import { push as pushPage, pop as popPage, top as topPage } from '../lib/navstack.js';
import { titleFrom, contextOf, capMessages } from '../lib/sessions.js';
import { formatUnits, usdOf, decimalsOf } from '../lib/money.js';
import { monthKey, lastMonths, buildChartUrl } from '../lib/report.js';

const REVENUE_CAP = 1000;
const PENDING_TTL_MS = 10 * 60 * 1000;

const MENU_TOP_TEXT = '🤖 <b>SkyEngine menu</b> — pick an action:';

export class Monitor {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.storage = state.storage;
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === 'POST' && url.pathname === '/handle') {
      await this.handle(await request.json());
      return new Response('ok');
    }
    if (request.method === 'POST' && url.pathname === '/scan') {
      await this.scan();
      return new Response('ok');
    }
    if (request.method === 'POST' && url.pathname === '/oauth-state') {
      const { chat, n } = await request.json();
      // Only the most recently issued nonce for this chat is valid; an expired one
      // is extended on click so a late tap on the menu's URL button still works.
      const issued = await this.storage.get('loginNonce');
      const check = nonceCheck(issued, n, chat, Date.now());
      if (check === 'reject') return Response.json({ ok: false });
      if (check === 'extend') {
        issued.exp = Date.now() + 300_000;
        await this.storage.put('loginNonce', issued);
      }
      const states = (await this.storage.get('oauthStates')) || {};
      states[n] = { chat: String(chat), ts: Date.now() };
      await this.storage.put('oauthStates', sweepStates(states, Date.now(), 5 * 60 * 1000));
      return Response.json({ ok: true });
    }
    if (request.method === 'POST' && url.pathname === '/oauth-check') {
      const { chat, n } = await request.json();
      const states = (await this.storage.get('oauthStates')) || {};
      const s = states[n];
      if (!s || s.chat !== String(chat) || Date.now() - s.ts > 5 * 60 * 1000) return Response.json({ ok: false });
      delete states[n];
      await this.storage.delete('loginNonce'); // single use: link dead after a successful check
      await this.storage.put('oauthStates', states);
      return Response.json({ ok: true });
    }
    if (request.method === 'POST' && url.pathname === '/login') {
      const { chat, github, n } = await request.json();
      await this.storage.put('login', { chat: String(chat), github, ts: Date.now() });
      // Kill the login link message + its nonce + its temp entry.
      const lm = await this.storage.get('loginMsg');
      if (lm) {
        try { await deleteMessage(this.env.TELEGRAM_BOT_TOKEN, lm.chatId, lm.id); } catch { /* gone */ }
        const temps = ((await this.storage.get('tempMsgs')) || []).filter((t) => t.id !== lm.id);
        await this.storage.put('tempMsgs', temps);
        await this.storage.delete('loginMsg');
      }
      if (n) {
        const states = (await this.storage.get('oauthStates')) || {};
        delete states[n];
        await this.storage.put('oauthStates', states);
      }
      // Auto-open the main menu: the login menu and link must not linger.
      await this.storage.delete('pending');
      await this.sendMenu(String(chat));
      return new Response('ok');
    }
    if (request.method === 'POST' && url.pathname === '/notify') {
      const { chat, text, temp } = await request.json();
      // Success notices self-delete; failures persist (tracked) so they are never missed.
      if (temp) {
        await this.sendTemp(String(chat), text, 20_000);
        return Response.json({ ok: true });
      }
      const res = await sendMessage(this.env.TELEGRAM_BOT_TOKEN, String(chat), text);
      await this.trackMsg(res);
      return new Response('ok');
    }
    if (request.method === 'POST' && url.pathname === '/cs-report') {
      const body = await request.json().catch(() => ({}));
      if (typeof body.url === 'string' && /^https?:\/\//.test(body.url)) {
        const c = await this.getConfig();
        c.modelUrl = body.url;
        await this.setConfig(c);
        await this.storage.delete('csProbe');
        await this.send(this.env.ADMIN_CHAT_ID, `✅ Endpoint updated automatically: <code>${body.url}</code>`);
      }
      return new Response('ok');
    }
    return new Response('ok');
  }

  async getConfig() {
    return (await this.storage.get('cfg')) || { modelUrl: null, modelKey: null, watch: {} };
  }
  async setConfig(c) {
    await this.storage.put('cfg', c);
  }

  async send(chatId, html, keyboard) {
    if (!this.env.TELEGRAM_BOT_TOKEN) return;
    const res = await sendMessage(this.env.TELEGRAM_BOT_TOKEN, chatId, html, keyboard ? { reply_markup: keyboard } : undefined);
    await this.trackMsg(res);
    return res;
  }

  // Remember bot message IDs so Exit can remove them from the chat.
  async trackMsg(res) {
    const id = res?.result?.message_id;
    if (!id) return;
    const ids = (await this.storage.get('msgIds')) || [];
    ids.push(id);
    if (ids.length > 300) ids.splice(0, ids.length - 300);
    await this.storage.put('msgIds', ids);
  }

  // ── Chat-flood control: one mutable menu message; results are edited into it ──
  async menuMsgId() {
    return (await this.storage.get('menuMsg')) || null;
  }

  async sendMenu(chatId, extraDeleteId) {
    if (!this.env.TELEGRAM_BOT_TOKEN) return;
    await this.storage.put('menuStack', []);
    const old = await this.menuMsgId();
    const targets = [old, extraDeleteId].filter(Boolean);
    for (const id of targets) await this.deleteMsg(chatId, id);
    const res = await sendMessage(this.env.TELEGRAM_BOT_TOKEN, chatId, await this.pageText('top'), { reply_markup: menuKeyboard('top') });
    await this.trackMsg(res);
    const id = res?.result?.message_id;
    if (id) await this.storage.put('menuMsg', id);
  }

  /** Show a result inside the current menu message (BotFather-style single-message flow). */
  async editResult(chatId, text, keyboard) {
    if (!this.env.TELEGRAM_BOT_TOKEN) return;
    await this.pushMenuPage('result');
    const kb = keyboard || menuKeyboard('result');
    const id = await this.menuMsgId();
    if (id) {
      try {
        await editMessage(this.env.TELEGRAM_BOT_TOKEN, chatId, id, text, kb);
        return;
      } catch { /* message deleted — fall through */ }
    }
    const res = await sendMessage(this.env.TELEGRAM_BOT_TOKEN, chatId, text, { reply_markup: kb });
    const mid = res?.result?.message_id;
    if (mid) await this.storage.put('menuMsg', mid);
  }

  // ── Delete with one retry (Telegram rate-limits bulk deletes) ──
  async deleteMsg(chatId, id) {
    for (let i = 0; i < 2; i++) {
      try { await deleteMessage(this.env.TELEGRAM_BOT_TOKEN, chatId, id); return true; } catch {
        if (i === 0) await new Promise((r) => setTimeout(r, 400));
      }
    }
    return false;
  }

  // ── Tiny navigation stack so « Back returns to the previous page ──
  async menuStack() {
    return (await this.storage.get('menuStack')) || [];
  }

  // Session index (slim) + per-session message records, OpenCode-style: the
  // list stays small, history lives beside its session and can outlive one value.
  async sessions() {
    const raw = (await this.storage.get('sessions')) || {};
    if (Object.values(raw).some((s) => Array.isArray(s.messages))) {
      const { index, msgs } = splitLegacySessions(raw);
      for (const [id, m] of Object.entries(msgs)) await this.storage.put(`msgs:${id}`, m);
      await this.storage.put('sessions', index);
      return index;
    }
    return raw;
  }

  async sessionMessages(id) {
    return (await this.storage.get(`msgs:${id}`)) || [];
  }

  async putSessionMessages(id, msgs) {
    await this.storage.put(`msgs:${id}`, msgs);
  }

  async activeSessionId() {
    return (await this.storage.get('activeSession')) || null;
  }

  async sessionsKeyboard() {
    const index = await this.sessions();
    const active = await this.activeSessionId();
    const ids = sortIndex(index);
    const per = 4;
    const maxPage = Math.max(0, Math.ceil(ids.length / per) - 1);
    const page = Math.min(Number(await this.storage.get('sessionsPage')) || 0, maxPage);
    const rows = [];
    const slice = ids.slice(page * per, page * per + per);
    for (let i = 0; i < slice.length; i += 2) {
      rows.push(slice.slice(i, i + 2).map((id) => ({
        text: `${id === active ? '🟢 ' : ''}${index[id].title || id}`.slice(0, 24),
        callback_data: `m:s:use:${id}`,
      })));
    }
    if (maxPage > 0) {
      rows.push([
        { text: '« Prev', callback_data: 'm:s:prev' },
        { text: 'Next »', callback_data: 'm:s:next' },
      ]);
    }
    rows.push([
      { text: '➕ New session', callback_data: 'm:s:new' },
      { text: '🗑 End active', callback_data: 'm:s:end' },
    ]);
    rows.push([{ text: '« Back', callback_data: 'm:back' }]);
    return { inline_keyboard: rows };
  }

  // ── The keyboard that belongs to a page; menuKeyboard lacks the dynamic pages ──
  async pageKeyboard(page) {
    if (page === 'sessions') return this.sessionsKeyboard();
    if (page === 'scope') return scopeKeyboard(scopeMode(await this.getConfig()));
    if (page === 'scopeconf') return scopeConfirmKeyboard();
    return menuKeyboard(page);
  }

  async pushMenuPage(page) {
    await this.storage.put('menuStack', pushPage(await this.menuStack(), page));
  }

  async pageText(page) {
    const c = await this.getConfig();
    if (page === 'top') {
      const login = await this.storage.get('login');
      const who = login?.github ? ` — 👤 ${login.github}` : '';
      return `🤖 <b>SkyEngine menu</b>${who} — pick an action:`;
    }
    if (page === 'model') {
      const cur = c.modelUrl ? `<code>${c.modelUrl}</code>` : 'not set';
      const key = c.modelKey ? '✅ set via bot' : (this.env.MODEL_API_KEY ? '✅ secret MODEL_API_KEY' : '⚠️ missing');
      const mdl = c.modelName ? `<code>${c.modelName}</code>` : 'auto';
      return `🤖 <b>Model</b>\n\nURL: ${cur}\nAPI key: ${key}\nModel: ${mdl}\n\n✏️ change URL + key · 🗑 delete model`;
    }
    if (page === 'wallets') {
      const entries = Object.entries(c.watch || {});
      const list = entries.length
        ? entries.map(([ch, addr]) => `• <b>${ch}</b>: <code>${addr}</code>`).join('\n')
        : 'No wallets watched yet.';
      return `👛 <b>Watched wallets</b>\n\n${list}`;
    }
    if (page === 'cs') return '☁️ <b>Codespace uplink</b>\n\nManage the machine hosting the model endpoint.';
    if (page === 'sessionview') {
    const index = await this.sessions();
    const id = await this.activeSessionId();
    const e = id ? index[id] : null;
    const msgs = id ? await this.sessionMessages(id) : [];
    return formatSessionView(e ? (e.title || id) : '(none)', msgs);
  }
  if (page === 'sessions') {
      const index = await this.sessions();
      const id = await this.activeSessionId();
      const e = id ? index[id] : null;
      const title = e ? (e.title || id) : '(none)';
      const n = e ? e.count : 0;
      let preview = '';
      if (id) {
        const msgs = await this.sessionMessages(id);
        const last = msgs.slice(-3).map((m) => `${m.role === 'user' ? '🧑' : '🤖'} ${truncateBody(m.content, 80)}`).join('\n');
        if (last) preview = `\n\n${last}`;
      }
      return `🗂 <b>Sessions</b>\n\nActive: <b>${title}</b> (${n} messages)\n\nPick a session to switch, or start a new one.${preview}`;
    }
    if (page === 'modeladv') return '⚙️ <b>Model advanced</b>';
    if (page === 'walletsadv') return '⚙️ <b>Wallets advanced</b>';
    if (page === 'csadv') return '⚙️ <b>Codespace advanced</b>';
    if (page === 'login') return '🔒 <b>Login required</b>\n\nTap 🔑 Login — a browser tab opens; approve with an allowed GitHub account.';
    if (page === 'finance') return '💰 <b>Finance</b>\n\nBalances, costs and the profit chart.';
    if (page === 'scope') {
      const c = await this.getConfig();
      const mode = scopeMode(c);
      const org = this.env.ORG_NAME || 'Sky-Rocket-Production';
      return mode === 'org'
        ? `🔒 <b>Scope mode: org-mode</b>\n\nGitHub operations run only with an org credential: the App installation token for <b>${org}</b> or the org-scoped fine-grained PAT (GITHUB_ORG_TOKEN). The personal PAT is disabled.\n\nSwitch to outside-org-mode only when you intentionally manage resources outside ${org}.`
        : `🔓 <b>Scope mode: outside-org-mode</b>\n\nThe model behaves as a general chatbot: no org agent tools, free conversation and answers outside the org area. Org credentials still serve the menu operations when you use them.`;
    }
    if (page === 'scopeconf') {
      return `⚠️ <b>Switch to outside-org-mode?</b>\n\nThe model leaves the org agent loop and behaves as a general chatbot outside the org area: no agent tools, free conversation. Org credentials keep serving the menu operations when you use them.`;
    }
    if (page === 'logout') return '🚪 <b>Logout</b>\n\nSaves everything first (all sessions stay in storage + an archive log is written), then ends the active session, removes every bot message from this chat, and logs you out.\n\nYour own messages cannot be deleted by the bot.';
    return MENU_TOP_TEXT;
  }

  // ── Public log into the workspace repo (failures never block the main flow) ──
  async publicLog(kind, markdown) {
    const token = await this.ghToken();
    if (!token) return;
    try {
      const seq = (await this.storage.get('logSeq')) || 0;
      await this.storage.put('logSeq', seq + 1);
      const repo = this.env.WORKSPACE_REPO || 'workspace';
      const org = this.env.ORG_NAME || 'Sky-Rocket-Production';
      const path = logFileName(Date.now(), seq, kind);
      await putFile(token, org, repo, path, markdown, `log: ${kind} ${seq}`);
    } catch {
      // logging is secondary — a GitHub error must not break chat/wallet scanning
    }
  }

  // ── Idle auto-logout: refresh on activity, expire after LOGIN_IDLE_MINUTES ──
  async touchLogin(chatId) {
    const login = await this.storage.get('login');
    if (!login) return false;
    const idleMs = (Number(this.env.LOGIN_IDLE_MINUTES) || 30) * 60 * 1000;
    if (isIdle(login, Date.now(), idleMs)) {
      await this.storage.delete('login');
      // remove the live menu too — a stale menu on screen invites dead button taps
      const mm = await this.menuMsgId();
      if (mm) {
        try { await deleteMessage(this.env.TELEGRAM_BOT_TOKEN, chatId, mm); } catch { /* gone */ }
        await this.storage.delete('menuMsg');
      }
      await this.sendTemp(chatId, '🔒 Idle timeout — logged out. Open /start to log in again.');
      return false;
    }
    login.ts = Date.now();
    await this.storage.put('login', login);
    return true;
  }

  async handle(update) {
    // Telegram retries failed webhook deliveries — drop duplicates by a small
    // window of seen update ids (a watermark could be poisoned by out-of-band ids).
    const uid = update.update_id;
    if (uid) {
      let recent = await this.storage.get('recentUpdates');
      if (recent == null) {
        const legacy = await this.storage.get('lastUpdate');
        recent = legacy != null ? [legacy] : [];
        await this.storage.delete('lastUpdate');
      }
      if (isDupUpdate(recent, uid)) return;
      await this.storage.put('recentUpdates', rememberUpdate(recent, uid));
    }
    // Inline keyboard buttons (menu) take their own path.
    if (update.callback_query) {
      await this.handleCallback(update.callback_query);
      return;
    }

    const msg = update.message;
    if (!msg?.text) return;
    const chatId = msg.chat.id;
    const text = msg.text.trim();

    // Only the owner may use the bot; strangers only ever see a public presence reply on /start.
    const admin = String(this.env.ADMIN_CHAT_ID || '');
    if (admin && String(chatId) !== admin) {
      if (text === '/start') {
        await this.sendTemp(chatId, '👋 I am SkyEngine — a private automation bot for its owner. Usage requires an allowed GitHub account. Code: https://github.com/Sky-Rocket-Production/skyengine');
      }
      return;
    }

    const cmd = parseCommand(text);

    // Login gate: everything except /start (which shows the login menu) waits behind a fresh login.
    const logged = !!(await this.storage.get('login'));
    if (!gateAllows(cmd?.cmd, logged)) {
      await this.sendTemp(chatId, '🔒 Login required — open /start');
      return;
    }
    if (logged && !(await this.touchLogin(chatId))) return;

    if (cmd) {
      // A new command always clears stale pending input so it is not consumed by mistake.
      await this.storage.delete('pending');
      await this.dispatch(cmd, chatId, msg.message_id);
      return;
    }

    // Hint for the old free-text admin habits — everything lives in /command or /start now.
    if (/^(model\s*:|theo dõi ví|bỏ ví|tạo repo)/i.test(text)) {
      await this.send(chatId, 'ℹ️ Admin actions moved to slash commands or the <code>/start</code> menu');
      return;
    }

    // Waiting for menu input? This message is the value of that action.
    const pending = await this.storage.get('pending');
    if (pending && String(pending.chatId) === String(chatId) && Date.now() - (pending.ts || 0) < PENDING_TTL_MS) {
      await this.storage.delete('pending');
      await this.runPending(pending.action, text, chatId, msg.message_id);
      return;
    }

    // ── Plain message: run the model, then publish a public log ──
    const c = await this.getConfig();
    if (!c.modelUrl) {
      await this.send(chatId, '⚠️ No model configured — open /start → 🤖 Model → ✏️ Change URL + key.');
      return;
    }
    await this.answerWithModel(chatId, text, msg.message_id);
  }

  // ── Temporary messages (hints) live `ttl` ms then delete themselves ──
  async sendTemp(chatId, text, ttl = 5_000) {
    const res = await this.send(chatId, text);
    const id = res?.result?.message_id;
    if (!id) return null;
    const temps = (await this.storage.get('tempMsgs')) || [];
    temps.push({ chatId, id, deleteAt: Date.now() + ttl });
    await this.storage.put('tempMsgs', temps);
    const next = Date.now() + ttl;
    const cur = await this.state.storage.getAlarm();
    if (!cur || cur > next) await this.state.storage.setAlarm(next);
    return id;
  }

  async sweepTempMessages() {
    const now = Date.now();
    const temps = (await this.storage.get('tempMsgs')) || [];
    if (!temps.length) return;
    const keep = [];
    for (const t of temps) {
      if (t.deleteAt <= now) {
        await this.deleteMsg(t.chatId, t.id);
      } else {
        keep.push(t);
      }
    }
    await this.storage.put('tempMsgs', keep);
    if (keep.length) {
      await this.state.storage.setAlarm(Math.min(...keep.map((t) => t.deleteAt)));
    }
  }

  // ── Call the model with session context, send the result, publish the public log ──
  async answerWithModel(chatId, prompt, msgId, skipUserPush = false) {
    const sid = await this.activeSessionId();
    if (!sid) {
      // One hint at a time: while a temporary hint is still alive, stay silent.
      const temps = (await this.storage.get('tempMsgs')) || [];
      const hintAlive = temps.some((t) => t.deleteAt > Date.now());
      if (!hintAlive) {
        await this.sendTemp(chatId, '⚠️ No active session — open /start → 🗂 Sessions → ➕ New session, then send your message.');
      }
      // Try to remove the user message that triggered the hint (Telegram may refuse in private chats).
      if (msgId) {
        try { await deleteMessage(this.env.TELEGRAM_BOT_TOKEN, chatId, msgId); } catch { /* not deletable */ }
      }
      return;
    }
    const c = await this.getConfig();
    const index = await this.sessions();
    const now = Date.now();
    if (!index[sid]) index[sid] = { title: '', createdAt: now, updatedAt: now, count: 0 };
    const s = index[sid];
    const msgs = await this.sessionMessages(sid);
    if (!s.title && prompt) s.title = titleFrom(prompt);
    if (!skipUserPush) msgs.push({ role: 'user', content: truncateBody(prompt) });
    try {
      // OpenCode-style agent loop: the model may call allowlisted tools; the
      // bot executes them (owner-gated, org-scoped) and feeds results back.
      let result = null;
      const ctxMsgs = contextOf({ messages: msgs });
      const loopStart = Date.now();
      console.log('agent start sid=' + sid + ' msgs=' + msgs.length + ' scope=' + scopeMode(c));
      for (let iter = 0; iter < AGENT_MAX_ITERATIONS; iter++) {
        if (Date.now() - loopStart > 150_000) { result = '(agent stopped: time budget reached)'; break; }
        let m;
        const withTools = modelTools(scopeMode(c), AGENT_TOOLS);
        try {
          m = await runModelRaw({
            modelUrl: c.modelUrl,
            apiKey: c.modelKey || this.env.MODEL_API_KEY,
            modelName: c.modelName || undefined,
            messages: ctxMsgs,
            // agent tools exist only inside org-mode; outside-org-mode is a plain chatbot
            tools: withTools,
            timeoutMs: 60_000,
          });
        } catch (e) {
          // endpoints that cannot speak the tool protocol get one plain-chat retry
          // instead of a silent death mid-loop
          if (withTools && /tool|function|role/i.test(String(e?.message || e))) {
            m = await runModelRaw({
              modelUrl: c.modelUrl,
              apiKey: c.modelKey || this.env.MODEL_API_KEY,
              modelName: c.modelName || undefined,
              messages: ctxMsgs,
              timeoutMs: 60_000,
            });
          } else {
            throw e;
          }
        }
        const calls = m.tool_calls || [];
        console.log('agent iter=' + iter + ' tools=' + calls.length + ' contentLen=' + (m.content ? m.content.length : 0));
        if (!calls.length) { result = m.content; break; }
        // Execute tools, then fold the results into the conversation as plain
        // messages: endpoints that mishandle the OpenAI tool protocol (or ignore
        // tools entirely) still continue, and tool-capable models can call tools
        // again on the next turn.
        const results = [];
        for (const tc of calls) {
          const name = tc.function?.name || '';
          let out;
          if (!isAllowedTool(name)) {
            out = 'tool not allowed';
          } else {
            try {
              out = await this.executeTool(name, tc.function.arguments || '{}');
            } catch (e) {
              out = `tool error: ${String(e?.message || e).slice(0, 300)}`;
            }
            await this.sendTemp(chatId, `🔧 ${name}…`, 45_000);
          }
          results.push(`${name}: ${truncateBody(out, 2000)}`);
        }
        if (m.content) ctxMsgs.push({ role: 'assistant', content: truncateBody(m.content, 2000) });
        ctxMsgs.push({ role: 'user', content: `[tool results — continue from these]\n${results.join('\n')}` });
      }
      if (result == null) result = '(reached the tool iteration cap without a final answer)';
      console.log('agent done resultLen=' + (result ? result.length : 0));
      msgs.push({ role: 'assistant', content: truncateBody(result) });
      // OpenCode-style compaction: summarise the older half instead of losing it
      if (shouldCompact(msgs)) {
        const keep = msgs.slice(-12);
        const older = msgs.slice(0, msgs.length - 12);
        let summary = null;
        try {
          summary = await runModel({
            modelUrl: c.modelUrl,
            apiKey: c.modelKey || this.env.MODEL_API_KEY,
            modelName: c.modelName || undefined,
            messages: [
              { role: 'system', content: 'Summarize this conversation excerpt in at most 8 lines, preserving decisions, facts and open questions.' },
              { role: 'user', content: older.map((m) => `${m.role}: ${m.content}`).join('\n') },
            ],
          });
        } catch { summary = null; }
        if (summary) {
          msgs.length = 0;
          msgs.push({ role: 'system', content: `[Compacted summary of earlier messages]\n${truncateBody(summary)}` });
          msgs.push(...keep);
        } else {
          const hard = capMessages(msgs, 40);
          msgs.length = 0;
          msgs.push(...hard);
        }
      } else {
        const hard = capMessages(msgs);
        msgs.length = 0;
        msgs.push(...hard);
      }
      await this.putSessionMessages(sid, msgs);
      index[sid] = { ...s, count: msgs.length, updatedAt: now };
      await this.storage.put('sessions', index);
      const ids = [];
      await sendChunked(this.env.TELEGRAM_BOT_TOKEN, chatId, result, 3800, ids);
      for (const id of ids) await this.trackMsg({ result: { message_id: id } });
      await this.publicLog('work', workLogMarkdown({ prompt, result, modelUrl: c.modelUrl, session: sid }));
    } catch (e) {
      const msgText = String(e?.message || e);
      console.log('agent error ' + msgText.slice(0, 160));
      const netFail = /fetch failed|ECONN|ENOTFOUND|aborted|timeout/i.test(msgText);

      // Endpoint dead because the Codespace is stopped? Start it and promise a retry of this message.
      if (netFail && this.env.CODESPACES_TOKEN) {
        try {
          const existing = await this.storage.get('csRetry');
          if (existing && existing.chatId === chatId && existing.prompt === prompt) return; // already waiting — stay silent
          const org = this.env.ORG_NAME || 'Sky-Rocket-Production';
          const name = await findCodespace(this.env.CODESPACES_TOKEN, `${org}/uplink`);
          const state = name ? await codespaceState(this.env.CODESPACES_TOKEN, name) : null;
          if (name && (state === 'Shutdown' || state === 'Stopping')) {
            await startCodespace(this.env.CODESPACES_TOKEN, name);
            await this.storage.put('csRetry', { prompt, chatId });
            await this.state.storage.setAlarm(Date.now() + 45_000);
            await this.send(chatId, '⏳ The Codespace was stopped — I started it. Your message will be answered automatically once the endpoint is ready (~1 min).');
            return;
          }
        } catch { /* fall through to plain error */ }
      }

      const hint = netFail
        ? '\n\nℹ️ The Codespace hosts the endpoint: if it is stopped the model is offline. Open /start → 🤖 Model → ☁️ Codespace → 🚀 Start.'
        : /not available|404/i.test(msgText)
          ? '\n\nℹ️ The endpoint does not know the model name "auto". Set the endpoint\'s own model name: /start → 🤖 Model → ✏️ Change URL + key, send <code>&lt;url&gt; &lt;api key&gt; &lt;model name&gt;</code>.'
          : '';
      await this.send(chatId, `❌ Model error: ${msgText.slice(0, 200)}${hint}`);
    }
  }

  // ── Tool execution for the agent loop: owner-gated, org-scoped, read-mostly ──
  async executeTool(name, argsJson) {
    let a = {};
    try { a = JSON.parse(argsJson || '{}'); } catch { return 'bad arguments json'; }
    const org = this.env.ORG_NAME || 'Sky-Rocket-Production';

    if (name === 'org_repo_list') {
      const t = await this.ghToken();
      if (!t) return 'No GitHub credential configured for org-scope.';
      const repos = await listRepos(t, org);
      return repos.map((r) => r.name).join(', ') || '(empty org)';
    }

    if (name === 'org_file_read' || name === 'org_file_write') {
      const repo = safeToolPath(a.repo);
      const path = safeToolPath(a.path, true);
      if (!repo || !path) return 'bad repo or path';
      const t = await this.ghToken();
      if (!t) return 'No GitHub credential configured for org-scope.';
      if (name === 'org_file_write') {
        await putFile(t, org, repo, path, String(a.content ?? ''), String(a.message || `agent: write ${path}`));
        return `wrote ${repo}/${path}`;
      }
      const r = await fetch(`https://api.github.com/repos/${org}/${repo}/contents/${path}`, {
        headers: { Authorization: `Bearer ${t}`, Accept: 'application/vnd.github.raw+json', 'User-Agent': 'skyengine-bot' },
      });
      if (!r.ok) return `read failed ${r.status}`;
      return (await r.text()).slice(0, 4000);
    }

    if (name === 'codespace_status' || name === 'codespace_start' || name === 'codespace_stop') {
      if (!this.env.CODESPACES_TOKEN) return 'CODESPACES_TOKEN missing';
      const t = this.env.CODESPACES_TOKEN;
      const nm = await findCodespace(t, `${org}/uplink`);
      if (!nm) return 'no codespace visible';
      if (name === 'codespace_status') return `state: ${await codespaceState(t, nm)}`;
      if (name === 'codespace_start') { await startCodespace(t, nm); return 'started'; }
      await stopCodespace(t, nm);
      return 'stopped';
    }

    if (name === 'wallet_balance') {
      const c = await this.getConfig();
      const out = [];
      for (const [chain, address] of Object.entries(c.watch || {})) {
        const adapter = getChain(chain);
        if (!adapter) continue;
        try {
          const b = await adapter.balance(address);
          out.push(`${chain}: ${formatUnits(b.units, b.decimals ?? adapter.decimals)} ${adapter.nativeSymbol}`);
        } catch { out.push(`${chain}: balance error`); }
      }
      return out.join('\n') || '(no wallets watched)';
    }

    return 'tool not implemented';
  }

  // ── Inline keyboard (menu) callback handling ──
  async handleCallback(cq) {
    const token = this.env.TELEGRAM_BOT_TOKEN;
    if (!token) return;
    const chatId = cq.message?.chat?.id ?? cq.from?.id;
    const admin = String(this.env.ADMIN_CHAT_ID || '');
    if (admin && String(chatId) !== admin) return;
    // Buttons from a pre-logout menu are dead once logged out — except the login button itself.
    const logged = !!(await this.storage.get('login'));
    if (!logged) {
      if (cq.data !== 'm:login') {
        await this.sendTemp(chatId, '🔒 Login required — open /start'); // never fail silently
        return;
      }
    } else if (!(await this.touchLogin(chatId))) {
      return;
    }
    await answerCallback(token, cq.id);

    const data = switchKey(cq.data);
    const msgId = cq.message?.message_id;
    const c = await this.getConfig();
    const edit = async (text, page, kb) => {
      // target the CURRENT menu message, not the clicked one: stale/duplicate
      // menu messages in the chat must not steal edits from the live menu
      const target = (await this.menuMsgId()) || msgId;
      try {
        await editMessage(token, chatId, target, text, kb || await this.pageKeyboard(page));
      } catch {
        // menu message gone (user deleted it) — send a fresh one instead
        const res = await sendMessage(token, chatId, text, { reply_markup: kb || await this.pageKeyboard(page) });
        await this.trackMsg(res);
        const id = res?.result?.message_id;
        if (id) await this.storage.put('menuMsg', id);
      }
    };

    switch (data) {
      case 'm:top':
        await this.storage.put('menuStack', []);
        await edit(await this.pageText('top'), 'top');
        return;

      case 'm:back': {
        const st = popPage(await this.menuStack()); // discard the page we are leaving
        await this.storage.put('menuStack', st);
        const prev = topPage(st);
        await edit(await this.pageText(prev), prev);
        return;
      }

      case 'm:model':
        await this.pushMenuPage('model');
        await edit(await this.pageText('model'), 'model');
        return;

      case 'm:wallets':
        await this.pushMenuPage('wallets');
        await edit(await this.pageText('wallets'), 'wallets');
        return;

      case 'm:model:set':
        await this.storage.put('pending', { action: 'model', chatId, ts: Date.now() });
        await edit('🤖 Send as: <code>&lt;url&gt; &lt;api key&gt; [model name]</code>\nModel name optional — FreeLLMAPI endpoints accept <code>auto</code>; other endpoints need their own name.\nExample: <code>https://api.example.com sk-abc... gpt-4o-mini</code>', 'cancel');
        return;

      case 'm:model:del':
        if (!c.modelUrl) {
          await edit('🗑 No model to delete.', 'model');
          return;
        }
        await edit('⚠️ Delete the model? The current URL will be dropped and chat replies stop until a new model is set.', 'modeldel');
        return;

      case 'm:model:yes': {
        const cc = await this.getConfig();
        cc.modelUrl = null;
        cc.modelKey = null;
        await this.setConfig(cc);
        await edit('🗑 Model deleted. Set a new one in the 🤖 Model menu.', 'top');
        return;
      }

      case 'm:watch:add':
        await this.storage.put('pending', { action: 'watch', chatId, ts: Date.now() });
        await edit('👛 Send as: <code>chain address</code>\nExample: <code>ethereum 0xabc...</code> or <code>tron Txyz...</code>', 'cancel');
        return;

      case 'm:watch:del':
        await this.storage.put('pending', { action: 'unwatch', chatId, ts: Date.now() });
        await edit('👛 Send the <b>chain name</b> to stop watching: <code>ethereum</code> | <code>bsc</code> | <code>polygon</code> | <code>tron</code> | <code>sol</code> | <code>btc</code>', 'cancel');
        return;

      case 'm:cost':
        await this.storage.put('pending', { action: 'cost', chatId, ts: Date.now() });
        await edit('🧾 Send the <b>cost</b> (USD), month optional:\nExample: <code>12.5</code> or <code>12.5 2026-11</code>', 'cancel');
        return;

      case 'm:bal':
        await this.cmdBalance(chatId);
        return;

      case 'm:chart':
        await this.cmdReport(chatId);
        return;

      case 'm:org':
        await this.cmdOrg(chatId);
        return;

      case 'm:status':
        await this.cmdStatus(chatId);
        return;

      case 'm:cs':
        await this.pushMenuPage('cs');
        await edit(await this.pageText('cs'), 'cs');
        return;

      case 'm:model:adv':
        await this.pushMenuPage('modeladv');
        await edit(await this.pageText('modeladv'), 'modeladv');
        return;

      case 'm:wallets:adv':
        await this.pushMenuPage('walletsadv');
        await edit(await this.pageText('walletsadv'), 'walletsadv');
        return;

      case 'm:cs:adv':
        await this.pushMenuPage('csadv');
        await edit(await this.pageText('csadv'), 'csadv');
        return;

      case 'm:finance':
        await this.pushMenuPage('finance');
        await edit(await this.pageText('finance'), 'finance');
        return;

      case 'm:scope': {
        const sc = await this.getConfig();
        await this.pushMenuPage('scope');
        await edit(await this.pageText('scope'), 'scope', scopeKeyboard(scopeMode(sc)));
        return;
      }

      case 'm:scope:outside': {
        await this.pushMenuPage('scopeconf');
        await edit(await this.pageText('scopeconf'), 'scopeconf', scopeConfirmKeyboard());
        return;
      }

      case 'm:scope:yes': {
        const sc = await this.getConfig();
        sc.scope = 'outside';
        await this.setConfig(sc);
        await edit('🔓 Scope mode is now <b>outside-org-mode</b> — the model chats freely without org agent tools.', 'scope', scopeKeyboard('outside'));
        return;
      }

      case 'm:scope:org': {
        const sc = await this.getConfig();
        sc.scope = 'org';
        await this.setConfig(sc);
        await edit('🔒 Scope mode is now <b>org-mode</b> — GitHub operations use only org credentials.', 'scope', scopeKeyboard('org'));
        return;
      }

      case 'm:login': {
        const base = this.env.PUBLIC_URL || 'https://skyengine.tpc-pascal.workers.dev';
        const n = Math.random().toString(36).slice(2, 10);
        const link = `${base}/oauth/start?chat=${chatId}&n=${n}`;
        // Link lives 5 minutes: auto-deleted if unused, and the nonce expires with it.
        const id = await this.sendTemp(chatId, `🔑 Open this link in a browser and approve with an allowed GitHub account:\n${link}`, 300_000);
        if (id) await this.storage.put('loginMsg', { chatId, id });
        await this.storage.put('loginNonce', { chatId: String(chatId), n, exp: Date.now() + 300_000 });
        return;
      }

      case 'm:logout':
        await this.pushMenuPage('logout');
        await edit(await this.pageText('logout'), 'logout');
        return;

      case 'm:logout:yes': {
        // 1) Save everything first: archive the active session (storage keeps all sessions anyway).
        const sid = await this.activeSessionId();
        const index = await this.sessions();
        const e = sid ? index[sid] : null;
        if (sid) {
          const msgs = await this.sessionMessages(sid);
          if (msgs.length) {
            const md = [
              `# Session archive`,
              ``,
              `- Session: ${sid}`,
              `- Title: ${e?.title || '-'}`,
              `- Messages: ${msgs.length}`,
              ``,
              ...msgs.map((m) => `## ${m.role}\n\n${m.content}\n`),
            ].join('\n');
            await this.publicLog('archive', md);
          }
        }
        // 2) Remove every tracked bot message from the chat.
        const ids = (await this.storage.get('msgIds')) || [];
        for (const id of ids) await this.deleteMsg(chatId, id);
        await this.storage.delete('msgIds');
        // 3) Clear the active pointer; the session itself stays in storage so
        //    re-login can resume it (the archive above is the durable copy).
        await this.storage.delete('activeSession');
        await this.storage.delete('menuMsg');
        await this.storage.put('menuStack', []);
        await this.storage.delete('pending');
        await this.storage.delete('login');
        await this.sendTemp(chatId, '🚪 Logged out — sessions saved in storage, archive logged; bot messages removed. Log in again with /start.');
        return;
      }

      case 'm:repo:new':
        await this.storage.put('pending', { action: 'newrepo', chatId, ts: Date.now() });
        await edit('➕ Send the repo name (and optional description):', 'cancel');
        return;

      case 'm:sessions':
        await this.pushMenuPage('sessions');
        await edit(await this.pageText('sessions'), 'sessions', await this.sessionsKeyboard());
        return;

      case 'm:s:prev':
      case 'm:s:next': {
        const ids = sortIndex(await this.sessions());
        const per = 4;
        const maxPage = Math.max(0, Math.ceil(ids.length / per) - 1);
        const cur = Number(await this.storage.get('sessionsPage')) || 0;
        const next = data === 'm:s:next' ? Math.min(cur + 1, maxPage) : Math.max(cur - 1, 0);
        await this.storage.put('sessionsPage', next);
        await edit(await this.pageText('sessions'), 'sessions', await this.sessionsKeyboard());
        return;
      }

      case 'm:s:new': {
        await this.storage.put('sessionsPage', 0);
        const index = await this.sessions();
        const now = Date.now();
        const id = `s${now.toString(36)}`;
        index[id] = { title: '', createdAt: now, updatedAt: now, count: 0 };
        const live = sortIndex(index);
        if (live.length > 20) {
          const victim = live[live.length - 1]; // least recently touched
          if (victim !== id) {
            delete index[victim];
            await this.storage.delete(`msgs:${victim}`);
          }
        }
        await this.storage.put('sessions', index);
        await this.storage.put('activeSession', id);
        await this.editResult(chatId, '🗂 New session started — send your first message.');
        return;
      }

      case 'm:s:end': {
        const id = await this.activeSessionId();
        const index = await this.sessions();
        if (id && index[id]) {
          // OpenCode-style: archive hides the session, it never destroys history
          index[id] = { ...index[id], archived: true, updatedAt: Date.now() };
          await this.storage.put('sessions', index);
        }
        await this.storage.delete('activeSession');
        await this.editResult(chatId, '🗂 Active session archived — start a new one from this page.');
        return;
      }

      case 'm:s:use': {
        const id = (cq.data || '').split(':').pop();
        const index = await this.sessions();
        if (!index[id]) {
          await this.send(chatId, '❌ Session not found.');
          return;
        }
        const prevActive = await this.activeSessionId();
        const prevTop = topPage(await this.menuStack());
        index[id] = { ...index[id], updatedAt: Date.now() };
        await this.storage.put('sessions', index);
        await this.storage.put('activeSession', id);
        await this.storage.put('sessionsPage', 0);
        // OpenCode-style: selecting a session loads its whole history into the
        // chat as chunked messages; re-selecting the session already on screen
        // only re-renders the view instead of flooding the chat again
        const reselect = prevActive === id && prevTop === 'sessionview';
        if (!reselect) {
          const msgs = await this.sessionMessages(id);
          const body = formatFullHistory(msgs);
          if (body) {
            const ids = [];
            await sendChunked(this.env.TELEGRAM_BOT_TOKEN, chatId, body, 3800, ids);
            for (const mid of ids) await this.trackMsg({ result: { message_id: mid } });
          }
        }
        await this.pushMenuPage('sessionview');
        await edit(await this.pageText('sessionview'), 'sessionview');
        return;
      }

      case 'm:cs:start': {
        if (!this.env.CODESPACES_TOKEN) {
          await this.send(chatId, '⚠️ CODESPACES_TOKEN secret missing — cannot control the Codespace.');
          return;
        }
        try {
          const org = this.env.ORG_NAME || 'Sky-Rocket-Production';
          const name = await findCodespace(this.env.CODESPACES_TOKEN, `${org}/uplink`);
          if (!name) {
            await this.editResult(chatId, '❌ No Codespace visible to CODESPACES_TOKEN. Check the token: fine-grained Resource owner must be your personal account with the Codespaces permission (or a classic token with the codespace scope).');
            return;
          }
          const state = await codespaceState(this.env.CODESPACES_TOKEN, name);
          if (state === 'Available') {
            await this.editResult(chatId, '✅ Codespace already running.');
            return;
          }
          if (state === 'Starting') {
            await this.editResult(chatId, '⏳ Codespace is starting already.');
            return;
          }
          await startCodespace(this.env.CODESPACES_TOKEN, name);
          await this.storage.put('csProbe', { attempts: 0 });
          await this.state.storage.setAlarm(Date.now() + 45_000);
          await this.editResult(chatId, '⏳ Starting Codespace (~30–60s). Once up, the endpoint reports its new URL automatically.');
        } catch (e) {
          await this.editResult(chatId, `❌ Codespace start error: ${String(e?.message || e).slice(0, 200)}`);
        }
        return;
      }

      case 'm:cs:stop': {
        if (!this.env.CODESPACES_TOKEN) {
          await this.send(chatId, '⚠️ CODESPACES_TOKEN secret missing — cannot control the Codespace.');
          return;
        }
        try {
          const org = this.env.ORG_NAME || 'Sky-Rocket-Production';
          const name = await findCodespace(this.env.CODESPACES_TOKEN, `${org}/uplink`);
          if (!name) {
            await this.editResult(chatId, '❌ No Codespace visible to CODESPACES_TOKEN. Check the token: fine-grained Resource owner must be your personal account with the Codespaces permission (or a classic token with the codespace scope).');
            return;
          }
          const state = await codespaceState(this.env.CODESPACES_TOKEN, name);
          if (state !== 'Available') {
            await this.editResult(chatId, 'ℹ️ Codespace is not running.');
            return;
          }
          await stopCodespace(this.env.CODESPACES_TOKEN, name);
          await this.editResult(chatId, '🛑 Codespace stopped. The endpoint is offline until it is started again.');
        } catch (e) {
          await this.editResult(chatId, `❌ Codespace stop error: ${String(e?.message || e).slice(0, 200)}`);
        }
        return;
      }

      case 'm:cs:test': {
        const cc = await this.getConfig();
        if (!cc.modelUrl) {
          await this.editResult(chatId, '⚠️ No model URL configured yet.');
          return;
        }
        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 10000);
          const res = await fetch(`${cc.modelUrl.replace(/\/$/, '')}/api/ping`, { signal: ctrl.signal });
          clearTimeout(timer);
          if (res.ok) await this.editResult(chatId, `✅ Endpoint up: <code>${cc.modelUrl}</code>`);
          else await this.editResult(chatId, `❌ Endpoint responded ${res.status} — <code>${cc.modelUrl}</code>`);
        } catch {
          await this.editResult(chatId, `❌ Endpoint unreachable: <code>${cc.modelUrl}</code> — try 🚀 Start.`);
        }
        return;
      }

      case 'm:cs:link': {
        const owner = this.env.CS_OWNER || 'tpc-pascal';
        await this.send(chatId, `🔗 <a href="https://github.com/codespaces/${owner}/uplink">Open the uplink Codespace</a>`);
        return;
      }

      case 'm:cs:diag': {
        if (!this.env.CODESPACES_TOKEN) {
          await this.editResult(chatId, '⚠️ CODESPACES_TOKEN secret missing.');
          return;
        }
        try {
          const list = await listCodespaces(this.env.CODESPACES_TOKEN);
          if (!list.length) {
            await this.editResult(chatId, '🩺 Token sees 0 codespaces — wrong owner/scope. Fix: classic PAT with only the "codespace" scope, OR fine-grained with Resource owner = your personal account AND repository access covering Sky-Rocket-Production/uplink.');
            return;
          }
          const lines = list.map((c) => `• ${c.name} [${c.state}] repo=${c.repository?.full_name || '?'}`);
          await this.editResult(chatId, `🩺 Token sees ${list.length} codespace(s):\n${lines.join('\n')}`);
        } catch (e) {
          await this.editResult(chatId, `🩺 Token request failed: ${String(e?.message || e).slice(0, 200)}`);
        }
        return;
      }

      case 'm:cancel':
        await this.storage.delete('pending');
        await this.storage.put('menuStack', ['top']);
        await edit(await this.pageText('top'), 'top');
        return;

      default:
        await this.send(chatId, '❓ Unknown button. Reopen <code>/start</code>');
    }
  }

  // ── After a successful pending input: remove the user's secret-bearing
  // message, confirm briefly and return the menu to the page we came from. ──
  async finishPendingInput(chatId, msgId, confirm, page) {
    if (msgId) {
      try { await deleteMessage(this.env.TELEGRAM_BOT_TOKEN, chatId, msgId); } catch { /* private chats may refuse */ }
    }
    await this.sendTemp(chatId, confirm, 10_000);
    const id = await this.menuMsgId();
    if (id) {
      try {
        await editMessage(this.env.TELEGRAM_BOT_TOKEN, chatId, id, await this.pageText(page), menuKeyboard(page));
      } catch { /* menu gone — next /start rebuilds it */ }
    }
  }

  // ── Run the action after the user sent the value from the menu ──
  async runPending(action, text, chatId, msgId) {
    if (action === 'newrepo') {
      const [name, ...rest] = text.trim().split(/\s+/);
      if (!validateRepoName(name)) {
        await this.sendTemp(chatId, '❌ Bad repo name — letters, digits, dot, dash, underscore only.');
        return;
      }
      const token = await this.ghToken();
      if (!token) {
        await this.sendTemp(chatId, '⚠️ No GitHub auth configured — cannot create repos.');
        return;
      }
      try {
        const org = this.env.ORG_NAME || 'Sky-Rocket-Production';
        const repo = await createRepo(token, org, name, rest.join(' '));
        await this.editResult(chatId, `✅ Created repo: ${repo.html_url} (private — make it public on GitHub if you want)`);
      } catch (e) {
        await this.sendTemp(chatId, `❌ Create repo error: ${String(e?.message || e).slice(0, 200)}`);
      }
      return;
    }

    if (action === 'model') {
      const parsed = parseModelInput(text);
      if (parsed.error === 'bad url') {
        await this.send(chatId, '❌ Invalid URL (must start with https://). Resend: <code>&lt;url&gt; &lt;api key&gt; [model name]</code>');
        return;
      }
      if (parsed.error === 'missing key') {
        await this.send(chatId, '❌ Missing API key. Send: <code>&lt;url&gt; &lt;api key&gt; [model name]</code>');
        return;
      }
      const c = await this.getConfig();
      c.modelUrl = parsed.url;
      c.modelKey = parsed.key;
      c.modelName = parsed.model;
      await this.setConfig(c);
      await this.finishPendingInput(chatId, msgId, `✅ Saved model: ${parsed.url} (+ api key${parsed.model ? `, model ${parsed.model}` : ''})`, 'model');
      return;
    }

    if (action === 'watch') {
      const parsed = parseWatch(text, (ch, address) => {
        const a = getChain(ch);
        return a && a.isValidAddress(address);
      });
      if (parsed.error) {
        await this.send(chatId, '❌ Bad format. Send: <code>chain address</code> e.g. <code>ethereum 0xabc...</code>');
        return;
      }
      const c = await this.getConfig();
      c.watch[parsed.chain] = parsed.address;
      await this.setConfig(c);
      await this.finishPendingInput(chatId, msgId, `✅ Watching wallet ${parsed.chain}: ${parsed.address}`, 'wallets');
      return;
    }

    if (action === 'unwatch') {
      const chain = text.trim().toLowerCase();
      const c = await this.getConfig();
      if (!c.watch[chain]) {
        await this.send(chatId, `❌ Not watching chain ${chain || '?'}`);
        return;
      }
      delete c.watch[chain];
      await this.setConfig(c);
      await this.finishPendingInput(chatId, msgId, `✅ Stopped watching ${chain}`, 'walletsadv');
      return;
    }

    if (action === 'cost') {
      const parsed = parseCost(text);
      if (parsed.error) {
        await this.send(chatId, '❌ Invalid amount. Example: <code>12.5</code> or <code>12.5 2026-11</code>');
        return;
      }
      const { usd, month } = parsed;
      const m = month || monthKey(Math.floor(Date.now() / 1000));
      const costs = (await this.storage.get('costs')) || {};
      costs[m] = usd;
      await this.storage.put('costs', costs);
      await this.finishPendingInput(chatId, msgId, `✅ Recorded cost ${m}: $${usd}`, 'finance');
      return;
    }
  }

  // ── Slash command router ──
  // ── Slash command router: /start is the only command; everything else is a button ──
  async dispatch(cmd, chatId, msgId) {
    const { cmd: name } = cmd;
    switch (name) {
      case 'start': {
        if (!(await this.storage.get('login'))) {
          // Pre-login: login menu with a direct URL button (no extra message).
          const old = await this.menuMsgId();
          if (old) {
            try { await deleteMessage(this.env.TELEGRAM_BOT_TOKEN, chatId, old); } catch { /* gone */ }
          }
          const base = this.env.PUBLIC_URL || 'https://skyengine.tpc-pascal.workers.dev';
          const n = Math.random().toString(36).slice(2, 10);
          const link = `${base}/oauth/start?chat=${chatId}&n=${n}`;
          await this.storage.put('loginNonce', { chatId: String(chatId), n, exp: Date.now() + 300_000 });
          const kb = { inline_keyboard: [[{ text: '🔑 Login', url: link }]] };
          const res = await sendMessage(this.env.TELEGRAM_BOT_TOKEN, chatId, await this.pageText('login'), { reply_markup: kb });
          await this.trackMsg(res);
          const id = res?.result?.message_id;
          if (id) await this.storage.put('menuMsg', id);
          return;
        }
        await this.sendMenu(chatId, msgId);
        return;
      }

      default:
        await this.sendTemp(chatId, '❓ Only <code>/start</code> exists — open it.');
    }
  }

  // ── /balance: native balance of every watched wallet + USD total ──
  async cmdBalance(chatId) {
    const c = await this.getConfig();
    const entries = Object.entries(c.watch || {});
    if (!entries.length) {
      await this.editResult(chatId, 'No wallets watched yet. Add via /start → 👛 Wallets → ➕ Add wallet.');
      return;
    }
    const lines = [];
    let totalUsd = 0;
    let unpriced = 0;
    for (const [chain, address] of entries) {
      const adapter = getChain(chain);
      if (!adapter) continue;
      try {
        const b = await adapter.balance(address);
        const sym = adapter.nativeSymbol;
        const shown = formatUnits(b.units, b.decimals ?? adapter.decimals);
        const usd = await usdOf(sym, b.units, b.decimals ?? adapter.decimals, this.env.COINGECKO_API_KEY);
        if (usd == null) unpriced++;
        else totalUsd += usd;
        lines.push(`• <b>${chain}</b> (${sym}): ${shown}${usd != null ? ` ≈ $${usd.toFixed(2)}` : ''}`);
        if (adapter.tokenBalances) {
          try {
            const toks = await adapter.tokenBalances(address, this.env.ETHERSCAN_API_KEY);
            for (const t of toks) {
              if (!t.units || t.units === '0') continue;
              const tShown = formatUnits(t.units, t.decimals);
              const tUsd = await usdOf(t.symbol, t.units, t.decimals, this.env.COINGECKO_API_KEY);
              if (tUsd == null) unpriced++;
              else totalUsd += tUsd;
              lines.push(`&nbsp;&nbsp;└ ${t.symbol}: ${tShown}${tUsd != null ? ` ≈ $${tUsd.toFixed(2)}` : ''}`);
            }
          } catch { /* token balances are optional detail */ }
        }
      } catch (e) {
        lines.push(`• <b>${chain}</b>: ❌ ${String(e?.message || e).slice(0, 80)}`);
      }
    }
    await this.editResult(
      chatId,
      [
        '💰 <b>Watched wallet balances</b>',
        ...lines,
        '',
        `<b>Total ≈ $${totalUsd.toFixed(2)}</b>${unpriced ? ` (skipped ${unpriced} unpriced tokens)` : ''}`,
      ].join('\n'),
    );
  }

  // ── /chart: revenue vs cost over 6 months via QuickChart ──
  async cmdReport(chatId) {
    const revenue = (await this.storage.get('revenue')) || [];
    const costs = (await this.storage.get('costs')) || {};
    const months = lastMonths(6);
    const byMonth = Object.fromEntries(months.map((m) => [m, { revenueUsd: 0, costUsd: 0 }]));
    let unpriced = 0;
    for (const ev of revenue) {
      const k = monthKey(ev.ts);
      if (!(k in byMonth)) continue;
      if (ev.usd == null) {
        unpriced++;
        continue;
      }
      byMonth[k].revenueUsd += ev.usd;
    }
    for (const m of months) byMonth[m].costUsd = costs[m] || 0;

    const url = buildChartUrl(months.map((m) => ({ key: m, ...byMonth[m] })));
    const thisMonth = months[months.length - 1];
    const cur = byMonth[thisMonth];
    const caption = [
      '📈 <b>Cost vs profit (6 months)</b>',
      `• This month: revenue $${cur.revenueUsd.toFixed(2)} / cost $${cur.costUsd.toFixed(2)} / net $${(cur.revenueUsd - cur.costUsd).toFixed(2)}`,
      unpriced ? `• ${unpriced} payment events unpriced (unknown token)` : '',
      '• Cost recorded via the 🧾 Cost button — revenue automatic from watched wallets.',
    ].filter(Boolean).join('\n');

    const phRes = await sendPhoto(this.env.TELEGRAM_BOT_TOKEN, chatId, url, caption);
    await this.trackMsg(phRes);
  }

  // ── Token for GitHub operations: org App bot when configured, else personal PAT ──
  async ghToken() {
    const c = await this.getConfig();
    const org = this.env.ORG_NAME || 'Sky-Rocket-Production';
    try {
      if (scopeMode(c) === 'org') {
        // org-scope: org App installation token or the dedicated org-scoped PAT only
        const src = orgTokenSource(this.env);
        if (src === 'app') return appInstallationToken(this.env, org);
        if (src === 'org-pat') return this.env.GITHUB_ORG_TOKEN;
        return null; // no org credential configured = no GitHub operations at all
      }
      return await githubToken(this.env);
    } catch {
      return null;
    }
  }

  // ── /org: list organisation repositories ──
  async cmdOrg(chatId) {
    const token = await this.ghToken();
    if (!token) {
      await this.editResult(chatId, '⚠️ No GitHub auth configured (App or GITHUB_TOKEN) — cannot manage the org.');
      return;
    }
    try {
      const org = this.env.ORG_NAME || 'Sky-Rocket-Production';
      const repos = await listRepos(token, org);
      const lines = repos.map((r) => `• ${r.name}${r.private ? ' 🔒' : ' 🔓'}`).join('\n');
      const kb = {
        inline_keyboard: [
          [{ text: '➕ New repo', callback_data: 'm:repo:new' }],
          [{ text: '« Back', callback_data: 'm:back' }],
        ],
      };
      await this.editResult(chatId, `📦 Org ${org} (${repos.length} repos):\n${lines}`, kb);
    } catch (e) {
      await this.editResult(chatId, `❌ GitHub error: ${String(e?.message || e).slice(0, 200)}`);
    }
  }

  // ── /status: one-message system summary ──
  async cmdStatus(chatId) {
    const c = await this.getConfig();
    const revenue = (await this.storage.get('revenue')) || [];
    const costs = (await this.storage.get('costs')) || {};
    const watched = Object.keys(c.watch || {}).length;
    await this.editResult(
      chatId,
      [
        '📊 <b>Status</b>',
        `• Model: ${c.modelUrl ? '✅ configured' : '⚠️ none'}`,
        `• Model API key: ${c.modelKey ? '✅ set via bot' : (this.env.MODEL_API_KEY ? '✅ secret' : '⚠️ missing')}`,
        `• Watched wallets: ${watched}`,
        `• Payment events: ${revenue.length}`,
        `• Months with cost: ${Object.keys(costs).length}`,
        `• Sessions: ${sortIndex(await this.sessions()).length} active (active: ${(await this.activeSessionId()) || 'none'})`,
        `• GitHub auth: ${(await this.ghToken()) ? (this.env.SKY_ROCKET_AUTOMATION_PRIVATE_KEY ? '✅ org App bot' : '✅ personal PAT') : '⚠️ missing'}`,
      ].join('\n'),
    );
  }

  // ── After a Codespace start: probe the endpoint until it answers (fallback if the
  // in-Codespace report never arrives), respecting that the VM only lives while started. ──
  async alarm() {
    await this.sweepTempMessages();
    const probe = await this.storage.get('csProbe');
    if (!probe) return;
    const c = await this.getConfig();
    if (!c.modelUrl) {
      await this.storage.delete('csProbe');
      return;
    }
    probe.attempts++;
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 10000);
      const res = await fetch(`${c.modelUrl.replace(/\/$/, '')}/api/ping`, { signal: ctrl.signal });
      clearTimeout(timer);
      if (res.ok) {
        await this.storage.delete('csProbe');
        await this.send(this.env.ADMIN_CHAT_ID, `✅ Endpoint ready after start: <code>${c.modelUrl}</code>`);
        // Retry the message that triggered the auto-start, if any.
        const retry = await this.storage.get('csRetry');
        if (retry) {
          await this.storage.delete('csRetry');
          await this.answerWithModel(retry.chatId, retry.prompt, undefined, true);
        }
        return;
      }
    } catch {
      // not up yet — keep probing
    }
    if (probe.attempts < 8) {
      await this.storage.put('csProbe', probe);
      await this.state.storage.setAlarm(Date.now() + 30_000);
    } else {
      await this.storage.delete('csProbe');
      await this.send(this.env.ADMIN_CHAT_ID, '⚠️ Endpoint still not responding after start attempts — open the Codespace (☁️ Codespace → 🔗) and check /tmp/uplink-start.log.');
    }
  }

  // Scan watched wallets and report + log never-seen incoming transfers.
  async scan() {
    const c = await this.getConfig();
    const entries = Object.entries(c.watch || {});
    if (!entries.length) return;

    const seen = (await this.storage.get('seen')) || {};
    const now = Math.floor(Date.now() / 1000);

    for (const [chain, address] of entries) {
      const adapter = getChain(chain);
      if (!adapter) continue;
      try {
        const last = (await this.storage.get(`pos:${chain}`)) || 0;
        const { transfers, lastBlock } = await adapter.scan(address, now - 3600, last);
        for (const t of transfers) {
          const key = `${chain}:${t.txid}`;
          if (seen[key]) continue;
          seen[key] = now;
          await this.send(this.env.ADMIN_CHAT_ID, `💰 Payment received! ${chain}: ${t.units} (${t.token})`);
          await this.publicLog(
            'payment',
            paymentLogMarkdown({ chain, token: t.token, units: t.units, address }),
          );
          await this.recordRevenue(chain, t, adapter, now);
        }
        const keys = Object.keys(seen);
        if (keys.length > 500) for (const k of keys.slice(0, keys.length - 500)) delete seen[k];
        await this.storage.put('seen', seen);
        if (lastBlock) await this.storage.put(`pos:${chain}`, lastBlock);
      } catch {
        // chain RPC error -> skip, retry on the next scan
      }
    }
  }

  // Store incoming-payment events so /chart can aggregate them per month.
  async recordRevenue(chain, t, adapter, now) {
    try {
      const sym = symbolForTransfer(chain, t.token);
      let decimals = null;
      if (!t.token || t.token === 'native') decimals = adapter.decimals ?? 18;
      else if (sym) decimals = decimalsOf(sym);
      const usd = sym && decimals != null ? await usdOf(sym, t.units, decimals, this.env.COINGECKO_API_KEY) : null;
      const events = (await this.storage.get('revenue')) || [];
      events.push({ ts: now, chain, token: t.token, symbol: sym, units: t.units, usd });
      if (events.length > REVENUE_CAP) events.splice(0, events.length - REVENUE_CAP);
      await this.storage.put('revenue', events);
    } catch {
      // revenue is secondary data — errors must not break scanning/alerting
    }
  }
}