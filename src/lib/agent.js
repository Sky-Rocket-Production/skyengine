// agent.js — the OpenCode-style agent loop: tool surface, allowlist and guards.
// The bot executes the tools itself (owner-gated, org-scoped); the model only
// decides WHICH tool to call with WHICH arguments.

export const AGENT_MAX_ITERATIONS = 6;

export const AGENT_TOOLS = [
  { type: 'function', function: { name: 'org_repo_list', description: 'List repository names in the organisation.', parameters: { type: 'object', properties: {} } } },
  { type: 'function', function: { name: 'org_file_read', description: 'Read a file from a repository in the organisation.', parameters: { type: 'object', properties: { repo: { type: 'string' }, path: { type: 'string' } }, required: ['repo', 'path'] } } },
  { type: 'function', function: { name: 'org_file_write', description: 'Create or update a file in a repository in the organisation.', parameters: { type: 'object', properties: { repo: { type: 'string' }, path: { type: 'string' }, content: { type: 'string' }, message: { type: 'string' } }, required: ['repo', 'path', 'content'] } } },
  { type: 'function', function: { name: 'codespace_status', description: 'State of the hosting Codespace.', parameters: { type: 'object', properties: {} } } },
  { type: 'function', function: { name: 'codespace_start', description: 'Start the hosting Codespace.', parameters: { type: 'object', properties: {} } } },
  { type: 'function', function: { name: 'codespace_stop', description: 'Stop the hosting Codespace.', parameters: { type: 'object', properties: {} } } },
  { type: 'function', function: { name: 'wallet_balance', description: 'Native balances of the watched wallets.', parameters: { type: 'object', properties: {} } } },
];

/** Only these tool names may execute; anything the model invents is refused. */
export function isAllowedTool(name) {
  return AGENT_TOOLS.some((t) => t.function.name === name);
}

/** Repo names and file paths the model may pass: word chars plus separators,
 *  never traversal, never absolute, repo never nested. */
export function safeToolPath(value, allowSlash = false) {
  const s = String(value || '');
  const re = allowSlash ? /^[\w./-]+$/ : /^[\w.-]+$/;
  if (!re.test(s) || s.includes('..') || s.startsWith('/')) return '';
  return s;
}