import test from "node:test";
import assert from "node:assert/strict";
import {randomBytes,createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {encryptPrivateToken,decryptPrivateToken} from "../src/lib/private-token.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const hash=t=>createHash("sha256").update(t).digest("hex");
test("AES-GCM recupera la clave exacta; nonce aleatorio, clave ausente y manipulación fallan",()=>{
 const token=randomBytes(32).toString("hex"),key=randomBytes(32).toString("hex");
 const a=encryptPrivateToken(token,key),b=encryptPrivateToken(token,key);
 assert.notEqual(a,b);assert.ok(!a.includes(token));assert.equal(decryptPrivateToken(a,hash(token),key),token);
 assert.throws(()=>decryptPrivateToken(a,hash(token),randomBytes(32).toString("hex")));
 assert.throws(()=>decryptPrivateToken(a,hash("another"),key));
 assert.throws(()=>decryptPrivateToken(a.slice(0,-1)+(a.endsWith("0")?"1":"0"),hash(token),key));
 assert.throws(()=>encryptPrivateToken(token,undefined));
});
test("presentación independiente, solo resultados confirmados; administración autenticada",()=>{
 const pub=read("src/app/r/[slug]/resultados/page.tsx"),data=read("src/lib/final-results.ts"),admin=read("src/app/admin/sorteos/[id]/resultados/page.tsx");
 assert.doesNotMatch(pub,/buyer_|reservation|WinnerContact/);
 assert.match(data,/draw.data\?\.status!=="confirmed"/);
 assert.match(data,/p.status!=="confirmed"/);
 assert.match(admin,/if\(!\(await currentAdmin\(\)\)\)redirect/);
 assert.match(admin,/eq\("number",w.winner_number\)\.eq\("status","sold"\)/);
 assert.match(admin,/eq\("status","confirmed"\)/);
});
test("creación atómica y reutilización de enlaces existentes sin reemplazar hashes",()=>{
 const db=read("neon/migrations/20261230_recoverable_reservation_links.sql");
 const route=read("src/app/api/admin/reservas/[id]/enlace/route.ts");
 assert.match(db,/v_id := public.reserve_tickets/);
 assert.match(db,/INSERT INTO public.reservation_private_tokens/);
 assert.match(db,/ENABLE ROW LEVEL SECURITY/);
 assert.match(route,/decryptPrivateToken\(stored.encrypted_token,original.token_hash/);
 assert.match(route,/kind:"original"/);assert.match(route,/kind:"additional"/);
 assert.doesNotMatch(route,/update\(\{token_hash/);
});
