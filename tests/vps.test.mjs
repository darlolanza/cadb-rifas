import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync,existsSync } from 'node:fs';
const read=(path)=>readFileSync(new URL(`../${path}`,import.meta.url),'utf8');
test('PostgreSQL local, sin dependencias Neon o Supabase',()=>{
 const pkg=JSON.parse(read('package.json'));
 assert.ok(pkg.dependencies.pg);
 assert.ok(!pkg.dependencies['@neondatabase/auth']);
 assert.ok(!pkg.dependencies['@neondatabase/serverless']);
 assert.ok(!pkg.dependencies['@supabase/supabase-js']);
 assert.ok(!pkg.dependencies['@aws-sdk/client-s3']);
 assert.match(read('src/lib/db.ts'),/new Pool/);
 assert.match(read('src/lib/db.ts'),/reserve_tickets/);
});
test('Sesiones locales, autenticación en el VPS y archivos privados',()=>{
 assert.match(read('src/lib/auth.ts'),/admin_sessions/);
 assert.match(read('src/app/api/auth/login/route.ts'),/auth_login_attempts/);
 assert.match(read('src/app/api/admin/comprobantes/[id]/archivo/route.ts'),/guard\(\)/);
 assert.match(read('src/lib/db.ts'),/DATA_DIR/);
 assert.match(read('src/app/api/admin/portadas/route.ts'),/matchesFileSignature/);
});
test('Base aislada, funciones de reserva, sin acceso público a DB',()=>{
 const schema=read('db/migrations/001_initial.sql');
 assert.match(schema,/create function public.reserve_tickets/);
 assert.match(schema,/create function public.review_reservation/);
 assert.match(schema,/for update/);
 assert.match(schema,/admin_accounts/);
 assert.match(schema,/admin_sessions/);
 assert.ok(!schema.includes('references auth.users'));
});
test('Cloudflare funciona como túnel, sin Workers',()=>{
 assert.ok(existsSync(new URL('../docs/vps.md',import.meta.url)));
 assert.match(read('deploy/cadb-rifas.service'),/HOSTNAME=127.0.0.1/);
 assert.match(read('docs/vps.md'),/127\.0\.0\.1:3000/);
 assert.ok(!existsSync(new URL('../wrangler.jsonc',import.meta.url)));
});
