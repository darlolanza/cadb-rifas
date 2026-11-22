import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
const root=process.cwd();
const source=(p)=>fs.readFileSync(path.join(root,p),'utf8');
function files(rootDir){return fs.readdirSync(rootDir,{withFileTypes:true}).flatMap(d=>d.isDirectory()?files(path.join(rootDir,d.name)):d.name.endsWith('.ts')||d.name.endsWith('.tsx')?[path.join(rootDir,d.name)]:[])}
test('todos los archivos Typescript / TSX tienen sintaxis válida',async()=>{
  let ts;
  try { ts = await import('typescript'); }
  catch {
    // El CI instala dependencias locales. Como respaldo, aprovechar TypeScript global.
    const prefix = spawnSync('npm', ['root', '-g'], {encoding:'utf8'}).stdout?.trim();
    const require = createRequire(import.meta.url);
    assert.ok(prefix, 'No se pudo determinar dónde está TypeScript');
    ts = require(path.join(prefix, 'typescript'));
  }
  const problems=[];
  for(const file of files(path.join(root,'src'))){const result=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,reportDiagnostics:true,compilerOptions:{jsx:ts.JsxEmit.Preserve,module:ts.ModuleKind.ESNext}});
    for(const item of result.diagnostics||[]){if(item.category===ts.DiagnosticCategory.Error)problems.push(`${file}: ${ts.flattenDiagnosticMessageText(item.messageText,' ')}`);}}
  assert.deepEqual(problems,[]);
});
test('la reserva bloquea tickets bajo transacción y chequea disponibilidad',()=>{
  const sql=source('supabase/migrations/202611210001_initial.sql');
  assert.match(sql,/for update\s+loop/i);
  assert.match(sql,/v_ticket\.status <> 'available'/);
  assert.match(sql,/status = 'reserved'/);
  assert.doesNotMatch(sql,/interval '\d+ minutes'.*expire/i);
});
test('aprobar o rechazar es una decisión exclusiva del administrador',()=>{
  const sql=source('supabase/migrations/202611210001_initial.sql');
  assert.match(sql,/if not exists \(select 1 from public\.admin_users/i);
  assert.match(sql,/status = 'sold'/);
  assert.match(sql,/status='available', reservation_id=null/);
  assert.match(sql,/grant execute on function public\.review_reservation.* to service_role/);
  const route=source('src/app/api/admin/reservas/[id]/route.ts');
  assert.match(route,/!parsed\.data\.verified/);
});
test('comprobantes privados y nunca se exponen tokens de servidor al browser',()=>{
  const sql=source('supabase/migrations/202611210001_initial.sql');
  assert.match(sql,/\('comprobantes','comprobantes',false/);
  assert.match(source('src/app/api/admin/comprobantes/[id]/route.ts'),/createSignedUrl/);
  assert.match(source('src/lib/supabase.ts'),/SUPABASE_SERVICE_ROLE_KEY/);
  const gitignore=source('.gitignore');assert.match(gitignore,/\.env\.\*/);
});
test('existen todas las rutas públicas y privadas',()=>{
  for(const p of ['src/app/page.tsx','src/app/r/[slug]/page.tsx','src/app/reserva/[id]/page.tsx','src/app/admin/page.tsx','src/app/admin/ventas/page.tsx','src/app/admin/analiticas/page.tsx','src/app/admin/rifas/nueva/page.tsx','src/app/admin/ajustes/page.tsx'])assert.ok(fs.existsSync(p),p);
});

test('el CBU se congela al reservar y no cambia en la reserva pendiente',()=>{
  const sql=source('supabase/migrations/202611210001_initial.sql');
  assert.match(sql,/bank_snapshot jsonb not null/);
  assert.match(sql,/token_hash, bank_snapshot/);
  assert.match(sql,/p_token_hash, v_bank/);
  const route=source('src/app/api/reservas/estado/route.ts');
  assert.match(route,/const bank = data\.bank_snapshot/);
});

test('las rutas de subida validan los bytes y mantienen comprobantes privados',()=>{
  assert.match(source('src/app/api/reservas/[id]/comprobante/route.ts'),/matchesFileSignature\(bytes, file\.type\)/);
  assert.match(source('src/app/api/admin/portadas/route.ts'),/matchesFileSignature\(bytes, file\.type\)/);
  assert.match(source('supabase/migrations/202611210001_initial.sql'),/revoke all on function public\.create_raffle_tickets\(\)/);
});
