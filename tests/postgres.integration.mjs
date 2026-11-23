import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID, createHash } from 'node:crypto';
import { Pool } from 'pg';

const connectionString=process.env.DATABASE_URL;
test('PostgreSQL: migración, reservas concurrentes y revisión administrativa', { skip:!connectionString }, async()=>{
 const pool=new Pool({connectionString,max:4});
 try{
  const sql=readFileSync(new URL('../db/migrations/001_initial.sql',import.meta.url),'utf8');
  await pool.query(sql);
  const admin=randomUUID();
  await pool.query('insert into public.admin_users(user_id) values($1)',[admin]);
  await pool.query("update public.club_settings set holder='Club CADB',bank_name='Banco',cbu=$1,alias='club.cadb' where id=1",['0'.repeat(22)]);
  const created=await pool.query("insert into public.raffles(slug,title,summary,description,prize,price_cents,ticket_count,permit_ref) values('test-cadb','Prueba','Resumen','Descripción','Premio',100000,10,'TRAMITE-TEST') returning id");
  const id=created.rows[0].id;
  await pool.query("update public.raffles set status='published' where id=$1",[id]);
  const count=await pool.query('select count(*)::int as n from public.tickets where raffle_id=$1',[id]);
  assert.equal(count.rows[0].n,10);
  const reserve=async(name,email,number)=>{
    const hash=createHash('sha256').update(randomUUID()).digest('hex');
    const result=await pool.query('select public.reserve_tickets($1::uuid,$2::integer[],$3,$4,$5,$6) as id',[id,[number],name,email,'2901000000',hash]);
    return result.rows[0].id;
  };
  const raced=await Promise.allSettled([reserve('Persona 1','uno@ejemplo.com',1),reserve('Persona 2','dos@ejemplo.com',1)]);
  assert.equal(raced.filter(r=>r.status==='fulfilled').length,1,'Solo una de dos reservas debe ganar');
  assert.equal(raced.filter(r=>r.status==='rejected').length,1,'La segunda debe ser rechazada');
  const winner=raced.find(r=>r.status==='fulfilled').value;
  const reserved=await pool.query("select count(*)::int as n from public.tickets where raffle_id=$1 and number=1 and status='reserved'",[id]);
  assert.equal(reserved.rows[0].n,1);
  await pool.query('select public.review_reservation($1::uuid,$2,$3,$4)',[winner,'confirm','TRANSFER-TEST-001',admin]);
  const sold=await pool.query('select status,bank_snapshot from public.reservations where id=$1',[winner]);
  assert.equal(sold.rows[0].status,'confirmed');
  assert.equal(sold.rows[0].bank_snapshot.cbu,'0'.repeat(22));
  await assert.rejects(()=>pool.query('select public.review_reservation($1::uuid,$2,$3,$4)',[winner,'confirm','TRANSFER-TEST-002',admin]));
  const another=await reserve('Persona 3','tres@ejemplo.com',2);
  await pool.query('select public.review_reservation($1::uuid,$2,$3,$4)',[another,'reject','',admin]);
  const free=await pool.query('select status,reservation_id from public.tickets where raffle_id=$1 and number=2',[id]);
  assert.equal(free.rows[0].status,'available');assert.equal(free.rows[0].reservation_id,null);
 }finally{await pool.end()}
});
