#!/usr/bin/env node
/**
 * Rebuilds plugins/devdigest-mcp/dist/server.mjs and its licence file from a DevDigest checkout.
 * Needs `npm ci` in its mcp/ folder first (esbuild comes with the dev dependencies).
 *
 * Usage: node scripts/build-mcp.mjs <path to dev-digest>
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const checkout = process.argv[2];
if (!checkout || !existsSync(join(checkout, 'mcp', 'src', 'main.ts'))) {
  console.error('usage: node scripts/build-mcp.mjs <path to dev-digest>');
  process.exit(1);
}
const mcp = resolve(checkout, 'mcp');
const plugin = resolve(import.meta.dirname, '..', 'plugins', 'devdigest-mcp');
const { buildSync } = createRequire(join(mcp, 'package.json'))('esbuild');

const { metafile } = buildSync({
  absWorkingDir: mcp,
  entryPoints: ['src/main.ts'],
  outfile: join(plugin, 'dist', 'server.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  charset: 'utf8',
  legalComments: 'eof',
  metafile: true,
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
});

const packages = new Set(
  Object.values(metafile.outputs)
    .flatMap((o) => Object.entries(o.inputs).filter(([, i]) => i.bytesInOutput > 0).map(([file]) => file))
    .map((file) => /.*node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(file)?.[1])
    .filter((name) => name !== undefined),
);
const licences = [...packages].sort().map((name) => {
  const dir = join(mcp, 'node_modules', name);
  const { version } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  const line = '='.repeat(64);
  return `${line}\n${name} ${version}\n${line}\n\n${readFileSync(join(dir, 'LICENSE'), 'utf8').replace(/\r\n/g, '\n').trim()}\n`;
});
writeFileSync(join(plugin, 'THIRD_PARTY_LICENSES.txt'), `dist/server.mjs bundles the packages below. Their licences follow.\n\n${licences.join('\n')}`);
console.log(`built dist/server.mjs with ${[...packages].sort().join(', ')}`);
console.log('Now update the commit in plugins/devdigest-mcp/README.md and raise the plugin version.');
