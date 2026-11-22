import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const data = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');

test('la versión de Zod no es la 3.25.0 y se instala como dependencia de producción', () => {
  const pkg = JSON.parse(data('package.json'));
  assert.ok(pkg.dependencies.zod);
  assert.notEqual(pkg.dependencies.zod, '3.25.0');
});

test('OpenNext compila para Workers y Wrangler usa su archivo de salida', () => {
  const pkg = JSON.parse(data('package.json'));
  const wrangler = JSON.parse(data('wrangler.jsonc'));
  assert.equal(pkg.scripts['build:cloudflare'], 'opennextjs-cloudflare build');
  assert.equal(wrangler.main, '.open-next/worker.js');
  assert.ok(wrangler.compatibility_flags.includes('nodejs_compat'));
  assert.ok(pkg.devDependencies['@opennextjs/cloudflare']);
  assert.match(data('open-next.config.ts'), /defineCloudflareConfig/);
});
