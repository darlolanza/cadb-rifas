import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

test("la reserva recuerda enviar comprobante y números al WhatsApp del Club",()=>{
  const ui=readFileSync(new URL("../src/components/reservation-experience.tsx",import.meta.url),"utf8");
  assert.match(ui,/payment-whatsapp-reminder/);
  assert.match(ui,/comprobante de transferencia JUNTO CON LOS NÚMEROS QUE ELEGISTE/);
  assert.match(ui,/data\.numbers\.map\(n=>padded\(n,999\)\)/);
  assert.match(ui,/Copiar números/);
  assert.match(ui,/data\.status==="pending"/);
});
