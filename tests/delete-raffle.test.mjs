import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read = path => readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("El editor muestra una accion de borrado con confirmacion por nombre",()=>{
 const edit=read("src/app/admin/rifas/[id]/page.tsx");
 const ui=read("src/components/delete-raffle.tsx");
 assert.match(edit,/DeleteRaffle/);
 assert.match(ui,/confirmation!==raffleTitle/);
 assert.match(ui,/Eliminar definitivamente/);
 assert.match(ui,/method:"DELETE"/);
});

test("La API requiere administrador y hace el borrado transaccional",()=>{
 const route=read("src/app/api/admin/rifas/[id]/route.ts");
 assert.match(route,/export async function DELETE/);
 assert.match(route,/currentAdmin\(\)/);
 assert.match(route,/delete_cadb_raffle/);
 assert.match(route,/confirmation!==raffle.title/);
});

test("La migracion protege sorteos iniciados y borra registros relacionados",()=>{
 const sql=read("neon/migrations/20261124_delete_raffle.sql");
 assert.match(sql,/raffle_live_draws WHERE raffle_id/);
 assert.match(sql,/raffle_draws WHERE raffle_id/);
 for(const table of ["raffle_draws","raffle_prizes","tickets","reservations","audit_log","raffles"]){
   assert.match(sql,new RegExp("DELETE FROM public\\."+table+"\\b"));
 }
 assert.match(sql,/REVOKE ALL ON FUNCTION/);
});
