-- Paste into the Supabase SQL Editor after seeding. Compare with the expected values.
select 'complaints' as item, count(*)::text as actual, '29' as expected from public.complaints
union all select 'statuses used', count(distinct status)::text, '7' from public.complaints
union all select 'accounts', count(*)::text, '10 (more if people signed up)' from public.profiles
union all select 'departments', count(*)::text, '4' from public.departments
union all select 'photos', count(*)::text, '47' from public.complaint_images
union all select 'tables with RLS on', count(*)::text, '12'
  from pg_tables where schemaname = 'public' and rowsecurity
  and tablename <> 'spatial_ref_sys'
union all select 'bucket is private', (not public)::text, 'true' from storage.buckets where id = 'complaint-photos'
union all select 'realtime tables', count(*)::text, '4' from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public';
