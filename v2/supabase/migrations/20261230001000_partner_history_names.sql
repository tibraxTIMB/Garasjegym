-- Display the other member's current name only on the signed-in athlete's
-- own workout. Never guess a pairing from a date, WOD, rank or class roster.
create function gg_partner_private.workout_teammates(p_log_ids uuid[])
returns table(log_id uuid,partner_name text)
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 with actor as (select auth.uid() as id where public.is_active_user()),
 pairs as (
  select case when a.id=o.sender_id then h.id else r.id end as own_log,
         case when a.id=o.sender_id then o.recipient_id else o.sender_id end as teammate,
         a.id=o.recipient_id as is_receipt
  from actor a
  join gg_partner_private.offers o on
    (a.id=o.sender_id and o.host_log_id=any(p_log_ids))
    or (a.id=o.recipient_id and o.status='accepted' and o.accepted_log_id=any(p_log_ids))
  join public.workout_logs h on h.id=o.host_log_id and h.member_id=o.sender_id
  left join public.workout_logs r on r.id=o.accepted_log_id and r.member_id=o.recipient_id and r.save_token=o.id
  where (o.status='pending' and a.id=o.sender_id and o.accepted_log_id is null)
     or (o.status='accepted' and r.id is not null)
 )
 select distinct on (pairs.own_log) pairs.own_log, btrim(p.display_name)
 from pairs join public.profiles p on p.id=pairs.teammate
 where p.active and p.membership_status='approved' and nullif(btrim(p.display_name),'') is not null
 order by pairs.own_log,pairs.is_receipt desc
$$;
revoke all on function gg_partner_private.workout_teammates(uuid[]) from public,anon,authenticated;
grant execute on function gg_partner_private.workout_teammates(uuid[]) to authenticated;

create function public.workout_teammates(p_log_ids uuid[])
returns table(log_id uuid,partner_name text)
language sql stable security invoker set search_path=pg_catalog,pg_temp as $$
 select * from gg_partner_private.workout_teammates(p_log_ids)
$$;
revoke all on function public.workout_teammates(uuid[]) from public,anon,authenticated;
grant execute on function public.workout_teammates(uuid[]) to authenticated;
