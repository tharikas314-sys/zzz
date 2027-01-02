-- CivicLoop 005: complaint workflows. Run once, after 001 to 004.
-- Each function changes the complaint, its history and notifications together:
-- either everything is saved or nothing is. Only the backend (secret key) may call them.
begin;

-- Photos are visible to whoever may see the complaint they are attached to.
drop policy if exists complaint_photos_read on storage.objects;
create policy complaint_photos_read on storage.objects for select to authenticated
  using (bucket_id = 'complaint-photos' and exists (
    select 1 from public.complaint_images i
    where i.storage_path = name and private.can_see_complaint(i.complaint_id)));

-- Errors: P0001 = invalid request, CL403 = not allowed, CL404 = not found.
create function private.actor(p_id uuid, p_role public.user_role) returns public.profiles
language plpgsql security definer set search_path = '' as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = p_id and is_active and role = p_role;
  if not found then raise exception 'You do not have permission to do this.' using errcode = 'CL403'; end if;
  return p;
end $$;

create function private.lock_complaint(p_id text) returns public.complaints
language plpgsql security definer set search_path = '' as $$
declare c public.complaints;
begin
  select * into c from public.complaints where id = p_id for update;
  if not found then raise exception 'Complaint not found.' using errcode = 'CL404'; end if;
  return c;
end $$;

create function private.notify(p_user uuid, p_complaint text, p_message text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, complaint_id, message, created_at)
  values (p_user, p_complaint, p_message, clock_timestamp())
$$;

create function private.notify_department(p_department uuid, p_complaint text, p_message text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, complaint_id, message)
  select id, p_complaint, p_message from public.profiles where department_id = p_department and is_active
$$;

create function private.add_update(p_complaint text, p_actor uuid, p_name text, p_note text) returns void
language sql security definer set search_path = '' as $$
  insert into public.complaint_updates (complaint_id, actor_id, actor_name, note, created_at)
  values (p_complaint, p_actor, p_name, p_note, clock_timestamp())
$$;

create function private.set_status(
  p_complaint text, p_status public.complaint_status, p_actor uuid, p_name text, p_note text
) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.complaints;
begin
  update public.complaints set status = p_status,
    resolved_at = case when p_status = 'Resolved' then now() end
  where id = p_complaint returning * into c;
  insert into public.complaint_status_history (complaint_id, status, department_id, actor_id, actor_name, note, created_at)
  values (p_complaint, p_status, c.department_id, p_actor, p_name, p_note, clock_timestamp());
  perform private.notify(c.citizen_id, p_complaint, p_complaint || ' is now "' || p_status || '".');
end $$;

