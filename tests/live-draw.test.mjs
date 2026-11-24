import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=(file)=>readFileSync(new URL("../"+file,import.meta.url),"utf8");
test("Neon fija varios ganadores al inicio sin repetir números",()=>{
 const sql=read("neon/migrations/20261123_multi_prize_draw.sql");
 assert.match(sql,/CREATE TABLE IF NOT EXISTS public\.raffle_prizes/);
 assert.match(sql,/UNIQUE\(raffle_id,winner_number\)/);
 assert.match(sql,/CREATE OR REPLACE FUNCTION public\.start_cadb_multi_draw/);
 assert.match(sql,/gen_random_bytes\(4\)/);
 assert.match(sql,/array_remove\(remaining,selected\)/);
 assert.match(sql,/INSERT INTO public\.raffle_live_draws/);
 assert.match(sql,/Hay menos números vendidos que premios/);
});
test("confirmación secuencial, sin repetir ni descubrir premios futuros en endpoints",()=>{
 const api=read("src/app/api/admin/sorteos/[id]/route.ts");
 const sql=read("neon/migrations/20261123_multi_prize_draw.sql");
 const stage=read("src/components/live-draw-stage.tsx");
 assert.match(api,/\["start","reveal","confirm"\]/);
 assert.match(api,/reveal_multi_prize/);
 assert.match(api,/confirm_multi_prize/);
 assert.match(sql,/ORDER BY ordinal LIMIT 1 FOR UPDATE/);
 assert.match(sql,/Solo se permite revelar y confirmar cada premio una sola vez/);
 assert.match(stage,/const stop=useCallback/);
 assert.match(stage,/const confirm=useCallback/);
 assert.match(stage,/phase==="idle"/);
 assert.match(stage,/Confirmar/);
});
test("en la interfaz inicial no se envían resultados no revelados",()=>{
 const page=read("src/app/admin/sorteos/[id]/page.tsx");
 const publicData=read("src/lib/data.ts");
 assert.match(page,/p\.status==="pending"\?null:p\.winner_number/);
 assert.match(publicData,/prize\.status==="confirmed"\?prize\.winner_number:null/);
 const publicComponent=read("src/components/public-draw.tsx");
 assert.match(publicComponent,/prize\.status==="confirmed"&&prize\.winner_number!==null/);
});
test("un sorteo cerrado se muestra públicamente sin habilitar nuevas ventas",()=>{
 const data=read("src/lib/data.ts"),experience=read("src/components/raffle-experience.tsx");
 assert.match(data,/raffle.status==="draft"/);
 assert.match(experience,/isClosed/);
 assert.match(experience,/disabled=\{t.status!=="available"\|\|isClosed\}/);
});
