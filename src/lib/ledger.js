// github.js — minimal GitHub organisation operations via the REST API.
// Used for: listing repos, creating repos, and writing the public work log
// to the `workspace` repository. All calls go through the owner's own token.

const API = 'https://api.github.com';

function headers(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'skyengine-bot',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

/** List the organisation's repositories: [{name, private, url}]. */
export async function listRepos(token, org) {
  const res = await fetch(`${API}/orgs/${org}/repos?per_page=100`, { headers: headers(token) });
  if (!res.ok) throw new Error(`github list ${res.status}`);
  const repos = await res.json();
  return repos.map((r) => ({ name: r.name, private: r.private, url: r.html_url }));
}

/** Create a repository in the organisation. Private by default (safer). */
export async function createRepo(token, org, name, description) {
  const res = await fetch(`${API}/orgs/${org}/repos`, {
    method: 'POST',
    headers: { ...headers(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, private: true, auto_init: true, description: description || '' }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(`github create ${res.status}: ${body.message || ''}`);
  }
  return res.json();
}

/**
 * Create (or overwrite) a file in a repository via the Contents API.
 * New paths only need message+content; overwriting needs the current sha.
 */
export async function putFile(token, owner, repo, path, content, message, sha = null) {
  const body = { message, content: Buffer.from(content, 'utf8').toString('base64') };
  if (sha) body.sha = sha;
  const res = await fetch(`${API}/repos/${owner}/${repo}/contents/${encodeURI(path)}`, {
    method: 'PUT',
    headers: { ...headers(token), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(`github put ${res.status}: ${data.message || ''}`);
  }
  return res.json();
}

/** Hide parts of a wallet address for public logs: keep chain + first/last 4 chars. */
export function maskAddress(address) {
  const s = String(address || '');
  if (s.length <= 12) return '•••';
  return `${s.slice(0, 6)}…${s.slice(-4)}`;
}

/** Filename for a public log entry: logs/<date>-<seq>-<kind>.md (never contains addresses). */
export function logFileName(date, seq, kind) {
  const d = new Date(date);
  const day = d.toISOString().slice(0, 10);
  const stamp = `${day}-${String(seq).padStart(4, '0')}`;
  return `logs/${stamp}-${kind}.md`;
}

/** Markdown for a model run: the work history entry. Prompts/results are the work itself. */
export function workLogMarkdown({ chatId, prompt, result, modelUrl, session }) {
  return [
    `# Work log`,
    ``,
    `- Time: ${new Date().toISOString()}`,
    `- Session: ${session || '-'}`,
    `- Model: ${modelUrl || '(unset)'}`,
    ``,
    `## Request`,
    ``,
    prompt,
    ``,
    `## Result`,
    ``,
    result,
    ``,
  ].join('\n');
}

/** Markdown for a payment event. Address is masked; only chain + amount are public. */
export function paymentLogMarkdown({ chain, token, units, address }) {
  return [
    `# Payment received`,
    ``,
    `- Time: ${new Date().toISOString()}`,
    `- Chain: ${chain}`,
    `- Token: ${token}`,
    `- Amount (smallest units): ${units}`,
    `- Wallet: ${maskAddress(address)}`,
    ``,
  ].join('\n');
}
