import "server-only";
import { neon } from "@neondatabase/serverless";
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

function sql(){
 if(!process.env.DATABASE_URL) throw new Error("Falta configurar DATABASE_URL en Cloudflare");
 return neon(process.env.DATABASE_URL);
}
const cols:Record<string,string[]>={
 admin_users:["user_id","created_at"],
 raffles:["id","slug","title","summary","description","prize","mode","pickup_details","image_url","price_cents","ticket_count","draw_at","status","permit_ref","digital_draw_approval_ref","prizes_locked","terms","archived_at","is_test","created_at","updated_at"],
 raffle_draws:["raffle_id","provider","modality","rule_code","official_draw_id","official_result_url","extract_numbers","picked_position","picked_lottery_number","winning_ticket","status","verified_by","verified_at","created_at","updated_at"],
 raffle_live_draws:["raffle_id","status","eligible_numbers","winner_number","entropy_hex","algorithm","started_by","started_at","confirmed_by","confirmed_at"],
 raffle_prizes:["id","raffle_id","ordinal","title","description","image_url","winner_number","status","revealed_at","confirmed_by","confirmed_at","created_at"],
 tickets:["id","raffle_id","number","status","reservation_id"],
 reservation_private_tokens:["reservation_id","encrypted_token"],
 reservation_access_links:["id","reservation_id","token_hash","created_by","created_at"],
 reservations:["id","raffle_id","buyer_name","buyer_email","buyer_phone","numbers","amount_cents","token_hash","status","receipt_path","bank_snapshot","payment_reference","parent_reservation_id","created_at","confirmed_at","reviewed_at","reviewed_by"],
 club_settings:["id","holder","bank_name","cbu","alias","whatsapp","instructions","updated_at"],
 audit_log:["id","actor_id","action","entity_id","metadata","created_at"]
};
type Response={data:any,error:Error|null};
function column(table:string,key:string){
 if(!cols[table]?.includes(key))throw new Error("Columna no permitida: "+table+"."+key);
 return '"'+key+'"';
}
class Query implements PromiseLike<Response>{
 private action:"select"|"insert"|"update"="select";
 private fields="*";private payload:Record<string,unknown>={};
 private filters:Array<{key:string,value:unknown}>=[];
 private sorting:Array<{key:string,asc:boolean}>=[];
 private offset=0;private limit=5000;private cardinality:"many"|"one"|"maybe"="many";
 constructor(private table:string){if(!cols[table])throw new Error("Tabla no permitida");}
 select(fields="*"){this.fields=fields;return this;}
 insert(value:Record<string,unknown>){this.action="insert";this.payload=value;return this;}
 update(value:Record<string,unknown>){this.action="update";this.payload=value;return this;}
 eq(key:string,value:unknown){column(this.table,key);this.filters.push({key,value});return this;}
 order(key:string,opts?:{ascending?:boolean}){column(this.table,key);this.sorting.push({key,asc:opts?.ascending!==false});return this;}
 range(start:number,end:number){this.offset=start;this.limit=Math.max(0,Math.min(end-start+1,5000));return this;}
 single(){this.cardinality="one";return this.run();}
 maybeSingle(){this.cardinality="maybe";return this.run();}
 async run():Promise<Response>{
  try{
   const params:unknown[]=[];const bind=(v:unknown)=>{params.push(v);return "$"+params.length;};
   const returned=this.fields==="*"?"*":this.fields.split(",").map(s=>column(this.table,s.trim())).join(",");
   const where=this.filters.length?" where "+this.filters.map(f=>column(this.table,f.key)+" = "+bind(f.value)).join(" and "):"";
   let query="";
   if(this.action==="select"){
    const ord=this.sorting.length?" order by "+this.sorting.map(o=>column(this.table,o.key)+(o.asc?" asc":" desc")).join(","):"";
    query='select '+returned+' from public."'+this.table+'"'+where+ord+' limit '+this.limit+' offset '+this.offset;
   }else{
    const keys=Object.keys(this.payload);if(!keys.length)throw new Error("Datos vacíos");
    const values=keys.map(key=>{
      const value=this.payload[key];
      if(key==="metadata"||key==="bank_snapshot")return bind(JSON.stringify(value??{}))+"::jsonb";
      if(key==="numbers")return "ARRAY(SELECT value::integer FROM jsonb_array_elements_text("+bind(JSON.stringify(value??[]))+"::jsonb))";
      return bind(value);
    });
    if(this.action==="insert")query='insert into public."'+this.table+'" ('+keys.map(k=>column(this.table,k)).join(",")+') values ('+values.join(",")+') returning '+returned;
    else query='update public."'+this.table+'" set '+keys.map((k,i)=>column(this.table,k)+" = "+values[i]).join(",")+where+" returning "+returned;
   }
   const rows=await sql().query(query,params as any[]);
   for(const row of rows)for(const [k,v] of Object.entries(row)){if(v instanceof Date)row[k]=v.toISOString();if(typeof v==="bigint")row[k]=Number(v);}
   if(this.cardinality==="one"&&rows.length!==1)return{data:null,error:new Error("Registro inexistente o duplicado")};
   return {data:this.cardinality==="many"?rows:(rows[0]??null),error:null};
  }catch(e){return {data:null,error:e instanceof Error?e:new Error(String(e))};}
 }
 then<TResult1=Response,TResult2=never>(yes?:((v:Response)=>TResult1|PromiseLike<TResult1>)|null,no?:((reason:any)=>TResult2|PromiseLike<TResult2>)|null):Promise<TResult1|TResult2>{return this.run().then(yes,no);}
}
function s3(){
 const endpoint=process.env.NEON_STORAGE_ENDPOINT,accessKeyId=process.env.NEON_STORAGE_ACCESS_KEY_ID,secretAccessKey=process.env.NEON_STORAGE_SECRET_ACCESS_KEY;
 if(!endpoint||!accessKeyId||!secretAccessKey)throw new Error("Neon Storage no configurado");
 return new S3Client({endpoint,region:process.env.NEON_STORAGE_REGION||"us-east-2",forcePathStyle:true,credentials:{accessKeyId,secretAccessKey}});
}
class Bucket{
 constructor(private name:string){if(!["comprobantes","portadas-rifas"].includes(name))throw new Error("Bucket inválido");}
 async upload(key:string,bytes:Uint8Array,opts:{contentType?:string,upsert?:boolean}={}){
  try{await s3().send(new PutObjectCommand({Bucket:this.name,Key:key,Body:bytes,ContentType:opts.contentType,...(this.name==="portadas-rifas"?{CacheControl:"public, max-age=31536000, immutable"}:{})}));return{error:null};}
  catch(e){return{error:e instanceof Error?e:new Error(String(e))};}
 }
 async remove(keys:string[]){
  try{const client=s3();for(const key of keys)await client.send(new DeleteObjectCommand({Bucket:this.name,Key:key}));return{error:null};}
  catch(e){return{error:e instanceof Error?e:new Error(String(e))};}
 }
 getPublicUrl(key:string){
  if(this.name!=="portadas-rifas")throw new Error("No se publica el bucket de comprobantes");
  const endpoint=process.env.NEON_STORAGE_ENDPOINT?.replace(/\/$/,"");if(!endpoint)throw new Error("Falta storage endpoint");
  return {data:{publicUrl:endpoint+"/"+this.name+"/"+encodeURIComponent(key)}};
 }
 async createSignedUrl(key:string,ttl:number){
  try{const signedUrl=await getSignedUrl(s3(),new GetObjectCommand({Bucket:this.name,Key:key}),{expiresIn:Math.min(ttl,60)});return{data:{signedUrl},error:null};}
  catch(e){return{data:null,error:e instanceof Error?e:new Error(String(e))};}
 }
}
export function adminDb(){
 return{
  from:(table:string)=>new Query(table),
  rpc:async(name:string,args:Record<string,any>):Promise<Response>=>{
   try{
    if(name==="postpone_draw"){const a=args;const r=await sql()`select public.cadb_postpone_draw(${a.p_id}::uuid,${a.p_expected}::timestamptz,${a.p_new}::timestamptz,${a.p_actor}) as result`;return{data:r[0].result,error:null};}
    if(name==="request_limit"){
      const a=args;const rows=await sql()`select public.cadb_request_limit(${a.scope},${a.key}) as retry_after`;
      return{data:Number(rows[0].retry_after),error:null};
    }
    if(name==="archive_cadb_raffle"){
      const a=args;
      const r=await sql()`select public.archive_cadb_raffle(${a.p_raffle_id}::uuid,${a.p_actor},${a.p_confirmation}) as result`;
      return{data:r[0].result,error:null};
    }
    if(name==="delete_cadb_raffle"){
      const a=args;
      const r=await sql()`select public.delete_cadb_raffle(${a.p_raffle_id}::uuid,${a.p_actor}) as result`;
      return{data:r[0].result,error:null};
    }
    if(name==="reserve_tickets"){
     const a=args;
     const r=await sql()`select public.reserve_cadb_with_private_token(${a.p_raffle_id}::uuid, ARRAY(SELECT value::integer FROM jsonb_array_elements_text(${JSON.stringify(a.p_numbers)}::jsonb)), ${a.p_buyer_name}, ${a.p_buyer_email}, ${a.p_buyer_phone}, ${a.p_token_hash}, ${a.p_encrypted_token}) as id`;
     return{data:r[0].id,error:null};
    }
    if(name==="confirm_reservation_numbers"){
      const a=args;
      const r=await sql()`select public.confirm_cadb_reservation_numbers(
        ${a.p_reservation_id}::uuid,
        ARRAY(SELECT value::integer FROM jsonb_array_elements_text(${JSON.stringify(a.p_numbers)}::jsonb)),
        ${a.p_payment_reference}, ${a.p_actor}
      ) as result`;
      return{data:r[0].result,error:null};
    }
    if(name==="review_reservation"){
     const a=args;
     await sql()`select public.review_reservation(${a.p_reservation_id}::uuid,${a.p_action},${a.p_payment_reference},${a.p_actor})`;
     return{data:null,error:null};
    }
    if(name==="create_draw_with_prizes"){
      const a=args;
      const r=await sql()`select public.create_cadb_draw_with_prizes(${a.p_actor},${JSON.stringify(a.p_raffle)}::jsonb,${JSON.stringify(a.p_prizes)}::jsonb) as result`;
      return{data:r[0].result,error:null};
    }
    if(name==="save_raffle_prizes"){
      const a=args;
      const r=await sql()`select public.save_cadb_raffle_prizes(${a.p_raffle_id}::uuid,${a.p_actor},${JSON.stringify(a.p_prizes)}::jsonb) as count`;
      return{data:r[0].count,error:null};
    }
    if(name==="start_multi_draw"){
      const a=args;
      const r=await sql()`select public.start_cadb_multi_draw(${a.p_raffle_id}::uuid,${a.p_actor},${a.p_authorized===true}::boolean) as result`;
      return{data:r[0].result,error:null};
    }
    if(name==="reveal_multi_prize"){
      const a=args;
      const r=await sql()`select public.reveal_cadb_multi_prize(${a.p_raffle_id}::uuid,${a.p_actor}) as result`;
      return{data:r[0].result,error:null};
    }
    if(name==="confirm_multi_prize"){
      const a=args;
      const r=await sql()`select public.confirm_cadb_multi_prize(${a.p_raffle_id}::uuid,${a.p_actor}) as result`;
      return{data:r[0].result,error:null};
    }
    throw new Error("Procedimiento no permitido");
   }catch(e){return{data:null,error:e instanceof Error?e:new Error(String(e))};}
  },
  storage:{from:(bucket:string)=>new Bucket(bucket)}
 };
}
