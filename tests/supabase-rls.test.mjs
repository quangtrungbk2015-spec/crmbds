import test from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from './pg-setup.mjs';

test('PostgreSQL applies privacy, invitation and assignment rules', async () => {
 const { db, as }=await createDb();
 try {
 const owner='11111111-1111-4111-8111-111111111111',receiver='22222222-2222-4222-8222-222222222222',stranger='33333333-3333-4333-8333-333333333333';
 await db.query(`insert into auth.users(id,email) values($1,'a@example.test'),($2,'b@example.test'),($3,'c@example.test')`,[owner,receiver,stranger]);
 await as(owner,'a@example.test');
 const note=(await db.query("insert into public.notes(title) values('Private') returning id")).rows[0];
 const member=(await db.query("insert into public.team_members(name,email) values('B','b@example.test') returning id,invite_code")).rows[0];
 const task=(await db.query("insert into public.tasks(title,assignee_member_id) values('Shared',$1) returning id",[member.id])).rows[0];
 await assert.rejects(()=>db.query("update public.team_members set user_id=$1 where id=$2",[stranger,member.id]),/permission denied/);
 await as(stranger,'c@example.test');
 assert.equal((await db.query('select * from public.notes')).rows.length,0);
 assert.equal((await db.query('select * from public.tasks')).rows.length,0);
 await assert.rejects(()=>db.query('select public.accept_invitation($1)',[member.invite_code]),/email/);
 await as(receiver,'b@example.test');
 await db.query('select public.accept_invitation($1)',[member.invite_code]);
 assert.equal((await db.query('select * from public.tasks')).rows.length,1);
 await db.query("update public.tasks set status='done' where id=$1",[task.id]);
 await assert.rejects(()=>db.query("update public.tasks set title='Hijack' where id=$1",[task.id]),/trạng thái/);
 await assert.rejects(()=>db.query("insert into storage.objects(bucket_id,name) values('note-images',$1)",[owner+'/secret.png']),/row-level security/);
 await db.query("insert into storage.objects(bucket_id,name) values('note-images',$1)",[receiver+'/own.png']);
 await as(owner,'a@example.test');
 await db.query('delete from public.team_members where id=$1',[member.id]);
 await as(receiver,'b@example.test');assert.equal((await db.query('select * from public.tasks')).rows.length,0);
 await db.exec('reset role');await db.query("insert into auth.mfa_factors values($1,'verified')",[owner]);
 await as(owner,'a@example.test');assert.equal((await db.query('select * from public.notes')).rows.length,0);
 await db.query("select set_config('request.aal','aal2',false)");assert.equal((await db.query('select * from public.notes where id=$1',[note.id])).rows.length,1);
 } finally {await db.close();}
});
