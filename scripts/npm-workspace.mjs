import { execSync } from 'node:child_process';
import path from 'node:path';

// pnpm's workspace membership excludes nested native addons, unlike walking
// every package.json. The root orchestrates builds and is never a release.
export function publicPackages(cwd = process.cwd()) {
  // The command is constant; using the platform shell resolves pnpm.cmd too.
  const packages = JSON.parse(execSync('pnpm list -r --depth=-1 --json', {
    cwd, encoding: 'utf8',
  }));
  return packages.filter(pkg => !pkg.private && path.relative(cwd, pkg.path) !== '');
}
