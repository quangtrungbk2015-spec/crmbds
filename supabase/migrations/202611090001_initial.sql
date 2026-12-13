begin;

create table public.profiles (
 id uuid primary key references auth.users on delete cascade,
 full_name text not null default '', email text not null default ''
);
create function public.handle_signup() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 insert into public.profiles(id,email,full_name) values(new.id,coalesce(new.email,''),coalesce(new.raw_user_meta_data->>'full_name',''));
 return new;
end $$;
create trigger on_signup after insert on auth.users for each row execute function public.handle_signup();
insert into public.profiles(id,email,full_name) select id,coalesce(email,''),coalesce(raw_user_meta_data->>'full_name','') from auth.users on conflict do nothing;

create function public.session_ready() returns boolean language sql stable security definer set search_path = '' as $$
 select auth.uid() is not null and ((auth.jwt()->>'aal') = 'aal2' or not exists (
 select 1 from auth.mfa_factors where user_id=auth.uid() and status='verified'));
$$;
revoke all on function public.session_ready() from public;
grant execute on function public.session_ready() to authenticated;
alter table public.profiles enable row level security;
create policy self_profile on public.profiles for select to authenticated using(id=auth.uid() and public.session_ready());

create table public.notebooks (
 id uuid primary key default gen_random_uuid(), created_by_id uuid not null default auth.uid() references auth.users on delete cascade,
 created_by text not null default '', created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
 name text not null check(length(name) between 1 and 200), color text not null default 'clay'
);
create table public.notes (
 id uuid primary key default gen_random_uuid(), created_by_id uuid not null default auth.uid() references auth.users on delete cascade,
 created_by text not null default '', created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
 title text not null check(length(title) between 1 and 500), content text not null default '',
 note_type text not null default 'text' check(note_type in ('text','checklist')), items jsonb not null default '[]',
 tags text[] not null default '{}', is_pinned boolean not null default false,
 notebook_id uuid references public.notebooks on delete set null, deleted_at timestamptz,
 revisions jsonb not null default '[]', check(jsonb_typeof(items)='array'), check(jsonb_typeof(revisions)='array' and jsonb_array_length(revisions)<=20)
);
create table public.team_members (
 id uuid primary key default gen_random_uuid(), created_by_id uuid not null default auth.uid() references auth.users on delete cascade,
 created_by text not null default '', created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
 name text not null check(length(name) between 1 and 200), email text not null default '', user_id uuid references auth.users on delete set null,
 invite_code uuid not null unique default gen_random_uuid()
);
create table public.tasks (
 id uuid primary key default gen_random_uuid(), created_by_id uuid not null default auth.uid() references auth.users on delete cascade,
 created_by text not null default '', created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
 title text not null check(length(title) between 1 and 200), description text not null default '', due_date date,
 priority text not null default 'normal' check(priority in ('normal','high')),
 status text not null default 'todo' check(status in ('todo','doing','done')),
 assignee_member_id uuid references public.team_members on delete set null, assignee_user_id uuid references auth.users on delete set null,
 assignee_name text not null default ''
);
create table public.appointments (
 id uuid primary key default gen_random_uuid(), created_by_id uuid not null default auth.uid() references auth.users on delete cascade,
 created_by text not null default '', created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
 title text not null check(length(title) between 1 and 200), notes text not null default '', location text not null default '',
 start_time timestamptz not null, end_time timestamptz, remind_minutes integer not null default 10 check(remind_minutes between 0 and 10080),
 is_completed boolean not null default false,
 assignee_member_id uuid references public.team_members on delete set null, assignee_user_id uuid references auth.users on delete set null,
 assignee_name text not null default '', check(end_time is null or end_time>start_time)
);

create function public.guard_record() returns trigger language plpgsql set search_path = '' as $$
declare m public.team_members;
begin
 if current_user not in ('authenticated','anon') then new.updated_date:=now(); return new; end if;
 if tg_op='INSERT' then
  new.created_by_id:=auth.uid(); new.created_by:=coalesce(auth.jwt()->>'email',''); new.created_date:=now();
  if tg_table_name='team_members' then
   perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
   if (select count(*) from public.team_members where created_by_id=auth.uid())>=4 then raise exception 'Nhóm tối đa 5 người gồm bạn và 4 thành viên'; end if;
  end if;
 elsif new.created_by_id is distinct from old.created_by_id or new.created_date is distinct from old.created_date or new.created_by is distinct from old.created_by then
  raise exception 'Không được thay đổi người tạo';
 end if;
 if tg_op='UPDATE' and old.created_by_id<>auth.uid() then
  if tg_table_name='tasks' then
   if (to_jsonb(new)-'status'-'updated_date') is distinct from (to_jsonb(old)-'status'-'updated_date') then raise exception 'Chỉ được cập nhật trạng thái'; end if;
  elsif tg_table_name='appointments' then
   if (to_jsonb(new)-'is_completed'-'updated_date') is distinct from (to_jsonb(old)-'is_completed'-'updated_date') then raise exception 'Chỉ được cập nhật hoàn thành'; end if;
  else raise exception 'Không có quyền sửa'; end if;
 end if;
 if tg_table_name='notes' then
  if new.notebook_id is not null then
   if not exists(select 1 from public.notebooks where id=new.notebook_id and created_by_id=auth.uid()) then raise exception 'Sổ không thuộc tài khoản'; end if;
  end if;
 end if;
 if tg_table_name in ('tasks','appointments') and new.created_by_id=auth.uid() then
  if new.assignee_member_id is null then new.assignee_user_id:=null; new.assignee_name:='';
  else
   select * into m from public.team_members where id=new.assignee_member_id and created_by_id=auth.uid();
   if not found then raise exception 'Thành viên không thuộc danh sách'; end if;
   new.assignee_user_id:=m.user_id; new.assignee_name:=m.name;
  end if;
 end if;
 new.updated_date:=now(); return new;
