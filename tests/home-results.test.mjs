import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const page=readFileSync(new URL("../src/app/page.tsx",import.meta.url),"utf8");
const css=readFileSync(new URL("../src/app/globals.css",import.meta.url),"utf8");
test("la portada recupera únicamente los tres últimos premios confirmados",()=>{
  assert.match(page,/\.from\("raffle_prizes"\)/);
  assert.match(page,/\.eq\("status","confirmed"\)/);
  assert.match(page,/\.order\("confirmed_at",\{ascending:false\}\)/);
  assert.match(page,/\.range\(0,2\)/);
  assert.doesNotMatch(page,/\.not\(|\.limit\(/);
});
test("la portada conserva la gráfica y enlaza cada premio al resultado público",()=>{
  assert.match(page,/hero-results-panel/);
  assert.match(page,/hero-results-scroll/);
  assert.match(page,/hero-visual-art/);
  assert.match(page,/MIL<br\/>HISTORIAS/);
  assert.match(page,/raffleSlug\}#sorteo/);
  assert.match(css,/\.hero-visual\{display:grid;grid-template-rows/);
});
test("sin resultados reales muestra estado vacío, sin inventar ganadores",()=>{
  assert.match(page,/Los últimos tres premios confirmados aparecerán acá/);
  assert.match(page,/timeZone: "America\/Argentina\/Buenos_Aires"/);
});
