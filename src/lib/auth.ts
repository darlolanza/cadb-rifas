import "server-only";
import { createNeonAuth } from "@neondatabase/auth/next/server";
import { adminDb } from "./neon-db";
import { demoMode } from "./format";

export function neonAuth() {
  if (!process.env.NEON_AUTH_BASE_URL || !process.env.NEON_AUTH_COOKIE_SECRET) throw new Error("Falta habilitar Neon Auth");
  return createNeonAuth({baseUrl:process.env.NEON_AUTH_BASE_URL,cookies:{secret:process.env.NEON_AUTH_COOKIE_SECRET,sessionDataTtl:60}});
}

export async function currentAdmin() {
  if(demoMode()) return null;
  const {data:session,error}=await neonAuth().getSession();
  if(error||!session?.user?.id)return null;
  const {data:allowed,error:dbError}=await adminDb().from('admin_users').select('user_id').eq('user_id',session.user.id).maybeSingle();
  if(dbError||!allowed)return null;
  return session.user;
}
