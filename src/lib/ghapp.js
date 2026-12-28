// ghapp.js — GitHub App authentication: JWT from the App private key -> short-lived
// installation token. When configured, all GitHub operations run as the org's App bot
// instead of a personal PAT. Falls back to the GITHUB_TOKEN secret when no App key set.
import crypto from 'node:crypto';

const API = 'https://api.github.com';
const JWT_TTL_S = 500; // GitHub allows max 10 minutes
const TOKEN_TTL_MS = 50 * 60 * 1000; // refresh well before the 1h expiry

let tokenCache = { at: 0, token: null };

/** Test-only: drop the cached installation token. */
export function resetAppTokenCache() {
  tokenCache = { at: 0, token: null };
}

/** RS256 JWT for the App (iss = App ID). */
export function appJwt(appId, privateKey) {
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const data = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iat: now - 60, exp: now + JWT_TTL_S, iss: String(appId) })}`;
  const sig = crypto.sign('RSA-SHA256', Buffer.from(data), privateKey);
  return `${data}.${sig.toString('base64url')}`;
}

function appHeaders(jwt) {
  return {
    Authorization: `Bearer ${jwt}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'skyengine-bot',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

/**
 * Installation access token for the App's installation on `org`, cached until near expiry.
 * @returns {Promise<string>} installation token
 */
export async function appInstallationToken(env, org) {
  const now = Date.now();
  if (tokenCache.token && now - tokenCache.at < TOKEN_TTL_MS) return tokenCache.token;

  const jwt = appJwt(env.SKY_ROCKET_AUTOMATION_APP_ID, env.SKY_ROCKET_AUTOMATION_PRIVATE_KEY);
  const list = await fetch(`${API}/app/installations`, { headers: appHeaders(jwt) });
  if (!list.ok) throw new Error(`app installations ${list.status}`);
  const installs = await list.json();
  const mine = installs.find((i) => i.account?.slug === org || i.account?.login === org);
  if (!mine) throw new Error(`app not installed on org ${org}`);

  const res = await fetch(`${API}/app/installations/${mine.id}/access_tokens`, {
    method: 'POST',
    headers: appHeaders(jwt),
  });
  if (!res.ok) throw new Error(`app access_tokens ${res.status}`);
  const j = await res.json();
  tokenCache = { at: now, token: j.token };
  return j.token;
}

/**
 * The token GitHub operations should use: the App installation token when the App
 * private key is configured, otherwise the personal GITHUB_TOKEN secret.
 */
export async function githubToken(env) {
  const org = env.ORG_NAME || 'Sky-Rocket-Production';
  if (env.SKY_ROCKET_AUTOMATION_PRIVATE_KEY && env.SKY_ROCKET_AUTOMATION_APP_ID) {
    return appInstallationToken(env, org);
  }
  return env.GITHUB_TOKEN || null;
}