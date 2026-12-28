import test from 'node:test';
import assert from 'node:assert';
import crypto from 'node:crypto';
import { appJwt, githubToken, resetAppTokenCache } from '../src/lib/ghapp.js';

test('appJwt: produces a verifiable RS256 JWT with iss = App ID', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
  const jwt = appJwt('123456', pem);
  const [h, p, s] = jwt.split('.');
  const payload = JSON.parse(Buffer.from(p, 'base64url').toString());
  assert.equal(payload.iss, '123456');
  assert.ok(payload.exp > payload.iat);
  const ok = crypto.verify('RSA-SHA256', Buffer.from(`${h}.${p}`), publicKey, Buffer.from(s, 'base64url'));
  assert.ok(ok);
});

test('githubToken: falls back to GITHUB_TOKEN when no App key', async () => {
  resetAppTokenCache();
  const tok = await githubToken({ GITHUB_TOKEN: 'pat-123' });
  assert.equal(tok, 'pat-123');
});

test('githubToken: null when nothing configured', async () => {
  resetAppTokenCache();
  const tok = await githubToken({});
  assert.equal(tok, null);
});