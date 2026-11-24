import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("una campaña puede ser sorteo o venta y exige instrucciones de retiro",()=>{
  const schema=read("src/lib/validation.ts");
  const form=read("src/components/raffle-form.tsx");
  assert.match(schema,/z\.enum\(\["draw","sale"\]\)/);
  assert.match(schema,/pickup_details/);
  assert.match(schema,/value\.mode==="sale"&&value\.pickup_details\.length<10/);
  assert.match(form,/Venta de productos/);
  assert.match(form,/Con sorteo/);
  assert.match(form,/Lugar, horario e instrucciones de retiro/);
  assert.match(form,/pickup_details:mode==="sale"\?pickupDetails:""/);
  assert.match(form,/mode==="draw"&&<label>Fecha del sorteo/);
});

test("Neon diferencia venta de sorteo sin tocar las campañas anteriores",()=>{
  const sql=read("neon/migrations/20261124_sale_campaigns.sql");
  assert.match(sql,/DEFAULT 'draw'/);
  assert.match(sql,/mode IN \('draw','sale'\)/);
  assert.match(sql,/NEW\.mode='draw' AND nullif/);
  assert.match(sql,/NEW\.mode='sale' AND length/);
  assert.match(sql,/La modalidad queda fija/);
  assert.match(sql,/Las campañas de venta no admiten sorteos/);
  assert.match(sql,/cadb_freeze_prizes_on_publish/);
  assert.match(sql,/mode='sale' OR ticket_count>=10/);
});

test("la venta no muestra sección de sorteo y conserva el selector de números únicos",()=>{
  const ui=read("src/components/raffle-experience.tsx");
  assert.match(ui,/const isSale=raffle\.mode==="sale"/);
  assert.match(ui,/!isSale&&<PublicDrawSection/);
  assert.match(ui,/isClosed && !isSale && <PublicDrawSection/);
  assert.match(ui,/NÚMEROS DE PEDIDO|Cada número identifica una unidad/);
  assert.match(ui,/isSale&&<p className="pickup-information"/);
  assert.match(ui,/Reservar productos/);
  const card=read("src/components/raffle-card.tsx");
  assert.match(card,/VENTA SOLIDARIA/);
  const draw=read("src/app/api/admin/sorteos/[id]/route.ts");
  assert.match(draw,/if\(campaign\.mode==="sale"\)return fail/);
});

test("WhatsApp de confirmación incluye unidades vendidas e instrucciones para retirar",()=>{
  const helper=read("src/lib/whatsapp.ts");
  assert.match(helper,/Números de pedido/);
  assert.match(helper,/Dónde y cuándo retirar:/);
  assert.match(helper,/input\.pickupDetails/);
  const admin=read("src/components/sales-manager.tsx");
  assert.match(admin,/pickupDetails:raffles\.find/);
  const buyer=read("src/components/reservation-experience.tsx");
  assert.match(buyer,/pickup-confirmed-box/);
  assert.match(buyer,/data\.raffle\.pickup_details/);
  const api=read("src/app/api/reservas/estado/route.ts");
  assert.match(api,/pickup_details/);
});

test("el CBU existente de 22 dígitos no se rechaza al publicar una venta",()=>{
  const sql=read("neon/migrations/20261124_sale_campaigns.sql");
  assert.match(sql,/v_cbu !~ '\^\[0-9\]\{22\}\$'/);
  assert.doesNotMatch(sql,/v_cbu !~ '\^\\\\d\{22\}\$'/);
  assert.match(sql,/IF NEW.mode='sale' AND length/);
});
