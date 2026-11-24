import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";

const helper=readFileSync(new URL("../src/lib/whatsapp.ts",import.meta.url),"utf8")
  .replace("export function whatsappPhone(raw: string): string | null {","function whatsappPhone(raw) {")
  .replace(/export function whatsappConfirmationUrl\(input: \{[\s\S]*?\}\):string\|null \{/,"function whatsappConfirmationUrl(input) {")
  .replace(/export function whatsappPaymentReceiptUrl\(input:\{[\s\S]*?\}\):string\|null \{/,"function whatsappPaymentReceiptUrl(input) {");
const {whatsappPhone,whatsappConfirmationUrl}=runInNewContext(
  helper+";({whatsappPhone,whatsappConfirmationUrl})"
);

test("normaliza números móviles argentinos y conserva números internacionales",()=>{
  assert.equal(whatsappPhone("+54 9 2901 654888"),"5492901654888");
  assert.equal(whatsappPhone("02901 15 654888"),"5492901654888");
  assert.equal(whatsappPhone("+56 9 1234 5678"),"56912345678");
  assert.equal(whatsappPhone("00123456789"),"123456789");
  assert.equal(whatsappPhone("12345"),null);
  assert.equal(whatsappPhone("5492901654888"),null);
});

test("el enlace precarga números, bono, importe y no envía automáticamente",()=>{
  const url=whatsappConfirmationUrl({
    phone:"+54 9 2901 654888",buyer:"Comprador de prueba",
    raffle:"Bono de prueba",numbers:[1,27,300],ticketCount:300,amount:"$ 30.000"
  });
  assert.ok(url?.startsWith("https://wa.me/5492901654888?text="));
  const message=decodeURIComponent(url.split("?text=")[1]);
  assert.match(message,/001 · 027 · 300/);
  assert.match(message,/Bono de prueba/);
  assert.match(message,/\$ 30\.000/);
  assert.match(message,/pago fue acreditado/);
  const withLink=whatsappConfirmationUrl({
    phone:"+54 9 2901 654888",buyer:"Comprador de prueba",
    raffle:"Bono de prueba",numbers:[1,27],ticketCount:300,amount:"$ 20.000",
    reservationUrl:"https://cadb-rifas.ushapps.workers.dev/reserva/uuid?clave=token"
  });
  assert.match(decodeURIComponent(withLink.split("?text=")[1]),/Consultá tu reserva:/);
  assert.match(decodeURIComponent(withLink.split("?text=")[1]),/reserva\/uuid\?clave=token/);
});

test("solo está visible para reservas confirmadas y en modo real",()=>{
  const ui=readFileSync(new URL("../src/components/sales-manager.tsx",import.meta.url),"utf8");
  assert.match(ui,/view\.status==="confirmed"&&!isDemo&&<div/);
  assert.match(ui,/Enviar confirmación por WhatsApp/);
  assert.match(ui,/openWhatsappConfirmation/);
  assert.match(ui,/\/api\/admin\/reservas\/\$\{reservationId\}\/enlace/);
});
