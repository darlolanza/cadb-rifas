import { localFile } from "@/lib/db";
import { NextResponse } from "next/server";
export const runtime='nodejs';
const types:Record<string,string>={jpg:'image/jpeg',png:'image/png',webp:'image/webp'};
export async function GET(_req:Request,{params}:{params:Promise<{name:string}>}){
 const {name}=await params;
 if(!/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(name))return new NextResponse(null,{status:404});
 try{const file=await localFile('portadas-rifas',name);return new NextResponse(Buffer.from(file),{headers:{'Content-Type':types[name.split('.').pop()!], 'Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'}})}
 catch{return new NextResponse(null,{status:404})}
}
