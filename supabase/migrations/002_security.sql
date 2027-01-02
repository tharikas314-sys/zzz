-- CivicLoop 002: table permissions (grants) and Row Level Security.
-- Two locks: a GRANT says which tables a role may touch,
-- and an RLS policy says which ROWS it may see.
begin;

-- Helper functions. All return nothing for a deactivated account.
create function private.my_role() returns public.user_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = (select auth.uid()) and is_active
$$;

create function private.my_department() returns uuid
language sql stable security definer set search_path = '' as $$
  select department_id from public.profiles where id = (select auth.uid()) and is_active and role = 'department'
$$;

create function private.can_see_complaint(complaint text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.complaints c
    where c.id = complaint and (
      private.my_role() = 'admin'
      or (private.my_role() = 'citizen' and c.citizen_id = (select auth.uid()))
      or c.department_id = private.my_department()
    )
  )
$$;

revoke execute on all functions in schema private from public;
grant usage on schema private to authenticated, service_role;
grant execute on function private.my_role(), private.my_department(), private.can_see_complaint(text) to authenticated;

-- Start from nothing, then grant only what is needed.
revoke all on all tables in schema public from anon, authenticated, service_role;
revoke all on all sequences in schema public from anon, authenticated;

grant usage on schema public to anon, authenticated, service_role;
grant select on
  public.profiles, public.departments, public.issue_categories, public.department_categories,
  public.complaints, public.complaint_images, public.complaint_supports, public.complaint_updates,
  public.complaint_status_history, public.resolution_verifications, public.notifications, public.settings
  to authenticated;
-- The only direct writes a signed-in user can make:
grant update (full_name, phone) on public.profiles to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- The backend (secret key) does all other writes, after checking permissions.
grant select, insert, update on
  public.profiles, public.departments, public.issue_categories, public.department_categories,
  public.complaints, public.complaint_images, public.complaint_supports,
  public.resolution_verifications, public.notifications, public.settings
  to service_role;
grant delete on public.department_categories to service_role;
-- History is append-only: even the backend cannot rewrite it.
grant select, insert on public.complaint_updates, public.complaint_status_history to service_role;
grant usage, select on public.complaint_number_seq to service_role;

alter table public.profiles enable row level security;
alter table public.departments enable row level security;
alter table public.issue_categories enable row level security;
alter table public.department_categories enable row level security;
alter table public.complaints enable row level security;
alter table public.complaint_images enable row level security;
alter table public.complaint_supports enable row level security;
alter table public.complaint_updates enable row level security;
alter table public.complaint_status_history enable row level security;
alter table public.resolution_verifications enable row level security;
alter table public.notifications enable row level security;
alter table public.settings enable row level security;

create policy profiles_read on public.profiles for select to authenticated
  using (private.my_role() = 'admin' or (id = (select auth.uid()) and private.my_role() is not null));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid()) and private.my_role() is not null)
  with check (id = (select auth.uid()));

create policy departments_read on public.departments for select to authenticated
  using (private.my_role() is not null);
create policy categories_read on public.issue_categories for select to authenticated
  using (private.my_role() is not null);
create policy mappings_read on public.department_categories for select to authenticated
  using (private.my_role() is not null);

-- Written out in full (not via can_see_complaint) so Realtime can check new rows.
create policy complaints_read on public.complaints for select to authenticated
  using (
    private.my_role() = 'admin'
    or (private.my_role() = 'citizen' and citizen_id = (select auth.uid()))
    or department_id = private.my_department()
  );

create policy images_read on public.complaint_images for select to authenticated
  using (private.can_see_complaint(complaint_id));
create policy updates_read on public.complaint_updates for select to authenticated
  using (private.can_see_complaint(complaint_id));
create policy history_read on public.complaint_status_history for select to authenticated
  using (private.can_see_complaint(complaint_id));
create policy verifications_read on public.resolution_verifications for select to authenticated
  using (private.can_see_complaint(complaint_id));

create policy supports_read on public.complaint_supports for select to authenticated
  using (private.my_role() = 'admin' or (user_id = (select auth.uid()) and private.my_role() is not null));

create policy notifications_read on public.notifications for select to authenticated
  using (user_id = (select auth.uid()) and private.my_role() is not null);
create policy notifications_mark_read on public.notifications for update to authenticated
  using (user_id = (select auth.uid()) and private.my_role() is not null)
  with check (user_id = (select auth.uid()));

create policy settings_read on public.settings for select to authenticated
  using (private.my_role() = 'admin');

commit;
