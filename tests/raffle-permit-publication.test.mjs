import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=(path)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("el permiso digital no bloquea publicar pero sí ejecutar el sorteo",()=>{
  const api=read("src/app/api/admin/rifas/[id]/route.ts");
  assert.doesNotMatch(api,/if\(!raffle\.digital_draw_approval_ref\?\.trim\(\)\)return fail/);
  const form=read("src/components/raffle-form.tsx");
  assert.match(form,/opcional para publicar/);
  const migration=read("neon/migrations/20261124_optional_digital_approval_for_publish.sql");
  assert.match(migration,/guard_drawn_raffle/);
  assert.doesNotMatch(migration,/IF NEW\.status='published' AND OLD\.status/);
  const draw=read("neon/migrations/20261123_multi_prize_draw.sql");
  assert.match(draw,/r\.digital_draw_approval_ref/);
});

test("la publicación conserva el requisito general de rifa autorizada",()=>{
  const initial=read("neon/migrations/20261122_initial.sql");
  assert.match(initial,/Falta autorización \/ referencia legal para publicar/);
});
