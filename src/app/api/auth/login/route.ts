import { createHash, randomBytes } from "node:crypto";
import { dbQuery } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { SESSION_AGE, SESSION_COOKIE } from "@/lib/auth";
import { demoMode } from "@/lib/format";
import { fail, ok } from "@/lib/http";
export const runtime='nodejs';
export async function POST(request:Request){
 if(demoMode())return fail('Inicio de sesión no disponible en la demostración',503);
 const body=await request.json().catch(()=>null);
 const email=typeof body?.email==='string'?body.email.trim().toLowerCase():'';
 const password=typeof body?.password==='string'?body.password:'';
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||password.length<1||password.length>256)return fail('Credenciales inválidas',401);
 const attempts=await dbQuery('select locked_until from public.auth_login_attempts where email=$1',[email]);
 if(attempts[0]?.locked_until && new Date(attempts[0].locked_until).getTime()>Date.now())return fail('Demasiados intentos. Volvé a probar más tarde.',429);
 const accounts=await dbQuery('select a.user_id,a.password_hash from public.admin_accounts a join public.admin_users u on u.user_id=a.user_id where a.email=$1 and a.is_active=true limit 1',[email]);
 const valid=accounts.length>0 && await verifyPassword(password,accounts[0].password_hash);
 if(!valid){
  await dbQuery(`insert into public.auth_login_attempts(email,failures,locked_until) values ($1,1,null)
   on conflict(email) do update set
     failures=case when public.auth_login_attempts.locked_until<now() then 1 else public.auth_login_attempts.failures+1 end,
     locked_until=case when public.auth_login_attempts.locked_until<now() then null when public.auth_login_attempts.failures>=4 and public.auth_login_attempts.locked_until is null then now()+interval '15 minutes' else public.auth_login_attempts.locked_until end`,[email]);
  return fail('Credenciales inválidas',401);
 }
 await dbQuery('delete from public.auth_login_attempts where email=$1',[email]);
 const token=randomBytes(32).toString('hex');
 await dbQuery('insert into public.admin_sessions(user_id,token_hash,expires_at) values ($1,$2,now()+interval \'12 hours\')',[accounts[0].user_id,createHash('sha256').update(token).digest('hex')]);
 const response=ok({success:true});
 response.cookies.set(SESSION_COOKIE,token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:SESSION_AGE});
 return response;
}
