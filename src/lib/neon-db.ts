import "server-only";
import { neon } from "@neondatabase/serverless";
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Las llamadas son exclusivamente servidor. No exponer DATABASE_URL ni llaves S3.
export const neonReady = () => Boolean(process.env.DATABASE_URL && process.env.NEON_AUTH_BASE_URL && process.env.NEON_AUTH_COOKIE_SECRET);

export function sql() {
  if (!process.env.DATABASE_URL) throw new Error("Falta DATABASE_URL en Cloudflare");
  return neon(process.env.DATABASE_URL);
}

// Reemplaza sólo las operaciones PostgREST utilizadas por CADB. Nombres de tablas
// y columnas están sujetos a una lista explícita, nunca a entrada de usuarios.
const columns: Record<string, readonly string[]> = {
  admin_users: ["user_id", "created_at"],
  raffles: ["id", "slug", "title", "summary", "description", "prize", "image_url", "price_cents", "ticket_count", "draw_at", "status", "permit_ref", "terms", "created_at", "updated_at"],
  tickets: ["id", "raffle_id", "number", "status", "reservation_id"],
  reservations: ["id", "raffle_id", "buyer_name", "buyer_email", "buyer_phone", "numbers", "amount_cents", "token_hash", "status", "receipt_path", "bank_snapshot", "payment_reference", "created_at", "confirmed_at", "reviewed_at", "reviewed_by"],
  club_settings: ["id", "holder", "bank_name", "cbu", "alias", "whatsapp", "instructions", "updated_at"],
  audit_log: ["id", "actor_id", "action", "entity_id", "metadata", "created_at"]
};
type DbResponse = { data: any; error: Error | null };
function ident(table: string, key: string) {
  if (!columns[table]?.includes(key)) throw new Error(`Identificador inválido: ${table}.${key}`);
  return '"' + key + '"';
}
function valSql(k: string, value: unknown): {value: unknown,cast: string} {
  if (["metadata", "bank_snapshot"].includes(k)) return {value:JSON.stringify(value ?? {}),cast:"::jsonb"};
  if (k === "numbers") return {value:JSON.stringify(value ?? []),cast:"::jsonb"};
  return {value,cast:""};
}
class TableQuery implements PromiseLike<DbResponse> {
  private action: "select"|"insert"|"update"="select";
  private fields = "*";
  private payload: Record<string, unknown>={};
  private filters: Array<{key:string,value:unknown}>=[];
  private ordering: Array<{key:string,asc:boolean}>=[];
  private offset=0;
  private limit=5000;
  private cardinality: "many"|"one"|"maybe"="many";
  constructor(private table: string) { if(!columns[table]) throw new Error("Tabla no permitida"); }
  select(fields="*") { this.fields=fields;return this; }
  insert(payload:Record<string,unknown>) { this.action="insert";this.payload=payload;return this; }
  update(payload:Record<string,unknown>) { this.action="update";this.payload=payload;return this; }
  eq(key:string,value:unknown) { ident(this.table,key);this.filters.push({key,value});return this; }
  order(key:string,options?:{ascending?:boolean}) { ident(this.table,key);this.ordering.push({key,asc:options?.ascending!==false});return this; }
  range(start:number,end:number) { this.offset=start;this.limit=Math.max(0,Math.min(end-start+1,5000));return this; }
  single() {this.cardinality="one";return this.execute();}
  maybeSingle() {this.cardinality="maybe";return this.execute();}
  async execute():Promise<DbResponse>{
    try {
      const params:unknown[]=[];
      const bind=(value:unknown)=>{params.push(value);return '$'+params.length};
      const select=this.fields==='*'?'*':this.fields.split(',').map(x=>ident(this.table,x.trim())).join(',');
      const filters=this.filters.map(f=>ident(this.table,f.key)+' = '+bind(f.value)).join(' and ');
      const where=filters?' where '+filters:'';
      let statement='';
      if(this.action==='select') {
        const order=this.ordering.length?' order by '+this.ordering.map(o=>ident(this.table,o.key)+(o.asc?' asc':' desc')).join(', '):'';
        statement=`select ${select} from public."${this.table}"${where}${order} limit ${this.limit} offset ${this.offset}`;
      } else if(this.action==='insert') {
        const keys=Object.keys(this.payload);if(!keys.length)throw new Error("Registro vacío");
        const values=keys.map(k=>{const v=valSql(k,this.payload[k]);return v.cast==='::jsonb'&&k==='numbers'?`(select array_agg(value::integer) from jsonb_array_elements_text(${bind(v.value)}::jsonb))`:`${bind(v.value)}${v.cast}`});
        statement=`insert into public."${this.table}" (${keys.map(k=>ident(this.table,k)).join(',')}) values (${values.join(',')}) returning ${select}`;
      } else {
        const keys=Object.keys(this.payload);if(!keys.length)throw new Error("Actualización vacía");
        const sets=keys.map(k=>{const v=valSql(k,this.payload[k]);return `${ident(this.table,k)} = ${bind(v.value)}${v.cast}`}).join(',');
        statement=`update public."${this.table}" set ${sets}${where} returning ${select}`;
      }
      const rows=await sql()(statement,params as any[]);
      for (const row of rows) for (const [key,value] of Object.entries(row)) {
        if (value instanceof Date) row[key] = value.toISOString();
        if (typeof value === "bigint") row[key] = Number(value);
      }
      if (this.cardinality==='one' && rows.length!==1) return {data:null,error:new Error("El registro no existe o no es único")};
      return {data:this.cardinality==='many'?rows:(rows[0]??null),error:null};
    } catch(e) {return {data:null,error:e instanceof Error?e:new Error(String(e))};}
  }
  then<TResult1 = DbResponse, TResult2 = never>(resolve?:((value:DbResponse)=>TResult1|PromiseLike<TResult1>)|null,reject?:((reason:any)=>TResult2|PromiseLike<TResult2>)|null):Promise<TResult1|TResult2>{return this.execute().then(resolve,reject)}
}

