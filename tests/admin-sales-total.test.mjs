import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

test("importe pendiente se suma como número aunque PostgreSQL entregue bigint como string",()=>{
  const pending=[{amount_cents:"1000000"},{amount_cents:"1000000"},{amount_cents:"1000000"},{amount_cents:"1000000"}];
  const cents=pending.reduce((sum,reservation)=>sum+Number(reservation.amount_cents),0);
  assert.equal(cents,4000000);
  assert.equal(cents/100,40000);
  const page=readFileSync(new URL("../src/app/admin/ventas/page.tsx",import.meta.url),"utf8");
  assert.match(page,/sum\+Number\(reservation\.amount_cents\)/);
  assert.doesNotMatch(page,/s\+r\.amount_cents/);
});
