import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

test('PostgreSQL applies privacy, invitation and assignment rules', async () => {
 const db=new PGlite();
 try {
 await db.exec(`create role anon;create role authenticated;create schema auth;create schema storage;
 create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}');
 create table auth.mfa_factors(user_id uuid,status text);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.user_id',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('email',current_setting('request.email',true),'aal',current_setting('request.aal',true))$$;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);alter table storage.objects enable row level security;
 create function storage.foldername(text) returns text[] language sql immutable as $$select string_to_array($1,'/')$$;
 grant usage on schema public,auth,storage to authenticated;grant select,insert,delete on storage.objects to authenticated;
 `);
 let sql=readFileSync(new URL('../supabase/migrations/202611090001_initial.sql',import.meta.url),'utf8');
 sql=sql.slice(0,sql.indexOf('-- Clients also poll'))+'commit;'; // Realtime publication is infrastructure, not an RLS feature.
 await db.exec(sql);
 const owner='11111111-1111-4111-8111-111111111111',receiver='22222222-2222-4222-8222-222222222222',stranger='33333333-3333-4333-8333-333333333333';
 await db.query(`insert into auth.users(id,email) values($1,'a@example.test'),($2,'b@example.test'),($3,'c@example.test')`,[owner,receiver,stranger]);
 async function as(id,email){await db.exec('reset role');await db.query("select set_config('request.user_id',$1,false),set_config('request.email',$2,false),set_config('request.aal','aal1',false)",[id,email]);await db.exec('set role authenticated');}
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
