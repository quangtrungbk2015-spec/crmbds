-- Customer management for real-estate buyers/renters.
-- A customer is visible to its creator and to the single app admin; only the creator edits it.
-- Run after 202611090001_initial.sql.
-- Amended before first deployment. If an earlier draft was applied to a scratch project, drop customers/app_admins and re-run.
begin;

-- Exactly one admin account. Assign it in the SQL Editor (never from the browser):
--   insert into public.app_admins(user_id) select id from auth.users where email='admin@example.com';
-- To hand the role to someone else: delete from public.app_admins; then insert the new account.
create table public.app_admins (
 user_id uuid primary key references auth.users on delete cascade,
 singleton boolean not null default true unique check(singleton)
);
alter table public.app_admins enable row level security;
revoke all on public.app_admins from authenticated, anon;

create function public.is_app_admin() returns boolean language sql stable security definer set search_path = '' as $$
 select public.session_ready() and exists(select 1 from public.app_admins where user_id=auth.uid());
$$;
revoke all on function public.is_app_admin() from public;
grant execute on function public.is_app_admin() to authenticated;

create table public.customers (
 id uuid primary key default gen_random_uuid(), created_by_id uuid not null default auth.uid() references auth.users on delete cascade,
 created_by text not null default '', created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
 full_name text not null check(length(full_name) between 1 and 200),
 phone text not null default '' check(length(phone)<=30),
 email text not null default '' check(length(email)<=200),
 need text not null default 'mua' check(need in ('mua','thue')),
 property_type text not null default '' check(length(property_type)<=100),
 areas text not null default '' check(length(areas)<=300),
 budget_min bigint check(budget_min>=0), budget_max bigint check(budget_max>=0),
 source text not null default '' check(length(source)<=100),
 stage text not null default 'moi' check(stage in ('moi','dang_tu_van','da_xem','dam_phan','chot','that_bai')),
 notes text not null default '' check(length(notes)<=5000),
 last_contact_date date, -- maintained by the sync_contact trigger on customer_interactions
 next_contact_date date,
 temperature text not null default '' check(temperature in ('','nong','am','lanh')),
 purpose text not null default '' check(purpose in ('','o','dau_tu','cho_thue','kinh_doanh')),
 age_range text not null default '' check(age_range in ('','duoi_30','30_40','40_50','tren_50')),
 occupation text not null default '' check(length(occupation)<=100),
 family text not null default '' check(length(family)<=200),
 decision_makers text not null default '' check(length(decision_makers)<=200),
 payment_method text not null default '' check(payment_method in ('','tien_mat','vay','ket_hop')),
 timeline text not null default '' check(timeline in ('','gap','1_3_thang','3_6_thang','tren_6_thang')),
 must_haves text not null default '' check(length(must_haves)<=1000),
 deal_breakers text not null default '' check(length(deal_breakers)<=1000),
 contact_channel text not null default '' check(contact_channel in ('','goi','zalo','sms','email')),
 contact_time text not null default '' check(length(contact_time)<=100),
 approach_notes text not null default '' check(length(approach_notes)<=2000),
 gender text not null default '' check(gender in ('','nam','nu')),
 birth_date date check(birth_date is null or birth_date>='1900-01-01'),
 address text not null default '' check(length(address)<=300),
 check(budget_min is null or budget_max is null or budget_max>=budget_min)
);
alter table public.customers enable row level security;
create trigger guard_write before insert or update on public.customers for each row execute function public.guard_record();
create policy owner_insert on public.customers for insert to authenticated with check(created_by_id=auth.uid() and public.session_ready());
create policy owner_update on public.customers for update to authenticated using(created_by_id=auth.uid() and public.session_ready()) with check(created_by_id=auth.uid() and public.session_ready());
create policy owner_delete on public.customers for delete to authenticated using(created_by_id=auth.uid() and public.session_ready());
create policy owner_or_admin_read on public.customers for select to authenticated using((created_by_id=auth.uid() and public.session_ready()) or public.is_app_admin());
create index on public.customers(created_by_id);
create index on public.customers(next_contact_date);
grant select,insert,update,delete on public.customers to authenticated;

-- Vietnam has no DST; fixed +7 avoids depending on tz data.
create function public.vn_date(t timestamptz) returns date language sql immutable set search_path = '' as $$
 select ((t at time zone 'UTC') + interval '7 hours')::date $$;

