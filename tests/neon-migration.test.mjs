import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root=process.cwd();
const source=(p)=>fs.readFileSync(path.join(root,p),'utf8');
function recursive(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(d=>d.isDirectory()?recursive(path.join(dir,d.name)):[path.join(dir,d.name)]);}
test('no queda Supabase en la aplicación de producción',()=>{
  const code=recursive(path.join(root,'src')).filter(x=>/\.[jt]sx?$/.test(x)).map(x=>fs.readFileSync(x,'utf8')).join('\n');
  assert.doesNotMatch(code,/@supabase\//);
  assert.doesNotMatch(code,/SUPABASE_SERVICE_ROLE_KEY/);
});
test('la conexión a Neon es exclusiva del servidor, sin exponer credenciales',()=>{
 const pkg=JSON.parse(source('package.json'));
 assert.ok(pkg.dependencies['@neondatabase/serverless']);
 assert.ok(pkg.dependencies['@neondatabase/auth']);
 assert.ok(pkg.dependencies['@aws-sdk/client-s3']);
 const db=source('src/lib/neon-db.ts');
 assert.match(db,/server-only/);
 assert.match(db,/DATABASE_URL/);
 assert.match(db,/NEON_STORAGE_SECRET_ACCESS_KEY/);
 assert.doesNotMatch(db,/NEXT_PUBLIC_DATABASE_URL/);
});
test('la autorización del panel se verifica contra admin_users',()=>{
 const a=source('src/lib/auth.ts');
 assert.match(a,/getSession\(\)/);
 assert.match(a,/from\('admin_users'\)/);
 const sql=source('neon/migrations/20261122_initial.sql');
 assert.match(sql,/review_reservation/);
 assert.match(sql,/FOR UPDATE|for update/i);
});
