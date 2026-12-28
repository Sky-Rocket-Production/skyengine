import test from 'node:test';
import assert from 'node:assert';
import { listCodespaces, findCodespace, codespaceState, startCodespace } from '../src/lib/codespaces.js';

test('listCodespaces: returns the codespaces array', async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({ codespaces: [{ name: 'cs-1', state: 'Available', repository: { full_name: 'Sky-Rocket-Production/uplink' } }] }),
  });
  try {
    const list = await listCodespaces('tok');
    assert.equal(list.length, 1);
    assert.equal(list[0].name, 'cs-1');
  } finally {
    globalThis.fetch = real;
  }
});

test('findCodespace: matches by repository full name', async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({
      codespaces: [
        { name: 'other', state: 'Stopped', repository: { full_name: 'someone/else' } },
        { name: 'uplink-cs', state: 'Available', repository: { full_name: 'Sky-Rocket-Production/uplink' } },
      ],
    }),
  });
  try {
    assert.equal(await findCodespace('tok', 'Sky-Rocket-Production/uplink'), 'uplink-cs');
  } finally {
    globalThis.fetch = real;
  }
});

test('findCodespace: single-codespace fallback', async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({ codespaces: [{ name: 'only-one', state: 'Stopped' }] }),
  });
  try {
    assert.equal(await findCodespace('tok', 'any/repo'), 'only-one');
  } finally {
    globalThis.fetch = real;
  }
});

test('startCodespace: rejects non-2xx', async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false, status: 403 });
  try {
    await assert.rejects(() => startCodespace('tok', 'cs-1'));
  } finally {
    globalThis.fetch = real;
  }
});