create function private.move_to_department(p_complaint text, p_department uuid, p_actor uuid, p_name text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.complaints
  set department_id = p_department, assigned_at = now(), accepted_at = null, expected_date = null
  where id = p_complaint;
  perform private.add_update(p_complaint, p_actor, p_name, p_note);
  perform private.set_status(p_complaint, 'Assigned', p_actor, p_name, p_note);
  perform private.notify_department(p_department, p_complaint, p_complaint || ' has been assigned to you.');
end $$;

create function public.wf_create_complaint(
  p_actor uuid, p_category text, p_description text, p_address text,
  p_lat double precision, p_lng double precision, p_accuracy real, p_captured_at timestamptz, p_paths text[]
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles := private.actor(p_actor, 'citizen');
  category public.issue_categories;
  point extensions.geography := extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography;
  new_id text;
  dept record;
begin
  -- One submission at a time per citizen, so the checks below cannot be raced.
  perform pg_advisory_xact_lock(hashtextextended(p_actor::text, 0));
  select * into category from public.issue_categories where id = p_category and is_active;
  if not found then raise exception 'Choose a category.'; end if;
  if coalesce(array_length(p_paths, 1), 0) not between 1 and 3 then raise exception 'Add one to three photographs.'; end if;
  if exists (select 1 from public.complaints c where c.citizen_id = p_actor and c.category_id = p_category
             and lower(c.description) = lower(btrim(p_description)) and extensions.st_dwithin(c.location, point, 50)) then
    raise exception 'You have already submitted this complaint.';
  end if;
  if (select count(*) from public.complaints where citizen_id = p_actor and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Limit reached: 5 complaints per hour.';
  end if;

  insert into public.complaints (id, category_id, description, address, location, accuracy_m, captured_at, citizen_id, original_deadline)
  values ('', p_category, btrim(p_description), p_address, point, p_accuracy, p_captured_at, p_actor,
          now() + make_interval(days => category.deadline_days))
  returning id into new_id;

  insert into public.complaint_images (complaint_id, kind, storage_path, position)
  select new_id, 'report', path, n from unnest(p_paths) with ordinality as t(path, n);
  insert into public.complaint_status_history (complaint_id, status, actor_id, actor_name, note, created_at)
  values (new_id, 'Submitted', p_actor, me.full_name, 'Complaint registered', clock_timestamp());

  -- Deterministic routing: the active mapped department with the lowest priority number.
  select d.id, d.name into dept from public.department_categories m
  join public.departments d on d.id = m.department_id
  where m.category_id = p_category and d.is_active order by m.priority limit 1;

  if dept.id is null then
    perform private.set_status(new_id, 'Under Review', null, 'System', 'No department is mapped to this category');
  else
    update public.complaints set department_id = dept.id, assigned_at = now() where id = new_id;
    perform private.set_status(new_id, 'Assigned', null, 'System', 'Routed to ' || dept.name);
    perform private.notify_department(dept.id, new_id, new_id || ' has been assigned to you.');
  end if;
  return new_id;
end $$;

create function public.wf_support(p_actor uuid, p_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := private.actor(p_actor, 'citizen'); c public.complaints := private.lock_complaint(p_id);
begin
  if c.citizen_id = p_actor then raise exception 'You reported this complaint yourself.'; end if;
  if c.status = 'Resolved' then raise exception 'This complaint is already resolved.'; end if;
  if exists (select 1 from public.complaint_supports where complaint_id = p_id and user_id = p_actor) then
    raise exception 'You have already supported this complaint.';
  end if;
  insert into public.complaint_supports (complaint_id, user_id) values (p_id, p_actor);
end $$;

create function public.wf_review(p_actor uuid, p_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := private.actor(p_actor, 'admin'); c public.complaints := private.lock_complaint(p_id);
begin
  if c.status <> 'Submitted' then raise exception 'Only new complaints can be moved to review.'; end if;
  perform private.set_status(p_id, 'Under Review', p_actor, me.full_name, 'Being reviewed by the administrator');
end $$;

create function public.wf_assign(p_actor uuid, p_id text, p_department uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles := private.actor(p_actor, 'admin');
  c public.complaints := private.lock_complaint(p_id);
  dept public.departments;
  item public.complaints;
begin
  if c.status = 'Resolved' then raise exception 'Resolved complaints cannot be reassigned.'; end if;
  select * into dept from public.departments where id = p_department and is_active;
  if not found then raise exception 'Choose an active department.'; end if;
  if c.department_id = p_department then raise exception 'Already assigned to this department.'; end if;
  -- The whole duplicate group moves together.
  for item in select * from public.complaints
    where id = p_id or (duplicate_group_id = c.duplicate_group_id and status <> 'Resolved')
    order by id for update
  loop
    perform private.move_to_department(item.id, p_department, p_actor, me.full_name,
      case when item.department_id is null then 'Assigned to ' else 'Reassigned to ' end || dept.name);
  end loop;
end $$;

create function public.wf_respond(p_actor uuid, p_id text, p_accept boolean, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles := private.actor(p_actor, 'department');
  c public.complaints := private.lock_complaint(p_id);
  item public.complaints;
  why text := btrim(coalesce(p_reason, ''));
begin
  if c.department_id is distinct from me.department_id then raise exception 'Not assigned to your department.' using errcode = 'CL403'; end if;
  if c.status <> 'Assigned' or c.accepted_at is not null then raise exception 'This assignment has already been answered.'; end if;
  if not p_accept and length(why) < 5 then raise exception 'Give a reason for rejecting.'; end if;
  for item in select * from public.complaints
    where (id = p_id or duplicate_group_id = c.duplicate_group_id)
      and department_id = me.department_id and status = 'Assigned' and accepted_at is null
    order by id for update
  loop
    if p_accept then
      update public.complaints set accepted_at = now() where id = item.id;
      perform private.add_update(item.id, p_actor, me.full_name, 'Assignment accepted');
    else
      perform private.add_update(item.id, p_actor, me.full_name, 'Assignment rejected: ' || why);
      update public.complaints set department_id = null, assigned_at = null where id = item.id;
      perform private.set_status(item.id, 'Under Review', p_actor, me.full_name, 'Assignment rejected: ' || why);
    end if;
  end loop;
end $$;

create function public.wf_progress(p_actor uuid, p_id text, p_action text, p_note text, p_date date) returns void
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := private.actor(p_actor, 'department'); c public.complaints := private.lock_complaint(p_id);
begin
  if c.department_id is distinct from me.department_id then raise exception 'Not assigned to your department.' using errcode = 'CL403'; end if;
  if c.accepted_at is null or c.status = 'Resolved' then raise exception 'Accept the assignment first.'; end if;
  if p_action = 'start' then
    if c.status not in ('Assigned', 'Reopened') then raise exception 'Work cannot be started now.'; end if;
    perform private.set_status(p_id, 'In Progress', p_actor, me.full_name, 'Work started');
  elsif p_action = 'note' then
    if btrim(coalesce(p_note, '')) = '' then raise exception 'Write a progress note.'; end if;
    perform private.add_update(p_id, p_actor, me.full_name, btrim(p_note));
    perform private.notify(c.citizen_id, p_id, p_id || ': new progress note from the department.');
  elsif p_action = 'date' then
    if p_date is null then raise exception 'Choose a date.'; end if;
    update public.complaints set expected_date = p_date where id = p_id; -- original deadline is untouched
    perform private.add_update(p_id, p_actor, me.full_name, 'Expected completion date set to ' || p_date);
  else
    raise exception 'Unknown action.';
  end if;
end $$;

create function public.wf_resolution(p_actor uuid, p_id text, p_note text, p_paths text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles := private.actor(p_actor, 'department');
  c public.complaints := private.lock_complaint(p_id);
  verification uuid;
begin
  if c.department_id is distinct from me.department_id then raise exception 'Not assigned to your department.' using errcode = 'CL403'; end if;
  if c.status <> 'In Progress' then raise exception 'Start work before submitting a resolution.'; end if;
  if coalesce(array_length(p_paths, 1), 0) not between 1 and 3 then raise exception 'Upload one to three photographs of the completed work.'; end if;
  if btrim(coalesce(p_note, '')) = '' then raise exception 'Describe the work done.'; end if;
  insert into public.resolution_verifications (complaint_id, attempt_no, submitted_by, note)
  select p_id, coalesce(max(attempt_no), 0) + 1, p_actor, btrim(p_note)
  from public.resolution_verifications where complaint_id = p_id
  returning id into verification;
  insert into public.complaint_images (complaint_id, kind, verification_id, storage_path, position)
  select p_id, 'resolution', verification, path, n from unnest(p_paths) with ordinality as t(path, n);
  perform private.set_status(p_id, 'Resolution Submitted', p_actor, me.full_name, 'Submitted for citizen verification');
end $$;

create function public.wf_verify(p_actor uuid, p_id text, p_confirm boolean, p_rating integer, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles := private.actor(p_actor, 'citizen');
  c public.complaints := private.lock_complaint(p_id);
  why text := btrim(coalesce(p_reason, ''));
begin
  if c.citizen_id <> p_actor then raise exception 'Only the person who reported this can verify it.' using errcode = 'CL403'; end if;
  if c.status <> 'Resolution Submitted' then raise exception 'There is no resolution waiting for verification.'; end if;
  if p_confirm and (p_rating is null or p_rating not between 1 and 5) then raise exception 'Give a rating from 1 to 5.'; end if;
  if not p_confirm and length(why) < 5 then raise exception 'Explain why the problem is not solved.'; end if;
  update public.resolution_verifications set
    decision = case when p_confirm then 'confirmed' else 'rejected' end,
    rating = case when p_confirm then p_rating end,
    reason = case when not p_confirm then why end,
    decided_by = p_actor, decided_at = now()
  where complaint_id = p_id and decision is null;
  if p_confirm then
    perform private.set_status(p_id, 'Resolved', p_actor, me.full_name, 'Citizen confirmed the resolution');
  else
    perform private.set_status(p_id, 'Reopened', p_actor, me.full_name, why);
  end if;
  perform private.notify_department(c.department_id, p_id,
    p_id || ': citizen ' || case when p_confirm then 'confirmed' else 'rejected' end || ' the resolution.');
end $$;

create function public.wf_link(p_actor uuid, p_a text, p_b text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles := private.actor(p_actor, 'admin');
  a public.complaints := private.lock_complaint(p_a);
  b public.complaints := private.lock_complaint(p_b);
  group_id uuid := coalesce(a.duplicate_group_id, b.duplicate_group_id, gen_random_uuid());
  lead uuid;
  item public.complaints;
  members text[];
begin
  if a.id = b.id then raise exception 'Choose two different complaints.'; end if;
  if a.category_id <> b.category_id then raise exception 'Only complaints of the same category can be linked.'; end if;
  select array_agg(id) into members from public.complaints
  where id in (p_a, p_b) or duplicate_group_id in (a.duplicate_group_id, b.duplicate_group_id);
  -- The oldest open member that has a department leads the group.
  select department_id into lead from public.complaints
  where id = any(members) and department_id is not null and status <> 'Resolved' order by created_at, id limit 1;

  for item in select * from public.complaints where id = any(members) order by id for update loop
    update public.complaints set duplicate_group_id = group_id where id = item.id;
    perform private.add_update(item.id, p_actor, me.full_name, 'Linked to a duplicate group');
    if lead is not null and item.status <> 'Resolved' and item.department_id is distinct from lead then
      perform private.move_to_department(item.id, lead, p_actor, me.full_name, 'Moved with its duplicate group');
    end if;
  end loop;
end $$;

create function public.wf_unlink(p_actor uuid, p_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := private.actor(p_actor, 'admin'); c public.complaints := private.lock_complaint(p_id);
begin
  if c.duplicate_group_id is null then raise exception 'This complaint is not in a group.'; end if;
  update public.complaints set duplicate_group_id = null where id = p_id;
  perform private.add_update(p_id, p_actor, me.full_name, 'Removed from a duplicate group');
  -- A group of one is not a group.
  if (select count(*) from public.complaints where duplicate_group_id = c.duplicate_group_id) = 1 then
    update public.complaints set duplicate_group_id = null where duplicate_group_id = c.duplicate_group_id;
  end if;
end $$;

create function public.wf_save_category(p_actor uuid, p_category text, p_departments uuid[], p_days integer) returns void
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := private.actor(p_actor, 'admin');
begin
  update public.issue_categories set deadline_days = p_days where id = p_category; -- new complaints only
  if not found then raise exception 'Category not found.' using errcode = 'CL404'; end if;
  delete from public.department_categories where category_id = p_category;
  insert into public.department_categories (category_id, department_id, priority)
  select p_category, id, n from unnest(p_departments) with ordinality as t(id, n);
end $$;

-- Possible duplicates: same category, both open, within the configured radius.
create function public.duplicate_suggestions()
returns table (first_id text, second_id text, distance_m integer)
language sql stable security definer set search_path = '' as $$
  select a.id, b.id, round(extensions.st_distance(a.location, b.location))::integer
  from public.complaints a
  join public.complaints b on a.id < b.id and a.category_id = b.category_id
    and extensions.st_dwithin(a.location, b.location, (select duplicate_radius_m from public.settings))
  where a.status <> 'Resolved' and b.status <> 'Resolved'
    and (a.duplicate_group_id is null or a.duplicate_group_id is distinct from b.duplicate_group_id)
  order by 3 limit 200
$$;

-- Nobody but the backend may run any of these.
do $$
declare f regprocedure;
begin
  for f in select oid::regprocedure from pg_proc
    where pronamespace = 'public'::regnamespace and (proname like 'wf\_%' or proname = 'duplicate_suggestions')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
revoke execute on all functions in schema private from public;

commit;
