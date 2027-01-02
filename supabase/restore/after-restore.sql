-- A database dump can miss objects that live in Supabase's own schemas. This puts them back.
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

drop policy if exists complaint_photos_read on storage.objects;
create policy complaint_photos_read on storage.objects for select to authenticated
  using (bucket_id = 'complaint-photos' and private.can_see_complaint((storage.foldername(name))[1]));

do $$
declare t text;
begin
  foreach t in array array['complaints', 'complaint_updates', 'complaint_status_history', 'notifications'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
