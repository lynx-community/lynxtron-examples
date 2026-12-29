import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs, { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const cliRequire = createRequire(new URL('../packages/cli/package.json', import.meta.url));
const tar = cliRequire('tar');

const PUBLIC_SHOWCASES = [
  'benchmark',
  'browser',
  'cross-platform-notes',
  'file-explorer',
  'floating-clock',
  'native-texture-canvas',
  'node-api-module',
  'system-monitor',
  'todolist',
];

const BROWSER_RELEASE_FILES = [
  'dist/desktop/main.js',
  'dist/desktop/preload.js',
  'dist/desktop/package.json',
  'scripts/check-dist.mjs',
  'scripts/check-release.mjs',
  'lynx.config.ts',
  'rspack.config.ts',
  'tsconfig.base.json',
  'thumbnail.png',
  'thumbnail.svg',
  'LICENSE',
];

const BROWSER_EXCLUDED_NPM_FILES = [
  'dist/desktop/.lynxtron/manifest.json',
  'dist/desktop/.lynxtron/native/node_modules/@lynx-js/cef-webview/lynx.lib.json',
  'dist/desktop/.lynxtron/native/node_modules/@lynx-js/cef-webview/dist/darwin/arm64/cef_extension.node',
  'dist/desktop/.lynxtron/native/node_modules/@lynx-js/cef-webview/dist/darwin/arm64/frameworks/Chromium Embedded Framework.framework/Chromium Embedded Framework',
];

const NATIVE_TEXTURE_CANVAS_RELEASE_FILES = [
  'lynx.config.ts',
  'rspack.config.ts',
  'preview-image.webp',
  'thumbnail.png',
  'native-texture-extension/CMakeLists.txt',
  'native-texture-extension/bindings/bind_napi.cc',
  'native-texture-extension/module/native_texture_canvas_module.cc',
  'native-texture-extension/scripts/build.js',
  'native-texture-extension/index.cjs',
  'native-texture-extension/package.json',
  'native-texture-extension/lynx.lib.json',
  'dist/desktop/.lynxtron/native/node_modules/lynxtron-native-texture-canvas/index.cjs',
  'dist/desktop/.lynxtron/native/node_modules/lynxtron-native-texture-canvas/package.json',
  'dist/desktop/.lynxtron/native/node_modules/lynxtron-native-texture-canvas/lynx.lib.json',
  'dist/desktop/.lynxtron/native/node_modules/lynxtron-native-texture-canvas/build/Release/native_texture_canvas_module.node',
];

const NODE_API_MODULE_RELEASE_FILES = [
  'main.cjs',
  'assemble-desktop.cjs',
  'build-native.cjs',
  'native_hash.cc',
  'CMakeLists.txt',
  'lynx.config.ts',
  'preview-image.webp',
  'thumbnail.png',
  'thumbnail.svg',
  'dist/desktop/build/native_hash.node',
];

const PRIVATE_SHOWCASES = [
  'codex-demo',
  'counter',
  'electron-fiddles',
  'hello-lynxtron',
  'pc-mouse-cursor',
];

const REPOSITORY_URL = 'git+https://github.com/lynx-community/lynxtron-examples.git';

function readShowcasePackage(name) {
  return JSON.parse(fs.readFileSync(new URL(`../showcases/${name}/package.json`, import.meta.url)));
}

for (const name of PUBLIC_SHOWCASES) {
  test(`${name} participates in public npm publishing`, () => {
    const pkg = readShowcasePackage(name);
    assert.notEqual(pkg.private, true);
    assert.equal(pkg.publishConfig.access, 'public');
    assert.equal(pkg.name, `@lynxtron-examples/${name}`);
    assert.ok(pkg.showcase);
  });
}

test('all showcases use the canonical Git repository URL', () => {
  for (const name of [...PUBLIC_SHOWCASES, ...PRIVATE_SHOWCASES]) {
    assert.equal(readShowcasePackage(name).repository?.url, REPOSITORY_URL);
  }
});

test('public showcases define allowlists for their runnable distributions', () => {
  for (const name of PUBLIC_SHOWCASES) {
    const pkg = readShowcasePackage(name);
    assert.ok(Array.isArray(pkg.files), `${name} must define a files allowlist`);
    assert.ok(pkg.files.includes('dist/desktop') || pkg.files.some(file => file.startsWith('dist/desktop/')),
      `${name} must publish dist/desktop`);
    if (pkg.showcase.targets?.includes('web')) {
      assert.ok(pkg.files.includes('dist/web') || pkg.files.some(file => file.startsWith('dist/web/')),
        `${name} must publish dist/web`);
    }
    assert.ok(!pkg.files.some(file => /(^|\/)output(?:\/|$)/.test(file)),
      `${name} must not allowlist output`);
  }
});

test('npm packs retain release files and exclude intermediate output', () => {
  for (const name of PUBLIC_SHOWCASES) {
    const pkg = readShowcasePackage(name);
    const root = mkdtempSync(path.join(os.tmpdir(), `lynxtron-${name}-pack-`));
    try {
      writeFileSync(path.join(root, 'package.json'), JSON.stringify({
        name: pkg.name,
        version: '0.0.0',
        files: pkg.files,
      }));

      const fixtureFiles = [
        'src/app/App.tsx',
        'dist/desktop/main.lynx.bundle',
        'output/bundle/lynx/main.lynx.bundle',
        'README.md',
      ];
      if (pkg.showcase.targets?.includes('web')) {
        fixtureFiles.push('dist/web/index.html', 'src/main/web/web-host.ts');
      }
      if (name === 'browser') {
        fixtureFiles.push(...BROWSER_RELEASE_FILES, ...BROWSER_EXCLUDED_NPM_FILES);
      }
      if (name === 'native-texture-canvas') {
        fixtureFiles.push(...NATIVE_TEXTURE_CANVAS_RELEASE_FILES);
      }
      if (name === 'node-api-module') {
        fixtureFiles.push(...NODE_API_MODULE_RELEASE_FILES);
      }
      if (name === 'benchmark') {
        fixtureFiles.push('release-size.test.mjs');
      }
      for (const file of fixtureFiles) {
        const filePath = path.join(root, file);
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        writeFileSync(filePath, `${file}\n`);
      }

      const result = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm',
        ['pack', '--dry-run', '--json', '--ignore-scripts'], {
        cwd: root,
        encoding: 'utf8',
        shell: process.platform === 'win32',
      });
      assert.equal(result.status, 0, `${name}: ${result.stderr}`);
      const packedFiles = JSON.parse(result.stdout)[0].files.map(file => file.path);
      assert.ok(packedFiles.includes('dist/desktop/main.lynx.bundle'),
        `${name} must pack the desktop bundle`);
      assert.ok(packedFiles.includes('src/app/App.tsx'),
        `${name} must pack authored source`);
      assert.ok(!packedFiles.some(file => file.startsWith('output/')),
        `${name} must not pack intermediate output`);
      if (pkg.showcase.targets?.includes('web')) {
        assert.ok(packedFiles.includes('dist/web/index.html'),
          `${name} must pack the web host`);
      }
      if (name === 'browser') {
        for (const file of BROWSER_RELEASE_FILES) {
          assert.ok(packedFiles.includes(file), `${name} must pack ${file}`);
        }
        assert.ok(!packedFiles.some(file => file.startsWith('dist/desktop/.lynxtron/')),
          `${name} must not pack staged .lynxtron runtime assets to npm`);
      }
      if (name === 'native-texture-canvas') {
        for (const file of NATIVE_TEXTURE_CANVAS_RELEASE_FILES) {
          assert.ok(packedFiles.includes(file), `${name} must pack ${file}`);
        }
      }
      if (name === 'node-api-module') {
        for (const file of NODE_API_MODULE_RELEASE_FILES) {
          assert.ok(packedFiles.includes(file), `${name} must pack ${file}`);
        }
      }
      if (name === 'benchmark') {
        assert.ok(packedFiles.includes('release-size.test.mjs'),
          `${name} must pack its release test`);
      }
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
});

test('browser pnpm pack omits staged .lynxtron runtime assets while retaining docs files', () => {
  const pkg = readShowcasePackage('browser');
  const root = mkdtempSync(path.join(os.tmpdir(), 'lynxtron-browser-pnpm-pack-'));
  try {
    writeFileSync(path.join(root, 'package.json'), JSON.stringify({
      name: pkg.name,
      version: '0.0.0',
      files: pkg.files,
    }));

    const fixtureFiles = [
      'src/app/App.tsx',
      'dist/desktop/main.lynx.bundle',
      'output/bundle/lynx/main.lynx.bundle',
      'README.md',
      ...BROWSER_RELEASE_FILES,
      ...BROWSER_EXCLUDED_NPM_FILES,
    ];
    for (const file of fixtureFiles) {
      const filePath = path.join(root, file);
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      writeFileSync(filePath, `${file}\n`);
    }

    const result = spawnSync(process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm',
      ['pack', '--pack-destination', root], {
      cwd: root,
      encoding: 'utf8',
      shell: process.platform === 'win32',
    });
    assert.equal(result.status, 0, `browser pnpm pack failed: ${result.stderr}`);
    const tgzName = fs.readdirSync(root).find(file => file.endsWith('.tgz'));
    assert.ok(tgzName, 'pnpm pack must produce a .tgz archive');
    const packedEntries = [];
    tar.t({
      file: path.join(root, tgzName),
      sync: true,
      onReadEntry: entry => packedEntries.push(entry.path),
    });

    for (const file of [
      'package/dist/desktop/main.lynx.bundle',
      'package/dist/desktop/main.js',
      'package/dist/desktop/preload.js',
      'package/dist/desktop/package.json',
      'package/src/app/App.tsx',
      'package/thumbnail.png',
    ]) {
      assert.ok(packedEntries.includes(file), `browser pnpm pack must include ${file}`);
    }
    assert.ok(!packedEntries.some(file => file.startsWith('package/dist/desktop/.lynxtron/')),
      'browser pnpm pack must exclude dist/desktop/.lynxtron/**');
    assert.ok(!packedEntries.some(file => file.startsWith('package/output/')),
      'browser pnpm pack must exclude output/**');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('npm publication builds the Notes web host used by the documentation site', () => {
  const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url)));
  assert.match(pkg.scripts.release, /cross-platform-notes run build:web && changeset publish/);
});
