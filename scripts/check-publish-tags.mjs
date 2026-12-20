import semver from 'semver';
import { pathToFileURL } from 'node:url';

// The pack job can finish after a newer release. Read the registry only after
// acquiring the npm publish lock, using the exact versions and tags packed.
export async function checkPublishTags(releases, request = fetch) {
  await Promise.all(releases.map(async ({ name, version, tag }) => {
    if (!semver.valid(version) || !tag || !name) throw Error('Invalid Changesets publish plan');
    const response = await request(`https://registry.npmjs.org/${encodeURIComponent(name)}`, {
      headers: { Accept: 'application/vnd.npm.install-v1+json' },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw Error(`${name}: registry returned HTTP ${response.status}`);
    const tags = (await response.json())['dist-tags'];
    if (!tags || typeof tags !== 'object' || Array.isArray(tags)) throw Error(`${name}: invalid npm dist-tags`);
    if (Object.hasOwn(tags, tag) && semver.gt(tags[tag], version)) {
      throw Error(`Stale plan: refusing to move ${name}'s ${tag} tag from ${tags[tag]} back to ${version}`);
    }
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await checkPublishTags(JSON.parse(process.env.PLANNED_RELEASES));
}
