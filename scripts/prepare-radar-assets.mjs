import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const distDir = dirname(fileURLToPath(import.meta.resolve('@cs2-toolkit/assets')));
const cliPath = join(distDir, '..', 'bin', 'cs2-assets.mjs');
const targetDir = fileURLToPath(new URL('../public/vendor/cs2-assets', import.meta.url));

execFileSync(
  process.execPath,
  [cliPath, 'sync', '--profile', 'radar', '--clean', '--target', targetDir],
  { stdio: 'inherit' },
);
