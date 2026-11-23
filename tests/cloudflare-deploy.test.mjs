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

test('Turnstile tiene Site Key pública consistente en build y Worker, sin exponer la secreta', () => {
  const build = data('.env.production');
  const worker = JSON.parse(data('wrangler.jsonc'));
  const config = data('.env.example');
  const match = build.match(/^NEXT_PUBLIC_TURNSTILE_SITE_KEY=(.+)$/m);
  assert.ok(match?.[1]?.startsWith('0x4'), 'Site Key de Turnstile no configurada');
  assert.equal(match[1], worker.vars.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
  assert.ok(config.includes('NEXT_PUBLIC_TURNSTILE_SITE_KEY=' + match[1]));
  assert.ok(!build.includes('TURNSTILE_SECRET_KEY='));
  assert.equal(worker.vars.NEXT_PUBLIC_SITE_URL, 'https://cadb-rifas.ushapps.workers.dev');
});
