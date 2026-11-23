import "server-only";
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
const scrypt=promisify(scryptCb);
const N=32768,r=8,p=1;
export async function hashPassword(password:string):Promise<string>{
 const salt=randomBytes(32);
 const hash=await scrypt(password,salt,64,{N,r,p,maxmem:128*1024*1024}) as Buffer;
 return `scrypt$${N}$${r}$${p}$${salt.toString('hex')}$${hash.toString('hex')}`;
}
export async function verifyPassword(password:string,stored:string):Promise<boolean>{
 const parts=stored.split('$');if(parts.length!==6||parts[0]!=='scrypt')return false;
 const [n,rv,pv]=parts.slice(1,4).map(Number);
 if(n!==N||rv!==r||pv!==p||!/^[a-f0-9]{64}$/.test(parts[4])||!/^[a-f0-9]{128}$/.test(parts[5]))return false;
 const expected=Buffer.from(parts[5],'hex');
 const actual=await scrypt(password,Buffer.from(parts[4],'hex'),expected.length,{N:n,r:rv,p:pv,maxmem:128*1024*1024}) as Buffer;
 return timingSafeEqual(actual,expected);
}
