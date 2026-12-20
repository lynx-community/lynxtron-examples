import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import spawn from 'cross-spawn';
import { publicPackages } from './npm-workspace.mjs';

// Release builds all public workspaces; Changesets packs its registry plan.
// PR builds only the public bumps and packs those exact workspaces for preview.
const [statusFile, outputDir] = process.argv.slice(2);
if (Boolean(statusFile) !== Boolean(outputDir)) throw Error('Expected both <changeset-status.json> and <preview-dir>');
const releases = statusFile && JSON.parse(readFileSync(statusFile)).releases;
const selected = publicPackages().filter(pkg => !statusFile ||
  releases.some(release => release.name === pkg.name && release.type !== 'none'));
if (!selected.length) {
  console.log('No public packages to build.');
  process.exit(0);
}
function run(args, cwd) {
  const result = spawn.sync('pnpm', args, { stdio: 'inherit', cwd });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(`pnpm ${args[0]} failed: ${result.signal ?? result.status}`);
}
run([...selected.flatMap(pkg => ['--filter', `${pkg.name}...`]), 'run', 'build']);
if (outputDir) mkdirSync(outputDir, { recursive: true });
for (const pkg of selected) {
  const manifest = JSON.parse(readFileSync(path.join(pkg.path, 'package.json')));
  if (manifest.scripts?.['build:web']) run(['run', 'build:web'], pkg.path);
  const required = manifest.showcase
    ? ['dist/desktop/package.json', 'dist/desktop/main.js', 'dist/desktop/main.lynx.bundle']
    : [manifest.main].filter(Boolean).map(file => path.posix.normalize(file));
  if (manifest.showcase?.targets?.includes('web')) required.push('dist/web/index.html');
  for (const file of required) {
    if (!existsSync(path.join(pkg.path, file))) throw Error(`${pkg.name}: build is missing ${file}`);
  }
  if (outputDir) {
    const tarball = path.resolve(outputDir, `${pkg.name.replace('@', '').replace('/', '-')}-${pkg.version}.tgz`);
    run(['pack', '--out', tarball], pkg.path);
    const entries = new Set(execFileSync('tar', ['-tzf', tarball], { encoding: 'utf8' }).trimEnd().split('\n'));
    for (const file of required) {
      if (!entries.has(`package/${file}`)) throw Error(`${tarball} is missing ${file}; check the npm files allowlist.`);
    }
  }
}