alter table public.tasks add column customer_id uuid references public.customers on delete set null;
alter table public.appointments add column customer_id uuid references public.customers on delete set null;
create index on public.tasks(customer_id);
create index on public.appointments(customer_id);

-- Same guard as the initial migration, plus: a task or appointment may only link the creator's own customer.
create or replace function public.guard_record() returns trigger language plpgsql set search_path = '' as $$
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
 if tg_table_name in ('customer_interactions','customer_properties','customer_documents') then
  if tg_op='INSERT' then
   if not exists(select 1 from public.customers where id=new.customer_id and created_by_id=auth.uid()) then raise exception 'Khách hàng không thuộc tài khoản'; end if;
  elsif new.customer_id is distinct from old.customer_id then raise exception 'Không thể chuyển dữ liệu sang khách khác';
  end if;
 end if;
 if tg_table_name='customer_documents' then
  -- The stored file must live in the creator's folder for this customer, and cannot be swapped later.
  if tg_op='INSERT' and new.file_path not like auth.uid()::text||'/'||new.customer_id::text||'/%' then raise exception 'Đường dẫn tệp không hợp lệ'; end if;
  if tg_op='UPDATE' and new.file_path is distinct from old.file_path then raise exception 'Không thể đổi tệp đã tải lên'; end if;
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
  if new.customer_id is not null and (tg_op='INSERT' or new.customer_id is distinct from old.customer_id) then
   if not exists(select 1 from public.customers where id=new.customer_id and created_by_id=auth.uid()) then raise exception 'Khách hàng không thuộc tài khoản'; end if;
  end if;
 end if;
 new.updated_date:=now(); return new;
end $$;

create table public.customer_interactions (
 id uuid primary key default gen_random_uuid(), created_by_id uuid not null default auth.uid() references auth.users on delete cascade,
 created_by text not null default '', created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
 customer_id uuid not null references public.customers on delete cascade,
 kind text not null default 'goi_dien' check(kind in ('goi_dien','zalo','gap_mat','dan_xem','gui_tai_lieu','ghi_chu')),
 occurred_at timestamptz not null default now(),
 summary text not null check(length(summary) between 1 and 2000),
 outcome text not null default '' check(outcome in ('','tich_cuc','can_suy_nghi','tieu_cuc','khong_lien_lac_duoc')),
 property_ref text not null default '' check(length(property_ref)<=300),
 next_step text not null default '' check(length(next_step)<=300),
 next_contact_date date
);
alter table public.customer_interactions enable row level security;
create trigger guard_write before insert or update on public.customer_interactions for each row execute function public.guard_record();
create policy owner_insert on public.customer_interactions for insert to authenticated with check(created_by_id=auth.uid() and public.session_ready());
create policy owner_update on public.customer_interactions for update to authenticated using(created_by_id=auth.uid() and public.session_ready()) with check(created_by_id=auth.uid() and public.session_ready());
create policy owner_delete on public.customer_interactions for delete to authenticated using(created_by_id=auth.uid() and public.session_ready());
create policy owner_or_admin_read on public.customer_interactions for select to authenticated using((created_by_id=auth.uid() and public.session_ready()) or public.is_app_admin());
create index on public.customer_interactions(customer_id, occurred_at desc);
create index on public.customer_interactions(created_by_id);
grant select,insert,update,delete on public.customer_interactions to authenticated;

-- Keeps customers.last_contact_date / next_contact_date in step with the interaction log (mirrored by contactFieldsAfterChange in src/lib/customer-interactions.js).
create function public.sync_customer_contact() returns trigger language plpgsql set search_path = '' as $$
declare cid uuid; cur_next date; cur_last date; new_last date; new_next date;
begin
 if tg_op='DELETE' then cid:=old.customer_id; else cid:=new.customer_id; end if;
 select next_contact_date,last_contact_date into cur_next,cur_last from public.customers where id=cid;
 if not found then return null; end if; -- customer being deleted (cascade) or not visible
 select max(public.vn_date(i.occurred_at)) into new_last from public.customer_interactions i
  where i.customer_id=cid and i.kind<>'ghi_chu' and i.outcome<>'khong_lien_lac_duoc';
 new_next:=cur_next;
 if tg_op='INSERT' then
  if new.next_contact_date is not null then new_next:=new.next_contact_date;
  elsif new.kind<>'ghi_chu' and new.outcome<>'khong_lien_lac_duoc' and cur_next is not null and cur_next<=public.vn_date(new.occurred_at) then new_next:=null;
  end if;
 elsif tg_op='UPDATE' and new.next_contact_date is not null and new.next_contact_date is distinct from old.next_contact_date then
  new_next:=new.next_contact_date;
 end if;
 if new_last is distinct from cur_last or new_next is distinct from cur_next then
  update public.customers set last_contact_date=new_last, next_contact_date=new_next where id=cid;
 end if;
 return null;
