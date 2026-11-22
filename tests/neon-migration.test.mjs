import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const root=process.cwd();
const source=(p)=>fs.readFileSync(path.join(root,p),"utf8");
function list(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(d=>d.isDirectory()?list(path.join(dir,d.name)):[path.join(dir,d.name)]);}
test("no hay dependencias Supabase en el código de producción",()=>{
 const code=list(path.join(root,"src")).filter(p=>/\.[jt]sx?$/.test(p)).map(p=>fs.readFileSync(p,"utf8")).join("\n");
 assert.doesNotMatch(code,/@supabase\//);
 assert.doesNotMatch(code,/SUPABASE_SERVICE_ROLE_KEY/);
});
test("reserva atómica, sesión Neon Auth y storage privado",()=>{
 const db=source("src/lib/neon-db.ts"),auth=source("src/lib/auth.ts");
 assert.match(db,/server-only/);assert.match(db,/DATABASE_URL/);assert.match(db,/NEON_STORAGE_SECRET_ACCESS_KEY/);
 assert.match(auth,/getSession/);assert.match(auth,/admin_users/);
 const sql=source("neon/migrations/20261122_initial.sql");
 assert.match(sql,/for update\s+loop/i);assert.match(sql,/review_reservation/);
});