end $$;

do $$ declare t text; begin
 foreach t in array array['notes','notebooks','team_members','tasks','appointments'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('create trigger guard_write before insert or update on public.%I for each row execute function public.guard_record()',t);
  execute format('create policy owner_insert on public.%I for insert to authenticated with check(created_by_id=auth.uid() and public.session_ready())',t);
  execute format('create policy owner_delete on public.%I for delete to authenticated using(created_by_id=auth.uid() and public.session_ready())',t);
  if t in ('tasks','appointments') then
   execute format('create policy shared_read on public.%I for select to authenticated using((created_by_id=auth.uid() or assignee_user_id=auth.uid()) and public.session_ready())',t);
   execute format('create policy shared_update on public.%I for update to authenticated using((created_by_id=auth.uid() or assignee_user_id=auth.uid()) and public.session_ready()) with check((created_by_id=auth.uid() or assignee_user_id=auth.uid()) and public.session_ready())',t);
   execute format('create index on public.%I(assignee_user_id)',t);
  else
   execute format('create policy owner_read on public.%I for select to authenticated using(created_by_id=auth.uid() and public.session_ready())',t);
   execute format('create policy owner_update on public.%I for update to authenticated using(created_by_id=auth.uid() and public.session_ready()) with check(created_by_id=auth.uid() and public.session_ready())',t);
  end if;
  execute format('create index on public.%I(created_by_id)',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
 end loop;
end $$;
grant select on public.profiles to authenticated;
-- Linked accounts can only be established by the invitation RPC, never by client updates.
revoke insert,update on public.team_members from authenticated;
grant insert(name,email),update(name,email) on public.team_members to authenticated;

create function public.accept_invitation(code uuid) returns text language plpgsql security definer set search_path = '' as $$
declare m public.team_members;
begin
 if not public.session_ready() then raise exception 'Đăng nhập và xác minh hai bước trước'; end if;
 select * into m from public.team_members where invite_code=code for update;
 if not found or (m.user_id is not null and m.user_id<>auth.uid()) then raise exception 'Lời mời không hợp lệ hoặc đã sử dụng'; end if;
 if m.email<>'' and lower(m.email)<>lower(coalesce(auth.jwt()->>'email','')) then raise exception 'Đăng nhập bằng email được mời'; end if;
 -- This definer RPC bypasses the ordinary write guard for its narrowly scoped linking operation.
 update public.team_members set user_id=auth.uid(), updated_date=now() where id=m.id;
 update public.tasks set assignee_user_id=auth.uid() where assignee_member_id=m.id;
 update public.appointments set assignee_user_id=auth.uid() where assignee_member_id=m.id;
 return m.name;
end $$;
revoke all on function public.accept_invitation(uuid) from public;
grant execute on function public.accept_invitation(uuid) to authenticated;

create function public.revoke_member_assignments() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 update public.tasks set assignee_member_id=null,assignee_user_id=null where assignee_member_id=old.id;
 update public.appointments set assignee_member_id=null,assignee_user_id=null where assignee_member_id=old.id;
 return old;
end $$;
create trigger revoke_member before delete on public.team_members for each row execute function public.revoke_member_assignments();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('note-images','note-images',false,5242880,array['image/png','image/jpeg','image/webp','image/gif']) on conflict(id) do nothing;
create policy private_image_read on storage.objects for select to authenticated using(bucket_id='note-images' and (storage.foldername(name))[1]=auth.uid()::text and public.session_ready());
create policy private_image_insert on storage.objects for insert to authenticated with check(bucket_id='note-images' and (storage.foldername(name))[1]=auth.uid()::text and public.session_ready());
create policy private_image_delete on storage.objects for delete to authenticated using(bucket_id='note-images' and (storage.foldername(name))[1]=auth.uid()::text and public.session_ready());

-- Clients also poll as a fallback, including after grants are revoked.
do $$ declare t text; begin
 foreach t in array array['notes','notebooks','team_members','tasks','appointments'] loop
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
   execute format('alter publication supabase_realtime add table public.%I',t);
  end if;
 end loop;
end $$;
commit;
