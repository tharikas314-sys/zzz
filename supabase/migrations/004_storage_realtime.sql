-- CivicLoop 004: photo storage and live updates.
begin;

-- A PRIVATE bucket: photos are never available through a public link.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('complaint-photos', 'complaint-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Files are stored as <complaint id>/<report or resolution>/<file name>.
-- Only people allowed to see the complaint may read them. Uploads go through the backend only.
create policy complaint_photos_read on storage.objects for select to authenticated
  using (bucket_id = 'complaint-photos' and private.can_see_complaint((storage.foldername(name))[1]));

-- Realtime sends changes only to users whose RLS policy lets them see the row.
alter publication supabase_realtime add table
  public.complaints, public.complaint_updates, public.complaint_status_history, public.notifications;

commit;
