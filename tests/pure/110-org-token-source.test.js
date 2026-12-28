import { test } from 'node:test';
import assert from 'node:assert';
import { orgTokenSource } from '../../src/lib/pure.js';

test('org token source: App keys win, then the dedicated org PAT, else nothing — never the personal token', () => {
  assert.equal(orgTokenSource({ SKY_ROCKET_AUTOMATION_PRIVATE_KEY: 'k', SKY_ROCKET_AUTOMATION_APP_ID: '1' }), 'app');
  assert.equal(orgTokenSource({ SKY_ROCKET_AUTOMATION_APP_ID: '1' }), 'none'); // app id alone is not a credential
  assert.equal(orgTokenSource({ GITHUB_ORG_TOKEN: 't' }), 'org-pat');
  assert.equal(orgTokenSource({ GITHUB_TOKEN: 'personal', SKY_ROCKET_AUTOMATION_PRIVATE_KEY: 'k' }), 'none'); // key without app id
  assert.equal(orgTokenSource({}), 'none');
  assert.equal(orgTokenSource({ GITHUB_TOKEN: 'personal' }), 'none'); // personal token is never an org credential
});