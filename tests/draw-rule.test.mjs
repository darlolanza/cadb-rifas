import test from "node:test";
import assert from "node:assert/strict";
import { calculateDraw300 } from "../src/lib/draw-rule.mjs";
const positions=(first,rest="0000")=>[first,...Array(19).fill(rest)].join("\n");
test("300 números: asignación pública y determinista 001-300",()=>{
  assert.equal(calculateDraw300(positions("0000")).winningTicket,1);
  assert.equal(calculateDraw300(positions("0299")).winningTicket,300);
  assert.equal(calculateDraw300(positions("0300")).winningTicket,1);
  assert.equal(calculateDraw300(positions("5837")).winningTicket,238);
  assert.equal(calculateDraw300(positions("0899")).winningTicket,300);
});
test("terminaciones 900-999 se descartan y avanza posición",()=>{
  const r=calculateDraw300(["5901","9000","0299",...Array(17).fill("0000")]);
  assert.equal(r.position,2);
  assert.equal(r.lotteryNumber,"9000");
  assert.equal(r.winningTicket,1);
});
test("el reparto no favorece ningún ticket: tres resultados por cada uno",()=>{
  const counts=new Map();
  for(let n=0;n<900;n++){
    const result=calculateDraw300(positions(String(n).padStart(4,"0")));
    counts.set(result.winningTicket,(counts.get(result.winningTicket)||0)+1);
  }
  assert.equal(counts.size,300);
  for(const value of counts.values())assert.equal(value,3);
});
test("exige las 20 posiciones oficiales y no inventa resultados",()=>{
  assert.throws(()=>calculateDraw300("5837"),/20 posiciones/);
  assert.throws(()=>calculateDraw300(positions("abc4")),/cuatro cifras/);
  assert.throws(()=>calculateDraw300(Array(20).fill("0999")),/No hay resultado/);
});
