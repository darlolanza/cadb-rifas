import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=(path)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("crea enlaces adicionales seguros sin revelar ni reemplazar la clave original",()=>{
  const sql=read("neon/migrations/20261124_reservation_whatsapp_links.sql");
  assert.match(sql,/token_hash text NOT NULL UNIQUE/);
  assert.match(sql,/REFERENCES public\.reservations\(id\) ON DELETE CASCADE/);
  assert.match(sql,/REVOKE ALL ON public\.reservation_access_links FROM PUBLIC/);
  const endpoint=read("src/app/api/admin/reservas/[id]/enlace/route.ts");
  assert.match(endpoint,/await guard\(\)/);
  assert.match(endpoint,/await currentAdmin\(\)/);
  assert.match(endpoint,/randomBytes\(32\)/);
  assert.match(endpoint,/createHash\("sha256"\)/);
  assert.match(endpoint,/operation\.parent_reservation_id\|\|operation\.id/);
  assert.match(endpoint,/operation\.status!=="confirmed"/);
  assert.doesNotMatch(endpoint,/update\(\{token_hash/);
});

test("la reserva privada acepta la clave adicional solo si coincide su hash",()=>{
  const api=read("src/app/api/reservas/estado/route.ts");
  assert.match(api,/eq\("token_hash",hash\)/);
  assert.match(api,/from\("reservation_access_links"\)/);
  assert.match(api,/eq\("reservation_id",id\)/);
  assert.match(api,/if\(!data\)return fail/);
});

test("el administrador solicita el enlace al enviar WhatsApp",()=>{
  const ui=read("src/components/sales-manager.tsx");
  assert.match(ui,/openWhatsappConfirmation\(reservationId:string, link:string\)/);
  assert.match(ui,/method:"POST"/);
  assert.match(ui,/Consultá tu reserva/);
  assert.match(ui,/url\.searchParams\.set\("text",fullMessage\)/);
  assert.match(ui,/openWhatsappConfirmation\(view\.id,whatsappLink\)/);
});
