// index.js — Worker entry: Telegram webhook -> Monitor DO; cron -> wallet scan.
import { Monitor } from './do/Monitor.js';

export { Monitor };

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === '/' || url.pathname === '/health') {
      return Response.json({ ok: true, service: 'skyengine' });
    }

    // ── GitHub OAuth login flow (browser-based identity check) ──
    if (url.pathname === '/oauth/start') {
      const chat = url.searchParams.get('chat') || '';
      const n = url.searchParams.get('n') || '';
      if (!chat || !n || !env.GITHUB_OAUTH_CLIENT_ID) return new Response('oauth not configured', { status: 500 });
      const stub = env.MONITOR.get(env.MONITOR.idFromName('main'));
      const chk = await (await stub.fetch(new Request('http://do/oauth-state', { method: 'POST', body: JSON.stringify({ chat, n }) }))).json();
      if (!chk.ok) return new Response('bad state', { status: 400 });
      const u = new URL('https://github.com/login/oauth/authorize');
      u.searchParams.set('client_id', env.GITHUB_OAUTH_CLIENT_ID);
      u.searchParams.set('redirect_uri', new URL('/oauth/callback', request.url).toString());
      u.searchParams.set('scope', 'read:user');
      u.searchParams.set('state', `${chat}:${n}`);
      return Response.redirect(u.toString(), 302);
    }

    if (url.pathname === '/oauth/callback') {
      const code = url.searchParams.get('code') || '';
      const [chat, n] = (url.searchParams.get('state') || '').split(':');
      if (!code || !chat || !n) return new Response('bad request', { status: 400 });
      const stub = env.MONITOR.get(env.MONITOR.idFromName('main'));
      const chk = await (await stub.fetch(new Request('http://do/oauth-check', { method: 'POST', body: JSON.stringify({ chat, n }) }))).json();
      if (!chk.ok) return new Response('expired', { status: 400 });

      const tokRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          client_id: env.GITHUB_OAUTH_CLIENT_ID,
          client_secret: env.GITHUB_OAUTH_CLIENT_SECRET,
          code,
          redirect_uri: new URL('/oauth/callback', request.url).toString(),
        }),
      });
      const tj = await tokRes.json();
      if (!tj.access_token) return new Response('oauth failed', { status: 400 });

      const meRes = await fetch('https://api.github.com/user', {
        headers: { Authorization: `Bearer ${tj.access_token}`, 'User-Agent': 'skyengine-bot' },
      });
      const mj = await meRes.json();
      const loginName = mj.login || '';
      const allowed = (env.ALLOWED_GITHUB_USERS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
      const notify = (text, temp = false) => stub.fetch(new Request('http://do/notify', { method: 'POST', body: JSON.stringify({ chat, text, temp }) }));

      if (!loginName || !allowed.includes(loginName.toLowerCase())) {
        await notify(`❌ GitHub account ${loginName || '?'} is not in the allowlist.`);
        return new Response('not authorized', { status: 403 });
      }
      await stub.fetch(new Request('http://do/login', { method: 'POST', body: JSON.stringify({ chat, github: loginName, n }) }));
      await notify(`✅ Logged in via GitHub as ${loginName}. Return to Telegram and send /start.`, true);
      return new Response('<h1>✅ Logged in</h1><p>Return to Telegram and send /start.</p><p id="autoclose">This tab closes automatically…</p><script>setTimeout(function(){window.close();setTimeout(function(){var t=document.getElementById("autoclose");if(t)t.textContent="You can close this tab now.";},1200);},1500);</script>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }

    // The uplink Codespace reports its fresh tunnel URL here after every (re)start.
    // Fail closed: without the secret configured, no report is accepted.
    if (url.pathname === '/cs-report' && request.method === 'POST') {
      const secret = request.headers.get('x-cs-secret');
      if (!env.CS_REPORT_SECRET || secret !== env.CS_REPORT_SECRET) {
        return new Response('unauthorized', { status: 403 });
      }
      const body = await request.json().catch(() => ({}));
      const stub = env.MONITOR.get(env.MONITOR.idFromName('main'));
      await stub.fetch(new Request('http://do/cs-report', { method: 'POST', body: JSON.stringify(body) }));
      return new Response('ok');
    }

    if (url.pathname === '/webhook' && request.method === 'POST') {
      const secret = request.headers.get('X-Telegram-Bot-Api-Secret-Token');
      if (env.TELEGRAM_WEBHOOK_SECRET && secret !== env.TELEGRAM_WEBHOOK_SECRET) {
        return new Response('unauthorized', { status: 403 });
      }
      const update = await request.json();
      const stub = env.MONITOR.get(env.MONITOR.idFromName('main'));
      // Reply immediately; heavy work (model call / config save) runs in background via waitUntil.
      ctx.waitUntil(
        stub.fetch(new Request('http://do/handle', { method: 'POST', body: JSON.stringify(update) })),
      );
      return new Response('ok');
    }

    return new Response('not found', { status: 404 });
  },

  // Cron: scan watched wallets for incoming payments.
  async scheduled(controller, env, ctx) {
    const stub = env.MONITOR.get(env.MONITOR.idFromName('main'));
    await stub.fetch(new Request('http://do/scan', { method: 'POST' }));
  },
};