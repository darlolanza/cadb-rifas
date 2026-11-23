import "server-only";
import { Pool } from "pg";
import { readFile, mkdir, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { siteUrl } from "./format";

let sharedPool: Pool | undefined;
export function pool(): Pool {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL no configurada");
  if (!sharedPool) sharedPool = new Pool({ connectionString: process.env.DATABASE_URL, max: 6, idleTimeoutMillis: 30000, connectionTimeoutMillis: 8000 });
  return sharedPool;
}
export async function dbQuery(statement:string,values:unknown[]=[]): Promise<Record<string,any>[]> {
  const { rows } = await pool().query(statement, values);
  for (const row of rows) for(const [key,value] of Object.entries(row)) {
    if(value instanceof Date) row[key]=value.toISOString();
    if(typeof value === "bigint") row[key]=Number(value);
    if(typeof value === "string" && (key==="price_cents"||key==="amount_cents")) row[key]=Number(value);
  }
  return rows;
}
const columns:Record<string,readonly string[]> = {
  admin_users:["user_id","created_at"],
  raffles:["id","slug","title","summary","description","prize","image_url","price_cents","ticket_count","draw_at","status","permit_ref","terms","created_at","updated_at"],
  tickets:["id","raffle_id","number","status","reservation_id"],
  reservations:["id","raffle_id","buyer_name","buyer_email","buyer_phone","numbers","amount_cents","token_hash","status","receipt_path","bank_snapshot","payment_reference","created_at","confirmed_at","reviewed_at","reviewed_by"],
  club_settings:["id","holder","bank_name","cbu","alias","whatsapp","instructions","updated_at"],
  audit_log:["id","actor_id","action","entity_id","metadata","created_at"]
};
type DbResponse={data:any,error:Error|null};
function ident(table:string,key:string){if(!columns[table]?.includes(key))throw new Error(`Columna no permitida: ${table}.${key}`);return '"'+key+'"';}
class TableQuery implements PromiseLike<DbResponse>{
 private action:"select"|"insert"|"update"="select";
 private fields="*";private payload:Record<string,unknown>={};
 private filters:Array<{key:string,value:unknown}>=[];
 private ordering:Array<{key:string,asc:boolean}>=[];
 private offset=0;private limit=5000;private cardinality:"many"|"one"|"maybe"="many";
 constructor(private table:string){if(!columns[table])throw new Error("Tabla no permitida");}
 select(fields="*"){this.fields=fields;return this;}
 insert(p:Record<string,unknown>){this.action="insert";this.payload=p;return this;}
 update(p:Record<string,unknown>){this.action="update";this.payload=p;return this;}
 eq(key:string,value:unknown){ident(this.table,key);this.filters.push({key,value});return this;}
 order(key:string,opts?:{ascending?:boolean}){ident(this.table,key);this.ordering.push({key,asc:opts?.ascending!==false});return this;}
 range(start:number,end:number){this.offset=Math.max(0,start);this.limit=Math.max(0,Math.min(end-start+1,5000));return this;}
 single(){this.cardinality="one";return this.run();}
 maybeSingle(){this.cardinality="maybe";return this.run();}
 async run():Promise<DbResponse>{
  try {
   const params:unknown[]=[];
   const bind=(x:unknown)=>{params.push(x);return '$'+params.length};
   const fields=this.fields==='*'?'*':this.fields.split(',').map(x=>ident(this.table,x.trim())).join(',');
   const filters=this.filters.map(f=>ident(this.table,f.key)+' = '+bind(f.value)).join(' and ');
   const where=filters?' where '+filters:'';
   let statement:string;
   if(this.action==='select'){
    const order=this.ordering.length?' order by '+this.ordering.map(o=>ident(this.table,o.key)+(o.asc?' asc':' desc')).join(', '):'';
    statement=`select ${fields} from public."${this.table}"${where}${order} limit ${this.limit} offset ${this.offset}`;
   }else{
    const keys=Object.keys(this.payload);if(keys.length===0)throw new Error("Datos vacíos");
    const value=(k:string)=>{const v=this.payload[k];if(k==='metadata'||k==='bank_snapshot')return bind(JSON.stringify(v??{}))+'::jsonb';if(k==='numbers')return bind(v)+'::integer[]';return bind(v)};
    if(this.action==='insert') statement=`insert into public."${this.table}" (${keys.map(k=>ident(this.table,k)).join(',')}) values (${keys.map(value).join(',')}) returning ${fields}`;
    else statement=`update public."${this.table}" set ${keys.map(k=>ident(this.table,k)+' = '+value(k)).join(',')}${where} returning ${fields}`;
   }
   const rows=await dbQuery(statement,params);
   if(this.cardinality==='one'&&rows.length!==1)return{data:null,error:new Error("Registro no encontrado o duplicado")};
   if(this.cardinality==='maybe'&&rows.length>1)return{data:null,error:new Error("Más de un registro")};
   return{data:this.cardinality==='many'?rows:rows[0]??null,error:null};
  }catch(e){return{data:null,error:e instanceof Error?e:new Error(String(e))}}
 }
 then<TResult1=DbResponse,TResult2=never>(resolve?:((value:DbResponse)=>TResult1|PromiseLike<TResult1>)|null,reject?:((reason:any)=>TResult2|PromiseLike<TResult2>)|null):Promise<TResult1|TResult2>{return this.run().then(resolve,reject)}
}
function fileRoot():string{if(!process.env.DATA_DIR)throw new Error("DATA_DIR no configurado");return path.resolve(process.env.DATA_DIR)}
function filePath(bucket:string,key:string):string{
 if(!["comprobantes","portadas-rifas"].includes(bucket))throw new Error("Bucket inválido");
 if(!/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.(jpg|png|webp|pdf)$/.test(key))throw new Error("Nombre de archivo inválido");
 const root=path.resolve(fileRoot(),bucket);const file=path.resolve(root,key);
 if(!file.startsWith(root+path.sep))throw new Error("Ruta no permitida");
 return file;
}
export async function localFile(bucket:string,key:string):Promise<Uint8Array>{return readFile(filePath(bucket,key))}
class Bucket{
 constructor(private name:string){if(!["comprobantes","portadas-rifas"].includes(name))throw new Error("Bucket inválido")}
 async upload(key:string,bytes:Uint8Array,_opts:{contentType?:string,upsert?:boolean}={}){
  try{const dest=filePath(this.name,key);await mkdir(path.dirname(dest),{recursive:true,mode:0o700});await writeFile(dest,bytes,{flag:'wx',mode:0o600});return{error:null}}
  catch(e){return{error:e instanceof Error?e:new Error(String(e))}}
 }
 async remove(keys:string[]){try{for(const k of keys)await rm(filePath(this.name,k),{force:true});return{error:null}}catch(e){return{error:e instanceof Error?e:new Error(String(e))}}}
 getPublicUrl(key:string){if(this.name!=="portadas-rifas")throw new Error("Solo portadas públicas");filePath(this.name,key);return{data:{publicUrl:`${siteUrl()}/api/portadas/${encodeURIComponent(key)}`}};}
}
export function adminDb(){return{
 from:(table:string)=>new TableQuery(table),
 rpc:async(name:string,a:Record<string,any>):Promise<DbResponse>=>{
  try{
   if(name==='reserve_tickets'){
    const rows=await dbQuery('select public.reserve_tickets($1::uuid,$2::integer[],$3,$4,$5,$6) as id',[a.p_raffle_id,a.p_numbers,a.p_buyer_name,a.p_buyer_email,a.p_buyer_phone,a.p_token_hash]);
    return{data:rows[0].id,error:null};
   }
   if(name==='review_reservation'){
    await dbQuery('select public.review_reservation($1::uuid,$2,$3,$4)',[a.p_reservation_id,a.p_action,a.p_payment_reference,a.p_actor]);return{data:null,error:null};
   }
   throw new Error("Procedimiento no permitido");
  }catch(e){return{data:null,error:e instanceof Error?e:new Error(String(e))}}
 },
 storage:{from:(name:string)=>new Bucket(name)}
}}
