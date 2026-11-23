import "server-only";
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
function derive(password:string,salt:Buffer,length:number):Promise<Buffer>{
 return new Promise((resolve,reject)=>{
  scryptCb(password,salt,length,{N,r,p,maxmem:128*1024*1024},(err,key)=>err?reject(err):resolve(key as Buffer));
 });
}
const N=32768,r=8,p=1;
export async function hashPassword(password:string):Promise<string>{
 const salt=randomBytes(32);
 const hash=await derive(password,salt,64);
 return `scrypt$${N}$${r}$${p}$${salt.toString('hex')}$${hash.toString('hex')}`;
}
export async function verifyPassword(password:string,stored:string):Promise<boolean>{
 const parts=stored.split('$');if(parts.length!==6||parts[0]!=='scrypt')return false;
 const [n,rv,pv]=parts.slice(1,4).map(Number);
 if(n!==N||rv!==r||pv!==p||!/^[a-f0-9]{64}$/.test(parts[4])||!/^[a-f0-9]{128}$/.test(parts[5]))return false;
 const expected=Buffer.from(parts[5],'hex');
 const actual=await derive(password,Buffer.from(parts[4],'hex'),expected.length);
 return timingSafeEqual(actual,expected);
}
