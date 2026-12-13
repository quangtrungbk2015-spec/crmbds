import test from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from './pg-setup.mjs';

const owner='11111111-1111-4111-8111-111111111111',admin='22222222-2222-4222-8222-222222222222',stranger='33333333-3333-4333-8333-333333333333';

test('interactions keep the customer contact dates in step and obey ownership rules', async () => {
 const { db, as }=await createDb();
 try {
  await db.query(`insert into auth.users(id,email) values($1,'a@example.test'),($2,'admin@example.test'),($3,'c@example.test')`,[owner,admin,stranger]);
  await db.query('insert into public.app_admins(user_id) values($1)',[admin]);

  await as(owner,'a@example.test');
  const C=(await db.query("insert into public.customers(full_name,next_contact_date) values('Chị Lan','2026-12-12') returning id")).rows[0].id;
  const other=(await db.query("insert into public.customers(full_name) values('Anh Minh') returning id")).rows[0].id;
  const state=async()=>(await db.query('select last_contact_date::text as last,next_contact_date::text as next from public.customers where id=$1',[C])).rows[0];
  const log=async(kind,at,extra={})=>(await db.query(
   'insert into public.customer_interactions(customer_id,kind,occurred_at,summary,outcome,next_contact_date) values($1,$2,$3,$4,$5,$6) returning id',
   [C,kind,at,extra.summary||'Nội dung',extra.outcome||'',extra.next||null])).rows[0].id;
  const setNext=value=>db.query('update public.customers set next_contact_date=$2 where id=$1',[C,value]);

  // 03:00Z is 10:00 in Vietnam, still 12 Dec; the follow-up due that day is cleared.
  const first=await log('goi_dien','2026-12-12T03:00:00Z');
  assert.deepEqual(await state(),{last:'2026-12-12',next:null});
  await db.query('delete from public.customer_interactions where id=$1',[first]);
  assert.deepEqual(await state(),{last:null,next:null});
  // 18:00Z is already 13 Dec in Vietnam.
  await setNext('2026-12-12');
  const second=await log('goi_dien','2026-12-12T18:00:00Z');
  assert.deepEqual(await state(),{last:'2026-12-13',next:null});

  // Notes never count as contact; an explicit follow-up date always wins.
  await setNext('2026-12-20');
  await log('ghi_chu','2026-12-14T00:00:00Z');
  assert.deepEqual(await state(),{last:'2026-12-13',next:'2026-12-20'});
  await log('ghi_chu','2026-12-14T01:00:00Z',{next:'2026-12-25'});
  assert.deepEqual(await state(),{last:'2026-12-13',next:'2026-12-25'});
  // An attempt that did not reach the customer changes nothing.
  await log('goi_dien','2026-12-30T00:00:00Z',{outcome:'khong_lien_lac_duoc'});
  assert.deepEqual(await state(),{last:'2026-12-13',next:'2026-12-25'});
  // Contact before a future follow-up keeps it.
  const third=await log('goi_dien','2026-12-15T00:00:00Z');
  assert.deepEqual(await state(),{last:'2026-12-15',next:'2026-12-25'});

  // Updates recompute the last contact; a changed follow-up date is written back.
  await db.query("update public.customer_interactions set occurred_at='2026-12-10T00:00:00Z' where id=$1",[third]);
  assert.deepEqual(await state(),{last:'2026-12-13',next:'2026-12-25'});
  await db.query("update public.customer_interactions set next_contact_date='2026-12-18' where id=$1",[third]);
  assert.deepEqual(await state(),{last:'2026-12-13',next:'2026-12-18'});
  await db.query('delete from public.customer_interactions where id=$1',[second]);
  assert.deepEqual(await state(),{last:'2026-12-10',next:'2026-12-18'});
  await db.query('delete from public.customer_interactions where customer_id=$1',[C]);
  assert.deepEqual(await state(),{last:null,next:'2026-12-18'});

  // Constraints.
  const insert=(kind,summary,outcome='')=>db.query('insert into public.customer_interactions(customer_id,kind,summary,outcome) values($1,$2,$3,$4)',[C,kind,summary,outcome]);
  await assert.rejects(()=>insert('sms','x'),/check/);
  await assert.rejects(()=>insert('goi_dien',''),/check/);
  await assert.rejects(()=>insert('goi_dien','x'.repeat(2001)),/check/);
  await assert.rejects(()=>insert('goi_dien','x','x'),/check/);
  await assert.rejects(()=>db.query("insert into public.customers(full_name,temperature) values('Sai','vip')"),/check/);
  await assert.rejects(()=>db.query("insert into public.customers(full_name,purpose) values('Sai','x')"),/check/);
  await assert.rejects(()=>db.query('insert into public.customers(full_name,must_haves) values($1,$2)',['Sai','x'.repeat(1001)]),/check/);
  const portrait=(await db.query('select temperature,purpose,approach_notes from public.customers where id=$1',[C])).rows[0];
  assert.deepEqual(portrait,{temperature:'',purpose:'',approach_notes:''});
  await db.query("update public.customers set temperature='nong',purpose='o' where id=$1",[C]);

  // Ownership cannot be forged or moved.
  const mine=(await db.query("insert into public.customer_interactions(customer_id,summary,created_by_id) values($1,'Nội dung',$2) returning id,created_by_id",[C,stranger])).rows[0];
  assert.equal(mine.created_by_id,owner);
  await assert.rejects(()=>db.query('update public.customer_interactions set customer_id=$1 where id=$2',[other,mine.id]),/Không thể chuyển/);

  await as(stranger,'c@example.test');
  const S=(await db.query("insert into public.customers(full_name) values('Khách của người khác') returning id")).rows[0].id;
  await as(stranger,'c@example.test');
  assert.equal((await db.query('select * from public.customer_interactions')).rows.length,0);
  await assert.rejects(()=>db.query("insert into public.customer_interactions(customer_id,summary) values($1,'x')",[C]),/Khách hàng không thuộc/);
  assert.equal((await db.query("update public.customer_interactions set summary='Đổi' where id=$1",[mine.id])).affectedRows,0);
  assert.equal((await db.query('delete from public.customer_interactions where id=$1',[mine.id])).affectedRows,0);
  await as(owner,'a@example.test');
  await assert.rejects(()=>db.query("insert into public.customer_interactions(customer_id,summary) values($1,'x')",[S]),/Khách hàng không thuộc/);

  await as(admin,'admin@example.test');
  assert.equal((await db.query('select * from public.customer_interactions where customer_id=$1',[C])).rows.length,1);
  assert.equal((await db.query("update public.customer_interactions set summary='Đổi' where id=$1",[mine.id])).affectedRows,0);
  assert.equal((await db.query('delete from public.customer_interactions where id=$1',[mine.id])).affectedRows,0);
  await assert.rejects(()=>db.query("insert into public.customer_interactions(customer_id,summary) values($1,'x')",[C]),/Khách hàng không thuộc/);
  await db.exec('reset role');await db.query("insert into auth.mfa_factors values($1,'verified')",[admin]);
  await as(admin,'admin@example.test');assert.equal((await db.query('select * from public.customer_interactions')).rows.length,0);
  await as(admin,'admin@example.test','aal2');assert.equal((await db.query('select * from public.customer_interactions where customer_id=$1',[C])).rows.length,1);

  // Deleting a customer removes its interactions without tripping the sync trigger.
  await as(owner,'a@example.test');
  await db.query('delete from public.customers where id=$1',[C]);
  await db.exec('reset role');
  assert.equal((await db.query('select count(*)::int as n from public.customer_interactions where customer_id=$1',[C])).rows[0].n,0);
 } finally {await db.close();}
});
