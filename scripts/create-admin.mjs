import { Pool } from 'pg';
import { randomUUID, randomBytes, scrypt as cb } from 'node:crypto';
import { promisify } from 'node:util';
const scrypt=promisify(cb);
const email=(process.argv[2]||'').trim().toLowerCase();
const password=process.env.ADMIN_PASSWORD||'';
if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<14||password.length>256||!process.env.DATABASE_URL){
 console.error('Uso: ADMIN_PASSWORD=<clave-segura> npm run create-admin -- correo@dominio.com (DATABASE_URL debe estar en .env.local; contraseña mínimo 14 caracteres)');
 process.exit(1);
}
const salt=randomBytes(32);const N=32768,r=8,p=1;
const hash=await scrypt(password,salt,64,{N,r,p,maxmem:128*1024*1024});
const stored=`scrypt$${N}$${r}$${p}$${salt.toString('hex')}$${hash.toString('hex')}`;
const db=new Pool({connectionString:process.env.DATABASE_URL,max:1});
const client=await db.connect();
try{
 await client.query('BEGIN');
 const id=randomUUID();
 await client.query('insert into public.admin_users(user_id) values ($1)',[id]);
 await client.query('insert into public.admin_accounts(user_id,email,password_hash) values ($1,$2,$3)',[id,email,stored]);
 await client.query('COMMIT');
 console.log(`Administrador autorizado: ${email}`);
}catch(e){await client.query('ROLLBACK');console.error('No se pudo registrar: ',e instanceof Error?e.message:String(e));process.exitCode=1;
}finally{client.release();await db.end();}
