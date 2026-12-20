import { pathToFileURL } from 'node:url';
import { publicPackages } from './npm-workspace.mjs';

// Compare identities so a rename or private -> public transition needs
// bootstrap, but moving an existing public workspace does not.
export function newNames(base, current) {
  const known = new Set(base.map(pkg => pkg.name));
  return current.map(pkg => pkg.name).filter(name => !known.has(name));
}

export async function checkBootstrap(name, request = fetch) {
  if (!/^@lynxtron-examples\/[a-z0-9][a-z0-9._-]*$/.test(name)) {
    throw Error(`Unexpected new public package ${name}; check its scope or set private: true.`);
  }
  const response = await request(`https://registry.npmjs.org/${encodeURIComponent(name)}`, {
    signal: AbortSignal.timeout(15_000),
  });
  if (response.status !== 404) {
    if (!response.ok) throw Error(`Cannot verify ${name}: npm returned HTTP ${response.status}.`);
    const { versions } = await response.json();
    if (!versions || typeof versions !== 'object' || Array.isArray(versions)) {
      throw Error(`Cannot verify ${name}: invalid npm versions metadata.`);
    }
    if (Object.keys(versions).some(version => version !== '0.0.0-stage')) return;
  }
  throw Error(`${name} has no approved public version. Follow docs/showcase-development.md#bootstrap-a-new-npm-package and rerun CI.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const baseDir = process.argv[2];
  if (!baseDir) throw Error('Usage: check-npm-bootstrap.mjs <base checkout>');
  const names = newNames(publicPackages(baseDir), publicPackages());
  const results = await Promise.allSettled(names.map(name => checkBootstrap(name)));
  for (const [i, result] of results.entries()) {
    if (result.status === 'rejected') {
      console.error(`${names[i]}: ${result.reason.message}`);
      process.exitCode = 1;
    } else console.log(`${names[i]} has a public version; verify its trusted publisher separately.`);
  }
  if (!names.length) console.log('No newly public npm packages.');
}
