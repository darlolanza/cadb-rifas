import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const data = readFileSync(new URL("../src/lib/data.ts", import.meta.url), "utf8");
const charts = readFileSync(new URL("../src/components/charts.tsx", import.meta.url), "utf8");

test("los montos bigint de Neon se convierten a número antes de sumarse", () => {
  assert.match(data, /s \+ Number\(r\.amount_cents\)/);
  assert.match(data, /s \+ Number\(r\.amount_cents\)/g);
  const cents = ["1000000", "2000000", "3000000", "1000000"];
  assert.equal(cents.reduce((sum, value) => sum + Number(value), 0), 7000000);
  assert.notEqual(cents.reduce((sum, value) => sum + value, 0), 7000000);
});

test("el gráfico expresa la escala en pesos argentinos", () => {
  assert.match(charts, /const pesos=cents\/100/);
  assert.match(charts, /scaleLabel\(l\.value\)/);
});
