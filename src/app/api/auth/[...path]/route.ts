import { neonAuth } from "@/lib/auth";
import { NextResponse } from "next/server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:Request,context:{params:Promise<{path:string[]}>}){
 if(!process.env.NEON_AUTH_BASE_URL||!process.env.NEON_AUTH_COOKIE_SECRET)return NextResponse.json({error:"Autenticación no configurada"},{status:503});
 return neonAuth().handler().GET(request,context);
}
export async function POST(request:Request,context:{params:Promise<{path:string[]}>}){
 if(!process.env.NEON_AUTH_BASE_URL||!process.env.NEON_AUTH_COOKIE_SECRET)return NextResponse.json({error:"Autenticación no configurada"},{status:503});
 return neonAuth().handler().POST(request,context);
}
