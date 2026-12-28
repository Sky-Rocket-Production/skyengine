// codespaces.js — manage the uplink Codespace via the GitHub Codespaces API.
// Needs a classic PAT with the `codespace` scope (CODESPACES_TOKEN secret): that scope
// grants Codespaces API access only — no repo, secret, or account read.

const API = 'https://api.github.com';

function headers(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'skyengine-bot',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

/** All codespaces of the authenticated user: [{name, state, repository}]. */
export async function listCodespaces(token) {
  const res = await fetch(`${API}/user/codespaces`, { headers: headers(token) });
  if (!res.ok) throw new Error(`codespaces list ${res.status}`);
  const json = await res.json();
  return json.codespaces || [];
}

/**
 * Find the codespace hosting `repoFullName` (e.g. "Sky-Rocket-Production/uplink").
 * Falls back to the only codespace when the repository field is missing.
 * @returns {Promise<string|null>} codespace name
 */
export async function findCodespace(token, repoFullName) {
  const list = await listCodespaces(token);
  const match = list.find((c) => c.repository?.full_name === repoFullName);
  if (match) return match.name;
  if (list.length === 1) return list[0].name;
  return null;
}

/** State of one codespace: 'Available' | 'Starting' | 'Stopped' | ... or null if not found. */
export async function codespaceState(token, name) {
  const res = await fetch(`${API}/user/codespaces/${name}`, { headers: headers(token) });
  if (!res.ok) return null;
  const json = await res.json();
  return json.state || null;
}

export async function startCodespace(token, name) {
  const res = await fetch(`${API}/user/codespaces/${name}/start`, { method: 'POST', headers: headers(token) });
  if (!res.ok && res.status !== 202 && res.status !== 204) throw new Error(`codespaces start ${res.status}`);
  return true;
}

export async function stopCodespace(token, name) {
  const res = await fetch(`${API}/user/codespaces/${name}/stop`, { method: 'POST', headers: headers(token) });
  if (!res.ok && res.status !== 202 && res.status !== 204) throw new Error(`codespaces stop ${res.status}`);
  return true;
}