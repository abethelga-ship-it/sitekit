import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';

const require = createRequire(import.meta.url);

let tsc;
try {
  tsc = require.resolve('typescript/bin/tsc');
} catch {
  console.log('sitekit prepare: typescript is not installed; using the committed dist/.');
  process.exit(0);
}

const result = spawnSync(process.execPath, [tsc, '-p', 'tsconfig.json'], {
  stdio: 'inherit',
});
process.exit(result.status ?? 1);
