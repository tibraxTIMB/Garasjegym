-- Only administrators may grant access. No existing member is opted in.
create table public.member_builder_access (
 member_id uuid primary key references public.profiles(id) on delete cascade
);
alter table public.member_builder_access enable row level security;
revoke all on public.member_builder_access from public, anon, authenticated;
grant select, insert, delete on public.member_builder_access to authenticated;
create policy builder_view on public.member_builder_access for select to authenticated
 using ((select public.is_admin()) or (member_id=(select auth.uid()) and (select public.is_active_user())));
create policy builder_grant on public.member_builder_access for insert to authenticated
 with check ((select public.is_admin()) and exists (
 select 1 from public.profiles p where p.id=member_id and p.role='member' and p.active and p.membership_status='approved'));
create policy builder_revoke on public.member_builder_access for delete to authenticated
 using ((select public.is_admin()));
create policy member_personal_wod_insert on public.wods for insert to authenticated
 with check (created_by=(select auth.uid()) and (select public.is_active_user())
 and audience='Personleg WOD' and is_published=false and is_archived=false
 and exists (select 1 from public.member_builder_access where member_id=(select auth.uid())));
-- Revocation stops creation, while previously saved sessions remain usable.
create policy member_personal_wod_read on public.wods for select to authenticated
 using (created_by=(select auth.uid()) and (select public.is_active_user())
 and audience='Personleg WOD' and is_published=false);
