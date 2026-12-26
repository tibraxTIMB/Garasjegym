-- Match the existing creation grant on both the old and new version.
create policy member_personal_wod_edit on public.wods for update to authenticated
 using (created_by=(select auth.uid()) and (select public.is_active_user())
 and audience='Personleg WOD' and is_published=false and is_archived=false
 and exists (select 1 from public.member_builder_access where member_id=(select auth.uid())))
 with check (created_by=(select auth.uid()) and (select public.is_active_user())
 and audience='Personleg WOD' and is_published=false and is_archived=false
 and exists (select 1 from public.member_builder_access where member_id=(select auth.uid())));
