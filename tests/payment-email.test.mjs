import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=(p)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("el correo se intenta solo después de confirmar el pago",()=>{
 const route=read("src/app/api/admin/reservas/[id]/route.ts");
 assert.match(route,/review_reservation/);
 assert.match(route,/if \(parsed\.data\.action === "confirm"\) \{/);
 assert.match(route,/sendConfirmation\(id\)/);
 assert.match(route,/email_sent: mail\.sent/);
});
test("el panel informa del resultado del envío y permite reintentar sin modificar el pago",()=>{
 const ui=read("src/components/sales-manager.tsx");
 assert.match(ui,/result\.email_sent===true/);
 assert.match(ui,/Pago confirmado y números vendidos/);
 assert.match(ui,/resendConfirmation\(/);
 assert.match(ui,/\/reenviar`/);
 assert.match(ui,/Reenviar correo de confirmación/);
 const route=read("src/app/api/admin/reservas/[id]/reenviar/route.ts");
 assert.match(route,/sendConfirmation\(id\)/);
 assert.doesNotMatch(route,/review_reservation/);
});

test("Gmail SMTP usa contraseña de aplicación almacenada como secreto",()=>{
 const mail=read("src/lib/email.ts");
 assert.match(mail,/GMAIL_APP_PASSWORD/);
 assert.match(mail,/smtp\\.gmail\\.com/);
 assert.match(mail,/port:465/);
 assert.match(mail,/nodemailer\\.createTransport/);
 assert.doesNotMatch(mail,/api\\.resend\\.com/);
});
