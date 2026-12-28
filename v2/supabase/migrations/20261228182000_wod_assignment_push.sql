-- Only service_role can read endpoints, dispatch tickets and VAPID keys.
create extension if not exists pg_net with schema extensions;
create table public.gg_push_keys (id int primary key check(id=1), pair jsonb not null);
create table public.gg_push_devices (
 endpoint text primary key, member_id uuid not null references public.profiles(id) on delete cascade,
 keys jsonb not null, updated_at timestamptz not null default now()
);
create index gg_push_member on public.gg_push_devices(member_id);
create table public.gg_push_tickets (
 token uuid primary key default gen_random_uuid(), assignment_id uuid references public.pt_wod_assignments(id) on delete cascade,
 created_at timestamptz not null default now()
);
alter table public.gg_push_keys enable row level security;
alter table public.gg_push_devices enable row level security;
alter table public.gg_push_tickets enable row level security;
revoke all on public.gg_push_keys,public.gg_push_devices,public.gg_push_tickets from public,anon,authenticated;
grant select,insert,update,delete on public.gg_push_keys,public.gg_push_devices,public.gg_push_tickets to service_role;

-- Removing a personal notice does not resolve the underlying order or assignment.
create function public.gg_clear_notices(ids uuid[]) returns setof uuid
language sql security definer set search_path='' as $$
 update public.notifications n set archived_at=now(),is_read=true,read_at=coalesce(n.read_at,now())
 where n.recipient_id=auth.uid() and n.id=any(ids) and n.archived_at is null
 and (not n.requires_ack or n.acknowledged_at is not null)
 and (not n.requires_action or n.status<>'open' or n.category='coffee')
 returning n.id
$$;
revoke all on function public.gg_clear_notices(uuid[]) from public,anon;
grant execute on function public.gg_clear_notices(uuid[]) to authenticated;

create function app_private.gg_assignment_notice() returns trigger
language plpgsql security definer set search_path='' as $$
declare ticket uuid; target text; label text;
begin
 if tg_op<>'INSERT' then
  if tg_op='UPDATE' and new.member_id=old.member_id and new.wod_id=old.wod_id
   and new.status in ('assigned','in_progress') and old.status in ('assigned','in_progress') then return new; end if;
  update public.notifications set archived_at=now(),is_read=true
   where recipient_id=old.member_id and dedupe_key='gg-wod:'||old.id and archived_at is null;
 end if;
 if tg_op='DELETE' then return old; end if;
 if new.status not in ('assigned','in_progress') or new.wod_id is null then return new; end if;
 select name into label from public.wods where id=new.wod_id;
 insert into public.notifications(recipient_id,category,title,body,href,dedupe_key)
 values(new.member_id,'pt','Ny WOD frå PT',coalesce(label,'Opna økta'),'wod-assignment:'||new.id,'gg-wod:'||new.id)
 on conflict (recipient_id,dedupe_key) where dedupe_key is not null do update
 set body=excluded.body,created_at=now(),is_read=false,read_at=null,archived_at=null,status='open',resolved_at=null;
 if exists(select from public.gg_push_devices where member_id=new.member_id) then
  begin
   delete from public.gg_push_tickets where created_at<now()-interval '10 minutes';
   insert into public.gg_push_tickets(assignment_id) values(new.id) returning token into ticket;
   target:='https://izwzwvlexqxqewzijhhd.supabase.co/functions/v1/gg-wod-push';
   perform net.http_post(url:=target, body:=jsonb_build_object('ticket',ticket),timeout_milliseconds:=15000);
  exception when others then raise warning 'WOD push dispatch unavailable'; end;
 end if;
 return new;
end $$;
revoke all on function app_private.gg_assignment_notice() from public,anon,authenticated;
create trigger gg_assignment_notice after insert or update of status,member_id,wod_id or delete on public.pt_wod_assignments
 for each row execute function app_private.gg_assignment_notice();
