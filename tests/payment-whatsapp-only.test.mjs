import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
const read=(path)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const exists=(path)=>existsSync(new URL("../"+path,import.meta.url));

test("confirmar o rechazar pago no dispara correo",()=>{
  const route=read("src/app/api/admin/reservas/[id]/route.ts");
  assert.match(route,/review_reservation/);
  assert.doesNotMatch(route,/sendConfirmation|email_sent|email_note|nodemailer/);
  assert.match(route,/return ok\(\{ success: true \}\)/);
});

test("eliminado el proveedor SMTP, la ruta de reenvio y la configuracion",()=>{
  assert.equal(exists("src/lib/email.ts"),false);
  assert.equal(exists("src/app/api/admin/reservas/[id]/reenviar/route.ts"),false);
  const pkg=JSON.parse(read("package.json"));
  assert.equal(pkg.dependencies.nodemailer,undefined);
  const env=read(".env.example");
  assert.doesNotMatch(env,/GMAIL_APP_PASSWORD|GMAIL_USER|RESEND_API_KEY|MAIL_FROM/);
});

test("WhatsApp permanece disponible para pagos confirmados",()=>{
  const ui=read("src/components/sales-manager.tsx");
  assert.match(ui,/Enviar confirmación por WhatsApp/);
  assert.match(ui,/whatsappConfirmationUrl/);
  assert.doesNotMatch(ui,/Reenviar correo|resendConfirmation|email_sent|email-delivery-alert/);
});
