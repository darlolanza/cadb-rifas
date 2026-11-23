import "server-only";
import { cookies } from "next/headers";
import { createHash } from "node:crypto";
import { dbQuery } from "./db";
import { demoMode } from "./format";

export const SESSION_COOKIE='cadb_session';
export const SESSION_AGE=60*60*12;
export async function currentAdmin():Promise<{id:string,email:string}|null>{
 if(demoMode())return null;
 const token=(await cookies()).get(SESSION_COOKIE)?.value;
 if(!token || !/^[a-f0-9]{64}$/.test(token))return null;
 const hash=createHash('sha256').update(token).digest('hex');
 const users=await dbQuery(`select a.user_id as id, a.email from public.admin_sessions s
  join public.admin_accounts a on a.user_id=s.user_id
  join public.admin_users u on u.user_id=s.user_id
  where s.token_hash=$1 and s.expires_at>now() and a.is_active=true limit 1`,[hash]);
 return users.length?{id:users[0].id,email:users[0].email}:null;
}
