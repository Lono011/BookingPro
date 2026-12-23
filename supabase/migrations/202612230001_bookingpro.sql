-- BookingPro single-business schema. Server-only RPCs; no anon PII access.
create extension if not exists btree_gist;
create table public.businesses (
 id uuid primary key default gen_random_uuid(), slug text not null unique, name text not null, description text not null default '', phone text not null default '', address text not null default '',
 timezone text not null default 'Asia/Yekaterinburg', currency char(3) not null default 'RUB', accent_color text not null default '#6558F5' check (accent_color ~ '^#[0-9A-Fa-f]{6}$'), logo_url text,
 booking_min_lead_minutes integer not null default 60 check (booking_min_lead_minutes between 0 and 10080), booking_max_days integer not null default 30 check (booking_max_days between 1 and 365), slot_minutes integer not null default 15 check (slot_minutes between 5 and 120), cancel_hours integer not null default 2 check (cancel_hours between 0 and 720), reminders_enabled boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.services (
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses on delete restrict, name text not null, description text not null default '', duration_minutes integer not null check (duration_minutes between 5 and 720), buffer_minutes integer not null default 0 check (buffer_minutes between 0 and 240), price_amount numeric(12,2) not null check (price_amount>=0), active boolean not null default true, sort_order integer not null default 0, created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(id,business_id)
);
create table public.staff (
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses on delete restrict, name text not null,title text not null default '', bio text not null default '', avatar_url text, active boolean not null default true, sort_order integer not null default 0,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(id,business_id)
);
create table public.staff_services (business_id uuid not null,staff_id uuid not null,service_id uuid not null,primary key(staff_id,service_id), foreign key(staff_id,business_id) references public.staff(id,business_id) on delete cascade,foreign key(service_id,business_id) references public.services(id,business_id) on delete restrict);
create table public.working_hours (id uuid primary key default gen_random_uuid(),staff_id uuid not null references public.staff on delete cascade,weekday integer not null check (weekday between 0 and 6),start_local time not null,end_local time not null,check(start_local<end_local),unique(staff_id,weekday,start_local));
create table public.time_off (id uuid primary key default gen_random_uuid(),staff_id uuid not null references public.staff on delete cascade,starts_at timestamptz not null,ends_at timestamptz not null,reason text,check(starts_at<ends_at));
create table public.profiles (user_id uuid primary key references auth.users on delete cascade,business_id uuid not null references public.businesses on delete restrict,role text not null check(role in ('admin','staff')),display_name text not null,staff_id uuid,created_at timestamptz not null default now(),foreign key(staff_id,business_id) references public.staff(id,business_id));
create table public.customers (id uuid primary key default gen_random_uuid(),business_id uuid not null references public.businesses on delete restrict,name text not null,phone_normalized text not null,email text,consent_at timestamptz not null,created_at timestamptz not null default now(),unique(business_id,phone_normalized),unique(id,business_id));
create table public.bookings (
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.businesses on delete restrict,customer_id uuid not null,service_id uuid not null,staff_id uuid not null,
 starts_at timestamptz not null,ends_at timestamptz not null,occupied_until timestamptz not null, status text not null default 'confirmed' check(status in ('confirmed','completed','cancelled','no-show')),price_snapshot numeric(12,2) not null check(price_snapshot>=0),service_name_snapshot text not null,staff_name_snapshot text not null,customer_name_snapshot text not null,source text not null default 'web',client_note text not null default '',telegram_chat_id text,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 foreign key(customer_id,business_id) references public.customers(id,business_id) on delete restrict,foreign key(service_id,business_id) references public.services(id,business_id) on delete restrict,foreign key(staff_id,business_id) references public.staff(id,business_id) on delete restrict,
 check(starts_at<ends_at and ends_at<=occupied_until),exclude using gist(staff_id with =,tstzrange(starts_at,occupied_until,'[)') with &&) where (status in ('confirmed','completed'))
);
create table public.telegram_link_tokens (id uuid primary key default gen_random_uuid(),booking_id uuid not null references public.bookings on delete cascade,token_hash text not null unique,expires_at timestamptz not null,used_at timestamptz,created_at timestamptz not null default now());
create table public.telegram_processed_updates (business_id uuid not null references public.businesses on delete cascade,update_id bigint not null,processed_at timestamptz not null default now(),primary key(business_id,update_id));
create table public.notification_jobs (id uuid primary key default gen_random_uuid(),booking_id uuid not null references public.bookings on delete cascade,type text not null check(type in ('confirmation','reminder24','reminder2','cancellation','admin_new','admin_cancel')),chat_id text not null,channel text not null default 'telegram',due_at timestamptz not null,status text not null default 'pending' check(status in ('pending','processing','sent','failed')),attempts int not null default 0,sent_at timestamptz,claimed_at timestamptz,last_error text,created_at timestamptz not null default now(),unique(booking_id,type));
create table public.rate_limits (business_id uuid not null references public.businesses on delete cascade,key_hash text not null,count integer not null,until_at timestamptz not null,primary key(business_id,key_hash));
create index bookings_business_start on public.bookings(business_id,starts_at desc);
create index bookings_staff_start on public.bookings(staff_id,starts_at);
create index bookings_business_status on public.bookings(business_id,status);
create index customers_business on public.customers(business_id);
create index staff_business on public.staff(business_id);
create index services_business on public.services(business_id);
create index jobs_due on public.notification_jobs(status,due_at);
-- Default deny. A user can only read their own profile; server checks profile role and business ID before privileged functions.
do $$ declare t text; begin foreach t in array array['businesses','services','staff','staff_services','working_hours','time_off','profiles','customers','bookings','telegram_link_tokens','telegram_processed_updates','notification_jobs','rate_limits'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from anon, authenticated',t); end loop; end $$;
grant select on public.profiles to authenticated;
create policy profile_self on public.profiles for select to authenticated using(user_id=auth.uid());

create function public.bp_booking_json(p public.bookings) returns jsonb language sql stable set search_path=public,pg_catalog as $$
 select jsonb_build_object('id',p.id,'serviceId',p.service_id,'staffId',p.staff_id,'serviceName',p.service_name_snapshot,'staffName',p.staff_name_snapshot,'customerName',p.customer_name_snapshot,'phone',c.phone_normalized,'note',p.client_note,'date',to_char(p.starts_at at time zone b.timezone,'YYYY-MM-DD'),'time',to_char(p.starts_at at time zone b.timezone,'HH24:MI'),'startsAt',to_char(p.starts_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'endsAt',to_char(p.ends_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'occupiedUntil',to_char(p.occupied_until at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'price',p.price_snapshot,'status',p.status,'customerId',p.customer_id,'telegramChatId',p.telegram_chat_id) from public.businesses b join public.customers c on c.id=p.customer_id where b.id=p.business_id;
$$;
create function public.bp_read(p_business_id uuid,p_include_bookings boolean default true) returns jsonb language sql stable set search_path=public,pg_catalog as $$
 select jsonb_build_object(
 'business',jsonb_build_object('id',b.id,'name',b.name,'description',b.description,'phone',b.phone,'address',b.address,'timezone',b.timezone,'currency',trim(b.currency),'accentColor',b.accent_color,'logoUrl',coalesce(b.logo_url,''),'leadMinutes',b.booking_min_lead_minutes,'maxDays',b.booking_max_days,'slotMinutes',b.slot_minutes,'cancelHours',b.cancel_hours,'remindersEnabled',b.reminders_enabled),
 'services',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'description',s.description,'price',s.price_amount,'duration',s.duration_minutes,'buffer',s.buffer_minutes,'active',s.active,'sortOrder',s.sort_order) order by s.sort_order) from public.services s where s.business_id=b.id),'[]'::jsonb),
 'staff',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'title',s.title,'bio',s.bio,'active',s.active,'avatarUrl',coalesce(s.avatar_url,''),'sortOrder',s.sort_order,'serviceIds',coalesce((select jsonb_agg(ss.service_id) from public.staff_services ss where ss.staff_id=s.id),'[]'::jsonb),'hours',coalesce((select jsonb_agg(jsonb_build_object('weekday',h.weekday,'start',to_char(h.start_local,'HH24:MI'),'end',to_char(h.end_local,'HH24:MI')) order by h.weekday,h.start_local) from public.working_hours h where h.staff_id=s.id),'[]'::jsonb),'timeOff',coalesce((select jsonb_agg(jsonb_build_object('start',t.starts_at,'end',t.ends_at,'reason',coalesce(t.reason,''))) from public.time_off t where t.staff_id=s.id),'[]'::jsonb)) order by s.sort_order) from public.staff s where s.business_id=b.id),'[]'::jsonb),
 'bookings',case when p_include_bookings then coalesce((select jsonb_agg(public.bp_booking_json(bk) order by bk.starts_at desc) from public.bookings bk where bk.business_id=b.id),'[]'::jsonb) else '[]'::jsonb end,
 'links','[]'::jsonb,'jobs','[]'::jsonb,'updates','[]'::jsonb,'limits','{}'::jsonb) from public.businesses b where b.id=p_business_id;
