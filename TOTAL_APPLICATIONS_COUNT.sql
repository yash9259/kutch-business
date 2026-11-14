-- Run once in Supabase SQL Editor.
-- Public total of job applications (applicants with an account AND without login).
-- Returns only a number, so no applicant data is exposed.
create or replace function public.get_total_applications_count()
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  select count(*) from public.job_applications;
$$;

revoke all on function public.get_total_applications_count() from public;
grant execute on function public.get_total_applications_count() to anon, authenticated;
