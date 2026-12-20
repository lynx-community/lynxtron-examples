import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkBootstrap, newNames } from './check-npm-bootstrap.mjs';

const name = '@lynxtron-examples/system-webview';
const registry = (...versions) => async () => Response.json({ versions: Object.fromEntries(versions.map(v => [v, {}])) });

test('only identities newly present in the public workspace need bootstrap', () => {
  assert.deepEqual(newNames([{ name: 'moved', path: 'old' }, { name: 'renamed' }],
    [{ name: 'moved', path: 'new' }, { name }]), [name]);
});

test('missing and stage-only packages fail until an approved bootstrap version exists', async () => {
  await assert.rejects(checkBootstrap(name, async () => new Response(null, { status: 404 })), /no approved/);
  await assert.rejects(checkBootstrap(name, registry('0.0.0-stage')), /no approved/);
  await checkBootstrap(name, registry('0.0.0-stage', '0.0.0-oidc-bootstrap.0'));
  await checkBootstrap(name, registry('0.0.1'));
});

test('invalid scope, bad metadata and registry failures do not pass as missing packages', async () => {
  await assert.rejects(checkBootstrap('wrong-scope', registry('1.0.0')), /scope/);
  await assert.rejects(checkBootstrap(name, async () => Response.json({})), /invalid npm versions/);
  for (const status of [403, 429, 503]) {
    await assert.rejects(checkBootstrap(name, async () => new Response(null, { status })), new RegExp(`HTTP ${status}`));
  }
});
