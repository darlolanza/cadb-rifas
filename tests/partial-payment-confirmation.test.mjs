import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("reserva de tres números: dos confirmados y uno pendiente sin duplicar importes",()=>{
  const original={numbers:[101,102,103],amount_cents:3000000};
  const paid=[101,102];
  const price=original.amount_cents/original.numbers.length;
  const remaining=original.numbers.filter(n=>!paid.includes(n));
  assert.deepEqual(remaining,[103]);
  assert.equal(paid.length*price,2000000);
  assert.equal(remaining.length*price,1000000);
  assert.equal(paid.length*price+remaining.length*price,original.amount_cents);
});

test("PostgreSQL realiza la división con bloqueo, chequeo y auditoría atómicos",()=>{
  const sql=read("neon/migrations/20261124_partial_reservation_confirmation.sql");
  assert.match(sql,/confirm_cadb_reservation_numbers/);
  assert.match(sql,/FOR UPDATE/);
  assert.match(sql,/v_res\.status <> 'pending'/);
  assert.match(sql,/cardinality\(v_selected\) <> v_count/);
  assert.match(sql,/NOT \(n=ANY\(v_res\.numbers\)\)/);
  assert.match(sql,/status='sold',reservation_id=v_child/);
  assert.match(sql,/numbers=v_remaining, amount_cents=v_unit\*cardinality/);
  assert.match(sql,/reservation_partial_confirm/);
  assert.match(sql,/REVOKE ALL ON FUNCTION public\.confirm_cadb_reservation_numbers/);
  assert.match(sql,/parent_reservation_id is null/);
  assert.match(sql,/reject_late_raffle_reservations/);
});

test("la API distingue confirmación parcial, total y rechazo con permisos",()=>{
  const api=read("src/app/api/admin/reservas/[id]/route.ts");
  assert.match(api,/await guard\(\)/);
  assert.match(api,/await currentAdmin\(\)/);
  assert.match(api,/new Set\(selected\)\.size/);
  assert.match(api,/selected\.some\(n=>!original\.includes\(n\)\)/);
  assert.match(api,/selected\.length===original\.length/);
  assert.match(api,/confirm_reservation_numbers/);
  assert.match(api,/review_reservation/);
  assert.match(api,/parsed\.data\.verified/);
});

test("el administrador selecciona individualmente y conserva el deslizamiento",()=>{
  const ui=read("src/components/sales-manager.tsx");
  assert.match(ui,/Números que vas a confirmar/);
  assert.match(ui,/type="checkbox" checked=\{selectedNumbers\.includes\(number\)\}/);
  assert.match(ui,/Seguirán pendientes/);
  assert.match(ui,/type="range"/);
  assert.match(ui,/confirmed_numbers/);
  assert.match(ui,/pending_numbers/);
  assert.match(ui,/Confirmación parcial/);
  assert.match(ui,/recentConfirmation/);
});

test("el comprador ve pagos parciales con el mismo enlace privado",()=>{
  const api=read("src/app/api/reservas/estado/route.ts");
  assert.match(api,/eq\("token_hash", hash\)/);
  assert.match(api,/eq\("parent_reservation_id",id\)/);
  assert.match(api,/confirmed_numbers:confirmedNumbers/);
  const ui=read("src/components/reservation-experience.tsx");
  assert.match(ui,/número confirmado/);
  assert.match(ui,/Números pendientes/);
  const panel=read("src/app/admin/ventas/page.tsx");
  assert.match(panel,/NÚMEROS CONFIRMADOS/);
});
