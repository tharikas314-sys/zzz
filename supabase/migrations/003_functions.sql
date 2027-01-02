-- CivicLoop 003: nearby search and public-safe data.
-- Public functions return only chosen columns: never names, phones, descriptions or photos.
begin;

create function public.nearby_complaints(
  lat double precision, lng double precision, category text default null, radius integer default null
)
returns table (
  id text, category_id text, status public.complaint_status, address text,
  latitude double precision, longitude double precision, distance_m integer, support_count bigint
)
language sql stable security definer set search_path = '' as $$
  with input as (
    select
      extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography as point,
      least(greatest(coalesce(radius, (select duplicate_radius_m from public.settings)), 10), 20000) as metres
  )
  select c.id, c.category_id, c.status, c.address, c.latitude, c.longitude,
         round(extensions.st_distance(c.location, i.point))::integer,
         (select count(*) from public.complaint_supports s where s.complaint_id = c.id)
  from public.complaints c cross join input i
  where c.status <> 'Resolved'
    and (category is null or c.category_id = category)
    and extensions.st_dwithin(c.location, i.point, i.metres)
  order by 7, c.created_at
  limit 100
$$;

create function public.public_complaints()
returns table (
  id text, category text, status public.complaint_status, address text,
  latitude double precision, longitude double precision, department text,
  created_at timestamptz, support_count bigint
)
language sql stable security definer set search_path = '' as $$
  select c.id, k.name, c.status, c.address, c.latitude, c.longitude, d.name, c.created_at,
         (select count(*) from public.complaint_supports s where s.complaint_id = c.id)
  from public.complaints c
  join public.issue_categories k on k.id = c.category_id
  left join public.departments d on d.id = c.department_id
  order by c.created_at desc
$$;

-- Score out of 100: on-time 35, resolution rate 25, low reopen 20, satisfaction 20.
-- A metric with no data counts as 75.
create function public.department_performance()
returns table (
  department_id uuid, department text, total bigint, resolved bigint,
  due bigint, on_time bigint, with_evidence bigint, reopened bigint, ratings bigint, rating_sum bigint,
  on_time_pct numeric, resolution_pct numeric, low_reopen_pct numeric, satisfaction_pct numeric, score numeric
)
language sql stable security definer set search_path = '' as $$
  with per_complaint as (
    select c.department_id as dept, c.status, c.original_deadline,
      (select v.submitted_at from public.resolution_verifications v
        where v.complaint_id = c.id and v.decision = 'confirmed' order by v.attempt_no desc limit 1) as fixed_at,
      exists (select 1 from public.resolution_verifications v where v.complaint_id = c.id) as has_evidence,
      exists (select 1 from public.resolution_verifications v where v.complaint_id = c.id and v.decision = 'rejected') as was_reopened,
      (select count(v.rating) from public.resolution_verifications v where v.complaint_id = c.id) as n_ratings,
      (select coalesce(sum(v.rating), 0) from public.resolution_verifications v where v.complaint_id = c.id) as sum_ratings
    from public.complaints c
  ),
  counts as (
    select d.id, d.name,
      count(p.dept) as total,
      count(*) filter (where p.status = 'Resolved') as resolved,
      count(*) filter (where p.status = 'Resolved' or p.original_deadline < now()) as due,
      count(*) filter (where p.status = 'Resolved' and p.fixed_at <= p.original_deadline) as on_time,
      count(*) filter (where p.has_evidence) as with_evidence,
      count(*) filter (where p.was_reopened) as reopened,
      coalesce(sum(p.n_ratings), 0)::bigint as ratings,
      coalesce(sum(p.sum_ratings), 0)::bigint as rating_sum
    from public.departments d
    left join per_complaint p on p.dept = d.id
    where d.is_active
    group by d.id, d.name
  ),
  pct as (
    select *,
      coalesce(100.0 * on_time / nullif(due, 0), 75) as a,
      coalesce(100.0 * resolved / nullif(total, 0), 75) as b,
      coalesce(100.0 * (with_evidence - reopened) / nullif(with_evidence, 0), 75) as c,
      coalesce(100.0 * rating_sum / nullif(ratings * 5, 0), 75) as e
    from counts
  )
  select id, name, total, resolved, due, on_time, with_evidence, reopened, ratings, rating_sum,
    round(a, 1), round(b, 1), round(c, 1), round(e, 1),
    -- Same rounding as the screens: each percentage to 1 decimal, then weighted.
    round(round(a, 1) * 0.35 + round(b, 1) * 0.25 + round(c, 1) * 0.20 + round(e, 1) * 0.20, 1)
  from pct
  order by name
$$;

create function public.public_statistics() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'total', (select count(*) from public.complaints),
    'resolved', (select count(*) from public.complaints where status = 'Resolved'),
    'open', (select count(*) from public.complaints where status <> 'Resolved'),
    'delayed', (select count(*) from public.complaints where status <> 'Resolved' and original_deadline < now()),
    'average_days', (
      select round((avg(extract(epoch from (v.submitted_at - c.created_at))) / 86400)::numeric, 1)
      from public.complaints c
      join public.resolution_verifications v on v.complaint_id = c.id and v.decision = 'confirmed'
      where c.status = 'Resolved'),
    'by_category', (
      select jsonb_agg(jsonb_build_object('name', k.name, 'count',
        (select count(*) from public.complaints c where c.category_id = k.id)) order by k.name)
      from public.issue_categories k),
    'monthly', (
      select jsonb_agg(jsonb_build_object(
        'month', to_char(m, 'YYYY-MM'),
        'reported', (select count(*) from public.complaints c
          where date_trunc('month', c.created_at at time zone 'Asia/Kolkata') = m),
        'resolved', (select count(*) from public.complaints c
          where c.status = 'Resolved' and date_trunc('month', c.resolved_at at time zone 'Asia/Kolkata') = m)
      ) order by m)
      from generate_series(
        date_trunc('month', now() at time zone 'Asia/Kolkata') - interval '5 months',
        date_trunc('month', now() at time zone 'Asia/Kolkata'),
        interval '1 month') as m)
  )
$$;

revoke execute on function
  public.nearby_complaints(double precision, double precision, text, integer),
  public.public_complaints(), public.department_performance(), public.public_statistics()
  from public, anon, authenticated;
grant execute on function public.public_complaints(), public.department_performance(), public.public_statistics()
  to anon, authenticated, service_role;
grant execute on function public.nearby_complaints(double precision, double precision, text, integer)
  to authenticated, service_role;

commit;
