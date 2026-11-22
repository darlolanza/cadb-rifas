import "server-only";
import { createNeonAuth } from "@neondatabase/auth/next/server";
import { adminDb } from "./neon-db";
import { demoMode } from "./format";
export function neonAuth() {
  const baseUrl=process.env.NEON_AUTH_BASE_URL,secret=process.env.NEON_AUTH_COOKIE_SECRET;
  if(!baseUrl||!secret)throw new Error("Neon Auth no configurado");
  return createNeonAuth({baseUrl,cookies:{secret,sessionDataTtl:60}});
}
export async function currentAdmin(){
  if(demoMode())return null;
  const {data:session,error}=await neonAuth().getSession();
  if(error||!session?.user?.id)return null;
  const {data:allowed,error:dbError}=await adminDb().from("admin_users").select("user_id").eq("user_id",session.user.id).maybeSingle();
  return dbError||!allowed?null:session.user;
}
