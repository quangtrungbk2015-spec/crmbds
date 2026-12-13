import test from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from './pg-setup.mjs';

test('customers are visible only to their creator and the single admin', async () => {
 const { db, as }=await createDb();
 try {
  const owner='11111111-1111-4111-8111-111111111111',admin='22222222-2222-4222-8222-222222222222',stranger='33333333-3333-4333-8333-333333333333',second='44444444-4444-4444-8444-444444444444';
  await db.query(`insert into auth.users(id,email) values($1,'a@example.test'),($2,'admin@example.test'),($3,'c@example.test'),($4,'d@example.test')`,[owner,admin,stranger,second]);
  await db.query('insert into public.app_admins(user_id) values($1)',[admin]);
  await assert.rejects(()=>db.query('insert into public.app_admins(user_id) values($1)',[second]),/unique|duplicate/);

  await as(owner,'a@example.test');
  const customer=(await db.query("insert into public.customers(full_name,phone,need,budget_min,budget_max) values('Chị Lan','0900000000','mua',3000000000,5000000000) returning id,created_by")).rows[0];
  assert.equal(customer.created_by,'a@example.test');
  await assert.rejects(()=>db.query("insert into public.customers(full_name,budget_min,budget_max) values('Sai',5,1)"),/check/);
  await assert.rejects(()=>db.query("insert into public.customers(full_name,stage) values('Sai','vip')"),/check/);
  const task=(await db.query('insert into public.tasks(title,customer_id) values($1,$2) returning id',['Gọi lại',customer.id])).rows[0];
  await db.query("insert into public.appointments(title,start_time,customer_id) values('Dẫn xem nhà',now(),$1)",[customer.id]);

  // Nobody can promote themselves to admin from the browser role.
  await assert.rejects(()=>db.query('insert into public.app_admins(user_id) values($1)',[owner]),/permission denied/);
  await assert.rejects(()=>db.query('select * from public.app_admins'),/permission denied/);
  assert.equal((await db.query('select public.is_app_admin() as v')).rows[0].v,false);

  await as(stranger,'c@example.test');
  assert.equal((await db.query('select * from public.customers')).rows.length,0);
  await assert.rejects(()=>db.query('insert into public.tasks(title,customer_id) values($1,$2)',['Mượn khách',customer.id]),/Khách hàng không thuộc/);
  await assert.rejects(()=>db.query('select * from public.app_admins'),/permission denied/);

  await as(admin,'admin@example.test');
  assert.equal((await db.query('select public.is_app_admin() as v')).rows[0].v,true);
  assert.equal((await db.query('select * from public.customers')).rows.length,1);
  // The admin reads but cannot edit, delete or link another user's customer.
  assert.equal((await db.query("update public.customers set full_name='Đổi' where id=$1",[customer.id])).affectedRows,0);
  assert.equal((await db.query('delete from public.customers where id=$1',[customer.id])).affectedRows,0);
  await assert.rejects(()=>db.query('insert into public.tasks(title,customer_id) values($1,$2)',['Mượn khách',customer.id]),/Khách hàng không thuộc/);

  // An admin with verified TOTP must reach aal2 before reading other people's customers.
  await db.exec('reset role');await db.query("insert into auth.mfa_factors values($1,'verified')",[admin]);
  await as(admin,'admin@example.test');assert.equal((await db.query('select * from public.customers')).rows.length,0);
  await as(admin,'admin@example.test','aal2');assert.equal((await db.query('select * from public.customers')).rows.length,1);

  await as(owner,'a@example.test');
  const portrait=(await db.query('select temperature,purpose,age_range,payment_method,timeline,contact_channel,occupation,approach_notes from public.customers where id=$1',[customer.id])).rows[0];
  assert.ok(Object.values(portrait).every(v=>v===''));
  await db.query("update public.customers set stage='da_xem',temperature='nong',purpose='o' where id=$1",[customer.id]);
  assert.equal((await db.query('select temperature from public.customers where id=$1',[customer.id])).rows[0].temperature,'nong');
  await db.query('delete from public.customers where id=$1',[customer.id]);
  assert.equal((await db.query('select customer_id from public.tasks where id=$1',[task.id])).rows[0].customer_id,null);
 } finally {await db.close();}
});
