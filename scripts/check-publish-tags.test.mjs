import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkPublishTags } from './check-publish-tags.mjs';

test('an older run cannot roll a dist-tag back after a newer publish', async () => {
  const plan = [{ name: '@lynxtron-examples/counter', version: '1.2.0', tag: 'latest' }];
  const registry = tags => async () => Response.json({ 'dist-tags': tags });
  await assert.rejects(checkPublishTags(plan, registry({ latest: '1.10.0' })), /Stale plan/);
  for (const tags of [{ latest: '1.1.0' }, { latest: '1.2.0' }, { 'oidc-bootstrap': '0.0.0-bootstrap.0' }]) {
    await checkPublishTags(plan, registry(tags));
  }
  await assert.rejects(checkPublishTags(plan, async () => new Response(null, { status: 503 })), /503/);
});
