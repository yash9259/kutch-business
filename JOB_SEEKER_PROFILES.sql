-- Kutch Business: Job Seeker Profiles (no login) + employer search
-- Run once in Supabase SQL Editor. Safe to re-run. Nothing is deleted.
--
-- How it works
--  * Candidates fill the apply form; their profile is saved too (no account).
--  * Employers search the profiles on /find-candidates.
--  * The mobile number is only returned by the public view while the setting
--    "seeker_contact" -> {"open": true}. When you start charging, flip it to false
--    (Admin > Job Seekers > "Contact numbers" switch, or the SQL at the bottom).
--    The number is then hidden by the DATABASE itself, not just by the website.

-- 1) Table -------------------------------------------------------------------
create table if not exists public.job_seeker_profiles (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(trim(full_name)) between 2 and 80),
  mobile text not null check (mobile ~ '^[6-9][0-9]{9}$'),
  gender text,
  age integer check (age is null or (age between 14 and 70)),
  city text not null check (char_length(trim(city)) >= 2),
  desired_job text not null check (char_length(trim(desired_job)) >= 2),
  category text,
  qualification text,
  experience text,
  skills text,
  expected_salary text,
  job_type text,
  about text check (about is null or char_length(about) <= 600),
  consent boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- one profile per mobile number (stops duplicates / double submits)
create unique index if not exists uq_job_seeker_profiles_mobile on public.job_seeker_profiles(mobile);
create index if not exists idx_job_seeker_profiles_city on public.job_seeker_profiles(city);
create index if not exists idx_job_seeker_profiles_active on public.job_seeker_profiles(is_active, created_at desc);

-- 2) Row level security ---------------------------------------------------------
alter table public.job_seeker_profiles enable row level security;

revoke all on public.job_seeker_profiles from anon, authenticated;
grant insert on public.job_seeker_profiles to anon, authenticated;
grant select, update, delete on public.job_seeker_profiles to authenticated;

-- anyone can create a profile, but only with consent and as active
drop policy if exists "job_seeker_insert_public" on public.job_seeker_profiles;
create policy "job_seeker_insert_public" on public.job_seeker_profiles
for insert to anon, authenticated
with check (consent = true and is_active = true);

-- the raw table (with mobile numbers) is readable by admins only
drop policy if exists "job_seeker_select_admin" on public.job_seeker_profiles;
create policy "job_seeker_select_admin" on public.job_seeker_profiles
for select to authenticated
using (public.is_admin(auth.uid()));

drop policy if exists "job_seeker_update_admin" on public.job_seeker_profiles;
create policy "job_seeker_update_admin" on public.job_seeker_profiles
for update to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists "job_seeker_delete_admin" on public.job_seeker_profiles;
create policy "job_seeker_delete_admin" on public.job_seeker_profiles
for delete to authenticated
using (public.is_admin(auth.uid()));

-- 3) Contact on/off switch (stored in site_settings) -----------------------------
insert into public.site_settings (setting_key, setting_value)
values ('seeker_contact', '{"open": true}'::jsonb)
on conflict (setting_key) do nothing;

drop policy if exists "site_settings_admin_all" on public.site_settings;
create policy "site_settings_admin_all" on public.site_settings
for all to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

-- 4) Public directory view (what employers can search) --------------------------
-- Runs with the owner's rights on purpose, so it can hide the mobile number
-- while the raw table stays locked. Only active profiles, no private columns.
drop view if exists public.job_seeker_directory;
create view public.job_seeker_directory as
select
  p.id,
  p.full_name,
  case
    when coalesce((select (s.setting_value ->> 'open')::boolean
                   from public.site_settings s
                   where s.setting_key = 'seeker_contact'), true)
    then p.mobile
    else null
  end as mobile,
  coalesce((select (s.setting_value ->> 'open')::boolean
            from public.site_settings s
            where s.setting_key = 'seeker_contact'), true) as contact_open,
  p.gender,
  p.age,
  p.city,
  p.desired_job,
  p.category,
  p.qualification,
  p.experience,
  p.skills,
  p.expected_salary,
  p.job_type,
  p.about,
  p.created_at
from public.job_seeker_profiles p
where p.is_active = true;

revoke all on public.job_seeker_directory from anon, authenticated;
grant select on public.job_seeker_directory to anon, authenticated;

-- 5) Later, when payment starts: hide numbers with this one line ----------------
--   update public.site_settings set setting_value = '{"open": false}'::jsonb
--   where setting_key = 'seeker_contact';
-- And to open them again:
--   update public.site_settings set setting_value = '{"open": true}'::jsonb
--   where setting_key = 'seeker_contact';
