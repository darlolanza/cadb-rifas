import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("el enlace de WhatsApp solo está dentro del modal de recordatorio",()=>{
  const ui=read("src/components/reservation-experience.tsx");
  assert.match(ui,/showWhatsappReminder&&whatsappReceiptLink/);
  assert.match(ui,/onClick=\{\(\)=>setShowWhatsappReminder\(true\)\}/);
  assert.match(ui,/role="dialog" aria-modal="true"/);
  assert.match(ui,/Antes de enviar/);
  assert.match(ui,/No olvides adjuntar el/);
  assert.match(ui,/comprobante de transferencia/);
  assert.match(ui,/Volver/);
  assert.match(ui,/href=\{whatsappReceiptLink\} target="_blank"/);
  assert.match(ui,/event\.key==="Escape"/);
});

test("la reserva ofrece WhatsApp con números precargados solamente si está pendiente",()=>{
  const ui=read("src/components/reservation-experience.tsx");
  assert.match(ui,/data\?\.status==="pending"/);
  assert.match(ui,/whatsappPaymentReceiptUrl/);
  assert.match(ui,/data\.bank\?\.whatsapp/);
  assert.match(ui,/Enviar números por WhatsApp/);
  assert.match(ui,/adjuntá en el chat la foto o PDF/);
  assert.match(ui,/target="_blank" rel="noopener noreferrer"/);
});
test("el enlace abre el WhatsApp del Club con números, monto y bono",()=>{
  const helper=read("src/lib/whatsapp.ts")
    .replace("export function whatsappPhone(raw: string): string | null {","function whatsappPhone(raw) {")
    .replace(/export function whatsappConfirmationUrl\(input: \{[\s\S]*?\}\):string\|null \{/,"function whatsappConfirmationUrl(input) {")
    .replace(/export function whatsappPaymentReceiptUrl\(input:\{[\s\S]*?\}\):string\|null \{/,"function whatsappPaymentReceiptUrl(input) {");
  const {whatsappPaymentReceiptUrl}=runInNewContext(helper+";({whatsappPaymentReceiptUrl})");
  const link=whatsappPaymentReceiptUrl({clubPhone:"+5492901554312",raffle:"Bono del Club",numbers:[1,24],amount:"$ 10.000",reservationId:"prueba"});
  assert.ok(link.startsWith("https://wa.me/5492901554312?text="));
  const message=decodeURIComponent(link.split("?text=")[1]);
  assert.match(message,/001 · 024/);
  assert.match(message,/Bono del Club/);
  assert.match(message,/10\.000/);
  assert.match(message,/Adjunto el comprobante/);
});
