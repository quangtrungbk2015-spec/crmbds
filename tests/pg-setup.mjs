import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const MIGRATIONS = ['202611090001_initial.sql', '202612130001_customers.sql'];

// A PostgreSQL with the Supabase auth/storage pieces the migrations rely on, and every migration applied.
export async function createDb() {
 const db=new PGlite();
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
 for (const file of MIGRATIONS) {
  let sql=readFileSync(new URL('../supabase/migrations/'+file,import.meta.url),'utf8');
  // Realtime publication is infrastructure, not an RLS feature.
  const cut=sql.search(/-- (Clients also poll|Realtime publication)/);
  if (cut>=0) sql=sql.slice(0,cut)+'commit;';
  await db.exec(sql);
 }
 async function as(id,email,aal='aal1'){await db.exec('reset role');await db.query("select set_config('request.user_id',$1,false),set_config('request.email',$2,false),set_config('request.aal',$3,false)",[id,email,aal]);await db.exec('set role authenticated');}
 return { db, as };
}
