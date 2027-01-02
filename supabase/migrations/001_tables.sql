-- CivicLoop 001: extensions, tables, indexes and integrity rules.
-- Run once, in order, in the Supabase SQL Editor.
begin;

create schema if not exists extensions;
create extension if not exists postgis with schema extensions;
-- "private" holds helper functions that the public API can never call directly.
create schema if not exists private;

create type public.user_role as enum ('citizen', 'department', 'admin');
create type public.complaint_status as enum
  ('Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolution Submitted', 'Resolved', 'Reopened');

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(btrim(name)) > 0),
  contact_email text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  phone text check (phone ~ '^[0-9]{10}$'),
  role public.user_role not null default 'citizen',
  department_id uuid references public.departments (id),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  -- Department accounts must have a department; nobody else may.
  check ((role = 'department') = (department_id is not null))
);

create table public.issue_categories (
  id text primary key,
  name text not null unique,
  deadline_days integer not null check (deadline_days between 1 and 90),
  is_active boolean not null default true
);

create table public.department_categories (
  category_id text not null references public.issue_categories (id),
  department_id uuid not null references public.departments (id),
  priority integer not null default 1 check (priority > 0), -- 1 is the primary department
  primary key (category_id, department_id),
  unique (category_id, priority)
);

-- A sequence gives numbers that never repeat, even with simultaneous submissions.
create sequence public.complaint_number_seq;

create table public.complaints (
  id text primary key check (id ~ '^CL-[0-9]{4}-[0-9]{4,}$'),
  seed_key text unique, -- only filled for demonstration rows
  category_id text not null references public.issue_categories (id),
  description text not null check (length(btrim(description)) between 10 and 1000),
  address text not null check (length(address) <= 500),
  location extensions.geography (Point, 4326) not null,
  latitude double precision generated always as (extensions.st_y(location::extensions.geometry)) stored,
  longitude double precision generated always as (extensions.st_x(location::extensions.geometry)) stored,
  accuracy_m real check (accuracy_m >= 0),
  captured_at timestamptz,
  citizen_id uuid not null references public.profiles (id),
  department_id uuid references public.departments (id),
  status public.complaint_status not null default 'Submitted',
  assigned_at timestamptz,
  accepted_at timestamptz,
  duplicate_group_id uuid,
  original_deadline timestamptz not null,
  expected_date date,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.resolution_verifications (
  id uuid primary key default gen_random_uuid(),
  complaint_id text not null references public.complaints (id),
  attempt_no integer not null check (attempt_no > 0),
  submitted_by uuid references public.profiles (id),
  note text not null,
  submitted_at timestamptz not null default now(),
  decision text check (decision in ('confirmed', 'rejected')), -- empty while waiting
  rating integer check (rating between 1 and 5),
  reason text,
  decided_by uuid references public.profiles (id),
  decided_at timestamptz,
  unique (complaint_id, attempt_no),
  unique (id, complaint_id),
  check ((decision is null) = (decided_at is null)),
  check (decision is distinct from 'confirmed' or rating is not null),
  check (decision is distinct from 'rejected' or length(btrim(coalesce(reason, ''))) >= 5)
);
create unique index one_pending_resolution on public.resolution_verifications (complaint_id) where decision is null;

create table public.complaint_images (
  id uuid primary key default gen_random_uuid(),
  complaint_id text not null references public.complaints (id),
  kind text not null check (kind in ('report', 'resolution')),
  verification_id uuid,
  storage_path text not null,
  position integer not null check (position between 1 and 3), -- at most three photos
  created_at timestamptz not null default now(),
  foreign key (verification_id, complaint_id) references public.resolution_verifications (id, complaint_id),
  check ((kind = 'resolution') = (verification_id is not null)),
  unique nulls not distinct (complaint_id, verification_id, position)
);

create table public.complaint_supports (
  complaint_id text not null references public.complaints (id),
  user_id uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  primary key (complaint_id, user_id) -- one support per citizen
);

create table public.complaint_updates (
  id uuid primary key default gen_random_uuid(),
  complaint_id text not null references public.complaints (id),
  actor_id uuid references public.profiles (id),
  actor_name text not null,
  note text not null,
  created_at timestamptz not null default now()
);

create table public.complaint_status_history (
  id uuid primary key default gen_random_uuid(),
  complaint_id text not null references public.complaints (id),
  status public.complaint_status not null,
  department_id uuid references public.departments (id), -- keeps assignment history
  actor_id uuid references public.profiles (id), -- empty means "System"
  actor_name text not null,
  note text,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  complaint_id text references public.complaints (id),
  message text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- Exactly one settings row.
create table public.settings (
  id boolean primary key default true check (id),
  duplicate_radius_m integer not null default 100 check (duplicate_radius_m between 10 and 1000),
  unaccepted_threshold_hours integer not null default 48 check (unaccepted_threshold_hours between 1 and 720),
  updated_at timestamptz not null default now()
);

create index complaints_location_gist on public.complaints using gist (location);
create index complaints_status_idx on public.complaints (status);
create index complaints_department_idx on public.complaints (department_id);
create index complaints_created_idx on public.complaints (created_at);
create index complaints_citizen_idx on public.complaints (citizen_id, created_at);
create index complaints_group_idx on public.complaints (duplicate_group_id) where duplicate_group_id is not null;
create index images_complaint_idx on public.complaint_images (complaint_id);
create index supports_user_idx on public.complaint_supports (user_id);
create index updates_complaint_idx on public.complaint_updates (complaint_id, created_at);
create index history_complaint_idx on public.complaint_status_history (complaint_id, created_at);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index profiles_department_idx on public.profiles (department_id);

-- Complaint ID: CL-YYYY-NNNN, always chosen by the database.
create function private.set_complaint_id() returns trigger
language plpgsql security definer set search_path = '' as $$
declare n bigint := nextval('public.complaint_number_seq');
begin
  new.id := 'CL-' || to_char(new.created_at at time zone 'Asia/Kolkata', 'YYYY') || '-'
            || lpad(n::text, greatest(4, length(n::text)), '0');
  return new;
end $$;
create trigger complaints_set_id before insert on public.complaints
  for each row execute function private.set_complaint_id();

-- These facts can never be edited after a complaint is created.
create function private.protect_complaint() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.id <> old.id or new.citizen_id <> old.citizen_id
     or new.created_at <> old.created_at or new.original_deadline <> old.original_deadline then
    raise exception 'The complaint ID, reporter, creation time and original deadline cannot change';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger complaints_protect before update on public.complaints
  for each row execute function private.protect_complaint();

create function private.block_self_support() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.complaints c where c.id = new.complaint_id and c.citizen_id = new.user_id) then
    raise exception 'You cannot support your own complaint';
  end if;
  return new;
end $$;
create trigger supports_not_own before insert on public.complaint_supports
  for each row execute function private.block_self_support();

-- Every new sign-up becomes a CITIZEN. The role is never taken from what the browser sends.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  given_name text := btrim(coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  given_phone text := new.raw_user_meta_data ->> 'phone';
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(nullif(given_name, ''), split_part(new.email, '@', 1), 'Citizen'),
    case when given_phone ~ '^[0-9]{10}$' then given_phone end
  )
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- Reference data the application needs even without demo data.
insert into public.issue_categories (id, name, deadline_days) values
  ('road', 'Road damage', 10),
  ('garbage', 'Garbage accumulation', 3),
  ('water', 'Water leakage', 4),
  ('drain', 'Drainage problems', 5),
  ('light', 'Streetlight problems', 5),
  ('other', 'Other civic issues', 7);
insert into public.settings (id) values (true);

commit;