$$;
-- Final transactional availability check uses authoritative service, assignment, schedule and time-off data.
create function public.bp_check_slot(p_business_id uuid,p_staff_id uuid,p_service_id uuid,p_start timestamptz,p_occupied timestamptz,p_exclude uuid default null) returns void language plpgsql set search_path=public,pg_catalog as $$
 declare b public.businesses; wall_start timestamp;wall_end timestamp;
 begin
 select * into strict b from public.businesses where id=p_business_id;
 wall_start:=p_start at time zone b.timezone;wall_end:=p_occupied at time zone b.timezone;
 if p_start < now()+make_interval(mins=>b.booking_min_lead_minutes) or wall_start::date>(now() at time zone b.timezone)::date+b.booking_max_days or wall_end::date<>wall_start::date then raise exception 'slot_overlap';end if;
 if not exists(select 1 from public.staff s join public.staff_services ss on ss.staff_id=s.id join public.services se on se.id=ss.service_id where s.id=p_staff_id and s.business_id=p_business_id and s.active and se.id=p_service_id and se.active) then raise exception 'slot_overlap';end if;
 if not exists(select 1 from public.working_hours h where h.staff_id=p_staff_id and h.weekday=extract(dow from wall_start) and wall_start::time>=h.start_local and wall_end::time<=h.end_local and wall_end::time>=h.start_local and not exists(select 1 from generate_series(p_start,p_occupied-interval '1 minute',interval '1 minute') m where (m at time zone b.timezone)::date<>wall_start::date or (m at time zone b.timezone)::time<h.start_local or (m at time zone b.timezone)::time>=h.end_local) and mod((extract(epoch from(wall_start::time-h.start_local))/60)::int,b.slot_minutes)=0) then raise exception 'slot_overlap';end if;
 if exists(select 1 from public.time_off t where t.staff_id=p_staff_id and tstzrange(t.starts_at,t.ends_at,'[)')&&tstzrange(p_start,p_occupied,'[)')) then raise exception 'slot_overlap';end if;
 if exists(select 1 from public.bookings bk where bk.staff_id=p_staff_id and bk.status in ('confirmed','completed') and (p_exclude is null or bk.id<>p_exclude) and tstzrange(bk.starts_at,bk.occupied_until,'[)')&&tstzrange(p_start,p_occupied,'[)')) then raise exception 'slot_overlap';end if;
 end;
