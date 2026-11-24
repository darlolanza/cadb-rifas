import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("el listado no marca recibido por solo adjuntar un archivo",()=>{
  const ui=read("src/components/sales-manager.tsx");
  assert.match(ui,/groupState==="confirmed"\?<span className="receipt-tag"/);
  assert.match(ui,/Recibido/);
  assert.match(ui,/Pendiente de validar/);
  assert.doesNotMatch(ui,/r\.receipt_path\?<span className="receipt-tag"/);
});

test("el deslizante exige declaración bancaria y referencia antes de confirmar",()=>{
  const ui=read("src/components/sales-manager.tsx");
  assert.match(ui,/type="range"/);
  assert.match(ui,/aria-label="Deslizar para confirmar el pago acreditado"/);
  assert.match(ui,/!checked\|\|bankRef\.trim\(\)\.length<4/);
  assert.match(ui,/review\("confirm"\)/);
  assert.match(ui,/reviewInFlight\.current/);
  const route=read("src/app/api/admin/reservas/[id]/route.ts");
  assert.match(route,/parsed\.data\.verified/);
  assert.match(route,/review_reservation/);
});
