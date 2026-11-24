import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read=(file)=>readFileSync(new URL("../"+file,import.meta.url),"utf8");
test("el sorteo digital es único en Neon y se ejecuta contra tickets vendidos",()=>{
  const mig=read("neon/migrations/20261123_live_draw_notes.sql");
  const db=read("src/lib/neon-db.ts");
  assert.match(mig,/PRIMARY KEY\(raffle_id\)|clave única|clave primaria|PRIMARY KEY/);
  assert.match(db,/start_cadb_live_draw/);
  assert.match(db,/confirm_cadb_live_draw/);
});
test("las acciones admitidas no incluyen repetir sorteo ni cambiar ganador",()=>{
  const endpoint=read("src/app/api/admin/sorteos/[id]/route.ts");
  assert.match(endpoint,/\["start","reveal","confirm"\]/);
  assert.doesNotMatch(endpoint,/reroll|retry_draw|override_winner/);
  const ui=read("src/components/live-draw-stage.tsx");
  assert.match(ui,/stop=useCallback/);
  assert.match(ui,/confirm=useCallback/);
  assert.match(ui,/phase==="resumable"/);
  assert.match(ui,/if\(phase==="ready"\)/);
});
test("la URL pública puede mostrar sorteos cerrados sin habilitar venta",()=>{
  const data=read("src/lib/data.ts"),experience=read("src/components/raffle-experience.tsx");
  assert.match(data,/raffle.status==="draft"/);
  assert.match(experience,/isClosed/);
  assert.match(experience,/disabled=\{t.status!=="available"\|\|isClosed\}/);
});