end $$;
create trigger sync_contact after insert or update or delete on public.customer_interactions for each row execute function public.sync_customer_contact();

-- Properties tied to a customer: ones they want, viewed, own, consign to sell/let, or already traded.
create table public.customer_properties (
 id uuid primary key default gen_random_uuid(), created_by_id uuid not null default auth.uid() references auth.users on delete cascade,
 created_by text not null default '', created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
 customer_id uuid not null references public.customers on delete cascade,
 relation text not null default 'quan_tam' check(relation in ('quan_tam','da_xem','dang_so_huu','ky_gui','da_giao_dich')),
 title text not null check(length(title) between 1 and 200),
 property_type text not null default '' check(length(property_type)<=100),
 project text not null default '' check(length(project)<=200),
 address text not null default '' check(length(address)<=300),
 area_m2 numeric(10,2) check(area_m2 is null or area_m2>0),
 bedrooms smallint check(bedrooms is null or bedrooms between 0 and 50),
 price bigint check(price is null or price>=0),
 legal_status text not null default '' check(length(legal_status)<=100),
 notes text not null default '' check(length(notes)<=1000)
);
-- Files about a customer (ID papers, contracts…); the bytes live in the private customer-files bucket.
create table public.customer_documents (
 id uuid primary key default gen_random_uuid(), created_by_id uuid not null default auth.uid() references auth.users on delete cascade,
 created_by text not null default '', created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
 customer_id uuid not null references public.customers on delete cascade,
 category text not null default 'khac' check(category in ('giay_to_ca_nhan','hop_dong','phap_ly_bds','tai_chinh','khac')),
 title text not null check(length(title) between 1 and 200),
 file_path text not null check(length(file_path) between 1 and 500),
 file_name text not null default '' check(length(file_name)<=255),
 mime_type text not null default '' check(length(mime_type)<=100),
 size_bytes integer check(size_bytes is null or size_bytes between 0 and 10485760),
 notes text not null default '' check(length(notes)<=1000)
);
do $$ declare t text; begin
 foreach t in array array['customer_properties','customer_documents'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('create trigger guard_write before insert or update on public.%I for each row execute function public.guard_record()',t);
  execute format('create policy owner_insert on public.%I for insert to authenticated with check(created_by_id=auth.uid() and public.session_ready())',t);
  execute format('create policy owner_update on public.%I for update to authenticated using(created_by_id=auth.uid() and public.session_ready()) with check(created_by_id=auth.uid() and public.session_ready())',t);
  execute format('create policy owner_delete on public.%I for delete to authenticated using(created_by_id=auth.uid() and public.session_ready())',t);
  execute format('create policy owner_or_admin_read on public.%I for select to authenticated using((created_by_id=auth.uid() and public.session_ready()) or public.is_app_admin())',t);
  execute format('create index on public.%I(customer_id)',t);
  execute format('create index on public.%I(created_by_id)',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
 end loop;
end $$;

-- Private bucket for customer files: <owner id>/<customer id>/<random>.<ext>, 10 MB.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('customer-files','customer-files',false,10485760,
 array['application/pdf','image/png','image/jpeg','image/webp','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
 'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']) on conflict(id) do nothing;
create policy customer_file_read on storage.objects for select to authenticated using(bucket_id='customer-files' and (
 ((storage.foldername(name))[1]=auth.uid()::text and public.session_ready()) or public.is_app_admin()));
create policy customer_file_insert on storage.objects for insert to authenticated with check(bucket_id='customer-files'
 and (storage.foldername(name))[1]=auth.uid()::text and public.session_ready()
 and exists(select 1 from public.customers c where c.id::text=(storage.foldername(name))[2] and c.created_by_id=auth.uid()));
create policy customer_file_delete on storage.objects for delete to authenticated using(bucket_id='customer-files'
 and (storage.foldername(name))[1]=auth.uid()::text and public.session_ready());

-- Realtime publication
do $$ declare t text; begin
 foreach t in array array['customers','customer_interactions'] loop
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
   execute format('alter publication supabase_realtime add table public.%I',t);
  end if;
 end loop;
end $$;
commit;