$$;
create function public.bp_queue(p_booking_id uuid,p_type text,p_chat text,p_due timestamptz) returns void language sql set search_path=public,pg_catalog as $$
 insert into public.notification_jobs(booking_id,type,chat_id,due_at) select p_booking_id,p_type,p_chat,p_due where coalesce(p_chat,'')<>'' on conflict(booking_id,type) do nothing;
$$;
create function public.bp_write(p_business_id uuid,p_operation text,p_payload jsonb) returns jsonb language plpgsql set search_path=public,pg_catalog as $$
 declare b public.businesses; bk public.bookings; s public.services; st public.staff; item jsonb; p jsonb; v_id uuid; customer uuid; v_start timestamptz; v_end timestamptz; v_occ timestamptz; v_until timestamptz; v_chat text; v_count integer; v_n integer; v_result jsonb;
 begin
 -- Serialize mutations within the business. The exclusion constraint remains a database-level backstop.
 perform pg_advisory_xact_lock(hashtextextended(p_business_id::text,0));
 select * into strict b from public.businesses where id=p_business_id;
 case p_operation
 when 'create_booking' then
   p:=p_payload->'booking';select * into strict s from public.services where id=(p->>'serviceId')::uuid and business_id=p_business_id and active;
   select * into strict st from public.staff where id=(p->>'staffId')::uuid and business_id=p_business_id and active;
   v_start:=(p->>'startsAt')::timestamptz;v_end:=v_start+make_interval(mins=>s.duration_minutes);v_occ:=v_end+make_interval(mins=>s.buffer_minutes);
   perform public.bp_check_slot(p_business_id,st.id,s.id,v_start,v_occ,null);
   insert into public.customers(id,business_id,name,phone_normalized,consent_at) values ((p->>'customerId')::uuid,p_business_id,p->>'customerName',p->>'phone',now()) on conflict(business_id,phone_normalized) do update set name=excluded.name,consent_at=excluded.consent_at returning id into customer;
   insert into public.bookings(id,business_id,customer_id,service_id,staff_id,starts_at,ends_at,occupied_until,price_snapshot,service_name_snapshot,staff_name_snapshot,customer_name_snapshot,client_note) values((p->>'id')::uuid,p_business_id,customer,s.id,st.id,v_start,v_end,v_occ,s.price_amount,s.name,st.name,p->>'customerName',coalesce(p->>'note','')) returning * into bk;
   insert into public.telegram_link_tokens(booking_id,token_hash,expires_at) values(bk.id,p_payload->'link'->>'hash',to_timestamp((p_payload->'link'->>'expiresAt')::double precision/1000));
   perform public.bp_queue(bk.id,'admin_new',p_payload->>'adminChat',now());return public.bp_booking_json(bk);
 when 'save_service' then
   p:=p_payload;v_id:=(p->>'id')::uuid;
   if exists(select 1 from public.services where id=v_id and business_id<>p_business_id) then raise exception 'not_found';end if;
   insert into public.services(id,business_id,name,description,duration_minutes,buffer_minutes,price_amount,active,sort_order) values(v_id,p_business_id,p->>'name',p->>'description',(p->>'duration')::int,(p->>'buffer')::int,(p->>'price')::numeric,(p->>'active')::boolean,(p->>'sortOrder')::int)
   on conflict(id) do update set name=excluded.name,description=excluded.description,duration_minutes=excluded.duration_minutes,buffer_minutes=excluded.buffer_minutes,price_amount=excluded.price_amount,active=excluded.active,sort_order=excluded.sort_order,updated_at=now();return p;
 when 'save_staff' then
   p:=p_payload;v_id:=(p->>'id')::uuid;
   if exists(select 1 from public.staff where id=v_id and business_id<>p_business_id) then raise exception 'not_found';end if;
   insert into public.staff(id,business_id,name,title,bio,avatar_url,active,sort_order) values(v_id,p_business_id,p->>'name',p->>'title',p->>'bio',p->>'avatarUrl',(p->>'active')::boolean,coalesce((p->>'sortOrder')::int,0)) on conflict(id) do update set name=excluded.name,title=excluded.title,bio=excluded.bio,avatar_url=excluded.avatar_url,active=excluded.active,sort_order=excluded.sort_order,updated_at=now();
   delete from public.staff_services where staff_id=v_id;insert into public.staff_services(business_id,staff_id,service_id) select p_business_id,v_id,value::uuid from jsonb_array_elements_text(p->'serviceIds');
   delete from public.working_hours where staff_id=v_id;for item in select value from jsonb_array_elements(p->'hours') loop insert into public.working_hours(staff_id,weekday,start_local,end_local) values(v_id,(item->>'weekday')::int,(item->>'start')::time,(item->>'end')::time);end loop;
   delete from public.time_off where staff_id=v_id;for item in select value from jsonb_array_elements(p->'timeOff') loop insert into public.time_off(staff_id,starts_at,ends_at,reason) values(v_id,(item->>'start')::timestamptz,(item->>'end')::timestamptz,item->>'reason');end loop;
   if exists(select 1 from public.bookings q where q.staff_id=v_id and q.status='confirmed' and q.starts_at>now() and (not (p->>'active')::boolean or not exists(select 1 from public.staff_services ss where ss.staff_id=v_id and ss.service_id=q.service_id) or not exists(select 1 from public.working_hours h where h.staff_id=v_id and h.weekday=extract(dow from q.starts_at at time zone b.timezone) and (q.starts_at at time zone b.timezone)::time>=h.start_local and (q.occupied_until at time zone b.timezone)::time<=h.end_local) or exists(select 1 from public.time_off t where t.staff_id=v_id and tstzrange(t.starts_at,t.ends_at,'[)')&&tstzrange(q.starts_at,q.occupied_until,'[)')))) then raise exception 'validation:Изменение конфликтует с будущими записями';end if;return p;
 when 'save_settings' then
   p:=p_payload;if p->>'timezone'<>b.timezone and exists(select 1 from public.bookings where business_id=p_business_id and status='confirmed' and starts_at>now()) then raise exception 'validation:Сначала завершите или отмените будущие записи перед сменой часового пояса';end if;
   update public.businesses set name=p->>'name',description=p->>'description',phone=p->>'phone',address=p->>'address',timezone=p->>'timezone',currency=p->>'currency',accent_color=p->>'accentColor',logo_url=p->>'logoUrl',booking_min_lead_minutes=(p->>'leadMinutes')::int,booking_max_days=(p->>'maxDays')::int,slot_minutes=(p->>'slotMinutes')::int,cancel_hours=(p->>'cancelHours')::int,reminders_enabled=(p->>'remindersEnabled')::boolean,updated_at=now() where id=p_business_id;return p;
 when 'update_booking','telegram_cancel' then
   p:=p_payload->'booking';v_id:=coalesce((p->>'id')::uuid,(p_payload->>'id')::uuid);select * into bk from public.bookings where id=v_id and business_id=p_business_id for update;if not found then raise exception 'not_found';end if;
   if p_operation='telegram_cancel' then if bk.telegram_chat_id is distinct from p_payload->>'chatId' then raise exception 'not_found';end if;if bk.status<>'confirmed' or bk.starts_at<now()+make_interval(hours=>b.cancel_hours) then raise exception 'validation:Срок отмены записи истёк';end if;p:=jsonb_build_object('status','cancelled');end if;
   if p->>'status'='confirmed' then
     if bk.status<>'confirmed' then raise exception 'validation:Восстановление записи недоступно';end if;
     v_start:=(p->>'startsAt')::timestamptz;v_end:=v_start+(bk.ends_at-bk.starts_at);v_occ:=v_start+(bk.occupied_until-bk.starts_at);
     perform public.bp_check_slot(p_business_id,(p->>'staffId')::uuid,bk.service_id,v_start,v_occ,bk.id);
     select * into strict st from public.staff where id=(p->>'staffId')::uuid and business_id=p_business_id;
     update public.bookings set starts_at=v_start,ends_at=v_end,occupied_until=v_occ,staff_id=st.id,staff_name_snapshot=st.name,updated_at=now() where id=bk.id returning * into bk;
     delete from public.notification_jobs where booking_id=bk.id and type in ('reminder24','reminder2') and status in('pending','failed');if b.reminders_enabled then if bk.starts_at-interval '24 hours'>now() then perform public.bp_queue(bk.id,'reminder24',bk.telegram_chat_id,bk.starts_at-interval '24 hours');end if;if bk.starts_at-interval '2 hours'>now() then perform public.bp_queue(bk.id,'reminder2',bk.telegram_chat_id,bk.starts_at-interval '2 hours');end if;end if;
   else
     update public.bookings set status=p->>'status',updated_at=now() where id=bk.id returning * into bk;
     update public.notification_jobs set status='failed',last_error='booking closed' where booking_id=bk.id and status in ('pending','processing') and type in ('reminder24','reminder2');
     if bk.status='cancelled' then perform public.bp_queue(bk.id,'admin_cancel',p_payload->>'adminChat',now());perform public.bp_queue(bk.id,'cancellation',bk.telegram_chat_id,now());end if;
   end if;return public.bp_booking_json(bk);
 when 'consume_link' then
   select q.* into bk from public.bookings q join public.telegram_link_tokens l on l.booking_id=q.id where q.business_id=p_business_id and q.status='confirmed' and q.telegram_chat_id is null and l.token_hash=p_payload->>'hash' and l.used_at is null and l.expires_at>now() for update of q,l;
   if not found then return 'null'::jsonb;end if;
   v_chat:=p_payload->>'chatId';update public.telegram_link_tokens set used_at=now() where token_hash=p_payload->>'hash';update public.bookings set telegram_chat_id=v_chat where id=bk.id returning * into bk;
   perform public.bp_queue(bk.id,'confirmation',v_chat,now());if b.reminders_enabled then if bk.starts_at-interval '24 hours'>now() then perform public.bp_queue(bk.id,'reminder24',v_chat,bk.starts_at-interval '24 hours');end if;if bk.starts_at-interval '2 hours'>now() then perform public.bp_queue(bk.id,'reminder2',v_chat,bk.starts_at-interval '2 hours');end if;end if;return public.bp_booking_json(bk);
 when 'claim_update' then
   insert into public.telegram_processed_updates(business_id,update_id) values(p_business_id,(p_payload->>'updateId')::bigint) on conflict do nothing;get diagnostics v_n=row_count;return to_jsonb(v_n=1);
 when 'claim_jobs' then
   update public.notification_jobs j set status=case when j.attempts>=4 then 'failed' else 'pending' end where j.status='processing' and j.claimed_at<now()-interval '10 minutes' and exists(select 1 from public.bookings q where q.id=j.booking_id and q.business_id=p_business_id);
   update public.notification_jobs j set status='failed',last_error='reminder no longer applicable' where j.status='pending' and j.type in ('reminder24','reminder2') and exists(select 1 from public.bookings q where q.id=j.booking_id and q.business_id=p_business_id and (q.status<>'confirmed' or q.starts_at<=now() or not b.reminders_enabled));
   with picked as (select j.id from public.notification_jobs j join public.bookings q on q.id=j.booking_id where q.business_id=p_business_id and j.status='pending' and j.due_at<=now() order by j.due_at limit 50 for update of j skip locked),claimed as (update public.notification_jobs j set status='processing',attempts=j.attempts+1,claimed_at=now() from picked where j.id=picked.id returning j.*) select coalesce(jsonb_agg(jsonb_build_object('id',j.id,'booking',public.bp_booking_json(q),'chatId',j.chat_id,'type',j.type)),'[]'::jsonb) into v_result from claimed j join public.bookings q on q.id=j.booking_id;return v_result;
 when 'finish_job' then
   update public.notification_jobs j set status=case when p_payload->>'error' is null then 'sent' when attempts>=4 then 'failed' else 'pending' end,sent_at=case when p_payload->>'error' is null then now() else null end,last_error=p_payload->>'error',due_at=case when p_payload->>'error' is null then due_at else now()+make_interval(mins=>least(60,power(2,attempts)::int)) end where j.id=(p_payload->>'id')::uuid and j.status='processing' and exists(select 1 from public.bookings q where q.id=j.booking_id and q.business_id=p_business_id);return 'null'::jsonb;
 when 'rate_limit' then
   delete from public.rate_limits where business_id=p_business_id and until_at<=now();v_until:=now()+make_interval(secs=>(p_payload->>'windowSeconds')::int);
   insert into public.rate_limits(business_id,key_hash,count,until_at) values(p_business_id,p_payload->>'key',1,v_until) on conflict(business_id,key_hash) do update set count=public.rate_limits.count+1 returning count into v_count;return to_jsonb(v_count<=(p_payload->>'limit')::int);
 else raise exception 'validation:Неизвестная операция';
 end case;
 end;
$$;
-- Functions default to PUBLIC EXECUTE in PostgreSQL; explicitly restrict all RPCs and helper functions.
revoke execute on function public.bp_booking_json(public.bookings),public.bp_read(uuid,boolean),public.bp_check_slot(uuid,uuid,uuid,timestamptz,timestamptz,uuid),public.bp_queue(uuid,text,text,timestamptz),public.bp_write(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.bp_booking_json(public.bookings),public.bp_read(uuid,boolean),public.bp_check_slot(uuid,uuid,uuid,timestamptz,timestamptz,uuid),public.bp_queue(uuid,text,text,timestamptz),public.bp_write(uuid,text,jsonb) to service_role;
grant usage on schema public to service_role;
grant all on public.businesses,public.services,public.staff,public.staff_services,public.working_hours,public.time_off,public.profiles,public.customers,public.bookings,public.telegram_link_tokens,public.telegram_processed_updates,public.notification_jobs,public.rate_limits to service_role;
