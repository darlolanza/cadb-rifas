import { NextResponse, type NextRequest } from "next/server";
export function middleware(request:NextRequest){
 if(['POST','PUT','PATCH','DELETE'].includes(request.method)){
  const origin=request.headers.get('origin');
  const expected=(process.env.NEXT_PUBLIC_SITE_URL||new URL(request.url).origin).replace(/\/$/,'');
  if(origin!==expected)return NextResponse.json({error:'Origen no autorizado'},{status:403});
 }
 return NextResponse.next();
}
export const config={matcher:['/api/admin/:path*','/api/auth/login','/api/auth/logout']};
