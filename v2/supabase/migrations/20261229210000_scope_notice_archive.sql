-- Keep the existing inbox API and archive rules. Pending approvals stay
-- actionable, and the elevated update is limited to the active recipient.
create function app_private.gg_clear_notices(ids uuid[]) returns setof uuid
language sql security definer set search_path=pg_catalog,pg_temp as $$
 update public.notifications n set archived_at=now(),is_read=true,read_at=coalesce(n.read_at,now())
 where public.is_active_user() and n.recipient_id=auth.uid() and n.id=any(ids) and n.archived_at is null
 and (not n.requires_ack or n.acknowledged_at is not null)
 and (not n.requires_action or n.status<>'open' or n.category='coffee')
 returning n.id
$$;
revoke all on function app_private.gg_clear_notices(uuid[]) from public,anon,authenticated;
grant execute on function app_private.gg_clear_notices(uuid[]) to authenticated;

create or replace function public.gg_clear_notices(ids uuid[]) returns setof uuid
language sql security invoker set search_path=pg_catalog,pg_temp as $$
 select * from app_private.gg_clear_notices(ids)
$$;
revoke all on function public.gg_clear_notices(uuid[]) from public,anon;
grant execute on function public.gg_clear_notices(uuid[]) to authenticated;
