import { guard } from "@/lib/http";
import { adminDb, localFile } from "@/lib/db";
import { NextResponse } from "next/server";
export const runtime='nodejs';
const mime:Record<string,string>={jpg:'image/jpeg',png:'image/png',webp:'image/webp',pdf:'application/pdf'};
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){
 if(!(await guard()))return new NextResponse(null,{status:401});
 const {id}=await params;
 const {data}=await adminDb().from('reservations').select('receipt_path').eq('id',id).maybeSingle();
 if(!data?.receipt_path)return new NextResponse(null,{status:404});
 try{const file=await localFile('comprobantes',data.receipt_path);const ext=data.receipt_path.split('.').pop();
  if(!mime[ext])return new NextResponse(null,{status:404});
  return new NextResponse(Buffer.from(file),{headers:{'Content-Type':mime[ext],'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Content-Disposition':'inline'}})}
 catch{return new NextResponse(null,{status:404})}
}
