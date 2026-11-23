import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { dbQuery } from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth";
import { ok } from "@/lib/http";
export async function POST(){
 const store=await cookies();const token=store.get(SESSION_COOKIE)?.value;
 if(token&&/^[a-f0-9]{64}$/.test(token))await dbQuery('delete from public.admin_sessions where token_hash=$1',[createHash('sha256').update(token).digest('hex')]);
 const response=ok({success:true});response.cookies.set(SESSION_COOKIE,'',{maxAge:0,path:'/',httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production'});return response;
}