function storeClient(){
  const endpoint=process.env.NEON_STORAGE_ENDPOINT;
  const accessKeyId=process.env.NEON_STORAGE_ACCESS_KEY_ID;
  const secretAccessKey=process.env.NEON_STORAGE_SECRET_ACCESS_KEY;
  if(!endpoint||!accessKeyId||!secretAccessKey)throw new Error("Faltan credenciales privadas de Neon Object Storage");
  return new S3Client({endpoint,region:process.env.NEON_STORAGE_REGION||"us-east-2",forcePathStyle:true,credentials:{accessKeyId,secretAccessKey}});
}
class Bucket {
  constructor(private bucket:string){if(!["comprobantes","portadas-rifas"].includes(bucket))throw new Error("Bucket inválido")}
  async upload(key:string, bytes:Uint8Array, opts:{contentType?:string,upsert?:boolean}={}){
    try{await storeClient().send(new PutObjectCommand({Bucket:this.bucket,Key:key,Body:bytes,ContentType:opts.contentType}));return{error:null};}
    catch(e){return{error:e instanceof Error?e:new Error(String(e))}}
  }
  async remove(keys:string[]){ try {const client=storeClient();for(const key of keys){await client.send(new DeleteObjectCommand({Bucket:this.bucket,Key:key}))}return{error:null};}catch(e){return{error:e instanceof Error?e:new Error(String(e))}} }
  getPublicUrl(key:string) {
    if(this.bucket!=="portadas-rifas")throw new Error("No se permiten URLs públicas de comprobantes");
    const base=process.env.NEON_STORAGE_ENDPOINT?.replace(/\/$/,"");
    if(!base)throw new Error("Falta NEON_STORAGE_ENDPOINT");
    return {data:{publicUrl:`${base}/${this.bucket}/${encodeURIComponent(key)}`}};
  }
  async createSignedUrl(key:string,expiresIn:number){
    try {const signedUrl=await getSignedUrl(storeClient(),new GetObjectCommand({Bucket:this.bucket,Key:key}),{expiresIn:Math.min(expiresIn,60)});return{data:{signedUrl},error:null};}
    catch(e){return{data:null,error:e instanceof Error?e:new Error(String(e))}}
  }
}
export function adminDb() {
  return {
    from:(table:string)=>new TableQuery(table),
    rpc:async(name:string,args:Record<string,unknown>):Promise<DbResponse>=>{
      try {
        if(name==='reserve_tickets'){
          const a=args;
          const r=await sql()`select public.reserve_tickets(${a.p_raffle_id}::uuid, ARRAY(SELECT value::integer FROM jsonb_array_elements_text(${JSON.stringify(a.p_numbers)}::jsonb)), ${a.p_buyer_name}, ${a.p_buyer_email}, ${a.p_buyer_phone}, ${a.p_token_hash}) as id`;
          return{data:r[0].id,error:null};
        }
        if(name==='review_reservation'){
          const a=args;
          await sql()`select public.review_reservation(${a.p_reservation_id}::uuid, ${a.p_action}, ${a.p_payment_reference}, ${a.p_actor})`;
          return{data:null,error:null};
        }
        throw new Error("Procedimiento no permitido");
      }catch(e){return{data:null,error:e instanceof Error?e:new Error(String(e))}}
    },
    storage:{from:(bucket:string)=>new Bucket(bucket)}
  };
}
