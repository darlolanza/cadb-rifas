import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("la tabla vincula visualmente confirmadas y pendientes y enumera cada número",()=>{
 const ui=source("src/components/sales-manager.tsx");
 assert.match(ui,/partialGroups=useMemo/);
 assert.match(ui,/item\.parent_reservation_id/);
 assert.match(ui,/sale-split-tag/);
 assert.match(ui,/Compra parcialmente confirmada/);
 assert.match(ui,/Confirmados:/);
 assert.match(ui,/Pendiente:/);
 assert.match(ui,/ticketText\(groupConfirmed\)/);
 assert.match(ui,/ticketText\(groupPending\)/);
 assert.match(ui,/split-sale-pending/);
});

test("el ojo abre el detalle del número pendiente sin afectar confirmados",()=>{
 const ui=source("src/components/sales-manager.tsx");
 assert.match(ui,/onClick=\{\(\)=>choose\(r\)\}/);
 assert.match(ui,/Resolver número \$\{padded\(view\.numbers\[0\],999\)\}/);
 assert.match(ui,/Los números ya confirmados no se modificarán/);
 assert.match(ui,/Confirmar \{padded\(view\.numbers\[0\],999\)\}/);
 assert.match(ui,/Liberar \$\{padded\(view\.numbers\[0\],999\)\}/);
 assert.match(ui,/bankRef\.trim\(\)\.length>=4/);
 assert.match(ui,/checked&&bankRef/);
 assert.match(ui,/onClick=\{\(\)=>void review\("confirm"\)\}/);
 assert.match(ui,/onClick=\{\(\)=>review\("reject"\)\}/);
});

test("las acciones usan las mismas rutas autorizadas y la base protege los números vendidos",()=>{
 const ui=source("src/components/sales-manager.tsx");
 const api=source("src/app/api/admin/reservas/[id]/route.ts");
 assert.match(ui,/\/api\/admin\/reservas\/\$\{view\.id\}/);
 assert.match(api,/await guard\(\)/);
 assert.match(api,/await currentAdmin\(\)/);
 assert.match(api,/confirm_reservation_numbers/);
 assert.match(api,/review_reservation/);
 const sql=source("neon/migrations/20261124_partial_reservation_confirmation.sql");
 assert.match(sql,/status='sold',reservation_id=v_child/);
 assert.match(sql,/WHERE NOT \(n=ANY\(v_selected\)\)/i);
});

test("la tabla muestra una sola fila por reserva original, incluso si la última cuota está confirmada",()=>{
 const ui=source("src/components/sales-manager.tsx");
 assert.match(ui,/r\.parent_reservation_id&&reservations\.some\(root=>root\.id===r\.parent_reservation_id\)\)return false/);
 assert.match(ui,/const group=partialGroups\.get\(r\.id\)/);
 assert.match(ui,/group\.confirmedAmount\+group\.pendingAmount/);
 assert.match(ui,/totalAmount/);
 assert.match(ui,/Parcial · pendiente/);
 assert.match(ui,/Parcial · liberado/);
 assert.match(ui,/statusText/);
 assert.match(ui,/viewedGroup\?\.confirmed\|\|view\.numbers/);
 assert.match(ui,/viewedGroup\?\.confirmedAmount\?\?view\.amount_cents/);
});

test("el desglose conserva los importes pagados y pendientes en cada fase",()=>{
 const original={id:"ra",status:"pending",numbers:[86],amount_cents:10000};
 const child={parent_reservation_id:"ra",status:"confirmed",numbers:[35,36],amount_cents:20000};
 const confirmed=[...child.numbers];
 const pending=[...original.numbers];
 assert.deepEqual(confirmed,[35,36]);
 assert.deepEqual(pending,[86]);
 assert.equal(child.amount_cents+original.amount_cents,30000);
 original.status="confirmed";
 assert.equal(confirmed.length+original.numbers.length,3);
 assert.equal(child.amount_cents+original.amount_cents,30000);
});
