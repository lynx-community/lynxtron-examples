const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { verifyNativeArch } = require('../../scripts/verify-native-arch.cjs');

const root = __dirname;
const desktopDir = path.join(root, 'dist', 'desktop');
const nativeAddon = path.join(root, 'build', 'native_hash.node');
const stagedAddon = path.join(desktopDir, 'build', 'native_hash.node');

test('assembled desktop showcase contains entry, bundle, manifest, and native addon', () => {
  for (const rel of ['main.js', 'main.lynx.bundle', 'package.json', 'build/native_hash.node']) {
    const abs = path.join(desktopDir, rel);
    assert.ok(fs.existsSync(abs), `missing assembled desktop file: ${rel}`);
  }
  const pkg = JSON.parse(fs.readFileSync(path.join(desktopDir, 'package.json'), 'utf8'));
  assert.equal(pkg.main, 'main.js');
});

test('staged desktop native addon matches host architecture', () => {
  const count = verifyNativeArch(desktopDir);
  assert.ok(count >= 1, 'expected at least one verified native binary in dist/desktop');
  assert.equal(
    fs.statSync(stagedAddon).size,
    fs.statSync(nativeAddon).size,
    'staged native_hash.node should match built native_hash.node',
  );
});

test('macOS addon exports Node-API module entry and binds Weak Node-API symbols', { skip: process.platform !== 'darwin' }, () => {
  const exported = execFileSync('nm', ['-gU', nativeAddon], { encoding: 'utf8' });
  assert.match(exported, /\b_napi_register_module_v1\b/);
  assert.match(exported, /\b_node_api_module_get_api_version_v1\b/);

  const imported = execFileSync('nm', ['-u', nativeAddon], { encoding: 'utf8' })
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  assert.ok(
    imported.includes('_lynx_env_register_native_module'),
    'addon must register its module with lynx_env_register_native_module',
  );
  for (const weakSym of [
    '_napi_create_function_weak',
    '_napi_set_named_property_weak',
    '_napi_create_object_weak',
    '_napi_get_cb_info_weak',
    '_napi_get_version_weak',
  ]) {
    assert.ok(imported.includes(weakSym), `expected Weak Node-API symbol ${weakSym}`);
  }

  const nonWeakNapi = imported.filter(
    (sym) => sym.startsWith('_napi_') && !sym.endsWith('_weak'),
  );
  assert.deepEqual(
    nonWeakNapi,
    [],
    `addon must not bind non-weak Node.js N-API symbols: ${nonWeakNapi.join(', ')}`,
  );
});
