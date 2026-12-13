import test from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from './pg-setup.mjs';

test('customer properties, documents and files follow the creator + read-only admin rule', async () => {
 const { db, as }=await createDb();
 try {
  const owner='11111111-1111-4111-8111-111111111111',admin='22222222-2222-4222-8222-222222222222',stranger='33333333-3333-4333-8333-333333333333';
  await db.query(`insert into auth.users(id,email) values($1,'a@example.test'),($2,'admin@example.test'),($3,'c@example.test')`,[owner,admin,stranger]);
  await db.query('insert into public.app_admins(user_id) values($1)',[admin]);
  await db.exec('grant update on storage.objects to authenticated');

  await as(owner,'a@example.test');
  const c=(await db.query("insert into public.customers(full_name,gender,birth_date,address) values('Chị Lan','nu','1988-05-20','12 Nguyễn Hữu Thọ, Quận 7') returning id,birth_date,address")).rows[0];
  assert.equal(c.address,'12 Nguyễn Hữu Thọ, Quận 7');
  await assert.rejects(()=>db.query("insert into public.customers(full_name,gender) values('X','khac')"),/check/);
  await assert.rejects(()=>db.query("insert into public.customers(full_name,birth_date) values('X','1800-01-01')"),/check/);

  const prop=(await db.query("insert into public.customer_properties(customer_id,relation,title,area_m2,bedrooms,price) values($1,'dang_so_huu','Căn hộ Sunrise City',75.5,2,4200000000) returning id",[c.id])).rows[0];
  await assert.rejects(()=>db.query("insert into public.customer_properties(customer_id,relation,title) values($1,'thich','X')",[c.id]),/check/);
  await assert.rejects(()=>db.query("insert into public.customer_properties(customer_id,title,area_m2) values($1,'X',0)",[c.id]),/check/);

  const path=`${owner}/${c.id}/cccd.pdf`;
  await db.query("insert into storage.objects(bucket_id,name) values('customer-files',$1)",[path]);
  const doc=(await db.query("insert into public.customer_documents(customer_id,category,title,file_path,file_name,size_bytes) values($1,'giay_to_ca_nhan','CCCD',$2,'cccd.pdf',2048) returning id",[c.id,path])).rows[0];
  // A document row cannot point at someone else's folder or another customer's folder, nor be repointed later.
  await assert.rejects(()=>db.query("insert into public.customer_documents(customer_id,title,file_path) values($1,'X',$2)",[c.id,`${stranger}/${c.id}/x.pdf`]),/Đường dẫn/);
  await assert.rejects(()=>db.query("update public.customer_documents set file_path=$1 where id=$2",[`${owner}/${c.id}/khac.pdf`,doc.id]),/Không thể đổi tệp/);
  await db.query("update public.customer_documents set title='CCCD mặt trước' where id=$1",[doc.id]);
  // Files must go in a folder named after one of the uploader's own customers.
  await assert.rejects(()=>db.query("insert into storage.objects(bucket_id,name) values('customer-files',$1)",[`${owner}/not-a-customer/x.pdf`]),/row-level security/);

  await as(stranger,'c@example.test');
  assert.equal((await db.query('select * from public.customer_properties')).rows.length,0);
  assert.equal((await db.query('select * from public.customer_documents')).rows.length,0);
  assert.equal((await db.query("select * from storage.objects where bucket_id='customer-files'")).rows.length,0);
  await assert.rejects(()=>db.query("insert into public.customer_properties(customer_id,title) values($1,'Chen ngang')",[c.id]),/Khách hàng không thuộc/);
  await assert.rejects(()=>db.query("insert into public.customer_documents(customer_id,title,file_path) values($1,'X',$2)",[c.id,`${stranger}/${c.id}/x.pdf`]),/Khách hàng không thuộc/);
  await assert.rejects(()=>db.query("insert into storage.objects(bucket_id,name) values('customer-files',$1)",[`${stranger}/${c.id}/x.pdf`]),/row-level security/);
  assert.equal((await db.query('delete from public.customer_documents where id=$1',[doc.id])).affectedRows,0);

  await as(admin,'admin@example.test');
  assert.equal((await db.query('select * from public.customer_properties')).rows.length,1);
  assert.equal((await db.query('select * from public.customer_documents')).rows.length,1);
  assert.equal((await db.query("select * from storage.objects where bucket_id='customer-files'")).rows.length,1);
  assert.equal((await db.query("update public.customer_properties set title='Đổi' where id=$1",[prop.id])).affectedRows,0);
  assert.equal((await db.query('delete from public.customer_documents where id=$1',[doc.id])).affectedRows,0);
  assert.equal((await db.query("delete from storage.objects where name=$1",[path])).affectedRows,0);
  await assert.rejects(()=>db.query("insert into public.customer_properties(customer_id,title) values($1,'Admin thêm')",[c.id]),/Khách hàng không thuộc/);
  // Admin access to files also waits for two-step verification when TOTP is enabled.
  await db.exec('reset role');await db.query("insert into auth.mfa_factors values($1,'verified')",[admin]);
  await as(admin,'admin@example.test');assert.equal((await db.query("select * from storage.objects where bucket_id='customer-files'")).rows.length,0);

  await as(owner,'a@example.test');
  await db.query('delete from public.customers where id=$1',[c.id]);
  await db.exec('reset role');
  assert.equal(Number((await db.query('select count(*) n from public.customer_properties')).rows[0].n),0);
  assert.equal(Number((await db.query('select count(*) n from public.customer_documents')).rows[0].n),0);
 } finally {await db.close();}
});
