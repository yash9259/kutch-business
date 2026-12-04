-- SEO module for Kutch Business: blog, per-page SEO overrides, internal link rules, backlink tracker.
-- Run once in the Supabase SQL editor (safe to re-run). Requires public.is_admin() and public.set_updated_at()
-- from schema.sql. Nothing here touches job, candidate or application tables.

-- ------------------------------------------------------------------ blog posts
create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  seo_title text,
  meta_description text,
  focus_keyword text,
  category text default 'Career Advice',
  tags text[] not null default '{}',
  author text default 'Kutch Business Editorial Team',
  featured_image text,
  body text not null,
  faqs jsonb not null default '[]'::jsonb,
  canonical_url text,
  include_in_sitemap boolean not null default true,
  status text not null default 'draft' check (status in ('draft', 'published')),
  publish_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_blog_posts_status_publish on public.blog_posts(status, publish_at);

-- ------------------------------------------------------------------ per-page SEO overrides + audit status
create table if not exists public.seo_page_settings (
  path text primary key check (path like '/%'),
  seo_title text,
  meta_description text,
  canonical_url text,
  focus_keyword text,
  noindex boolean not null default false,
  include_in_sitemap boolean not null default true,
  audit_status text not null default 'not_started' check (audit_status in ('not_started', 'in_progress', 'needs_work', 'done')),
  checklist jsonb not null default '{}'::jsonb,
  notes text,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------------ internal link rules (applied to blog bodies)
create table if not exists public.seo_internal_links (
  id uuid primary key default gen_random_uuid(),
  anchor_text text not null,
  target_path text not null check (target_path like '/%'),
  source_scope text default 'blog',
  is_active boolean not null default true,
  note text,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------------ backlink tracker (admin only, never public)
create table if not exists public.seo_backlinks (
  id uuid primary key default gen_random_uuid(),
  referring_domain text not null,
  source_url text,
  target_url text,
  anchor_text text,
  link_type text not null default 'other' check (link_type in ('directory', 'citation', 'guest_post', 'partnership', 'press', 'resource', 'social_profile', 'other')),
  domain_relevance text not null default 'unknown' check (domain_relevance in ('high', 'medium', 'low', 'unknown')),
  status text not null default 'idea' check (status in ('idea', 'prepared', 'submitted', 'pending', 'live', 'rejected', 'lost')),
  is_follow boolean,
  date_acquired date,
  follow_up_date date,
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_seo_backlinks_status on public.seo_backlinks(status);

-- ------------------------------------------------------------------ triggers
drop trigger if exists blog_posts_set_updated_at on public.blog_posts;
create trigger blog_posts_set_updated_at before update on public.blog_posts
for each row execute function public.set_updated_at();

drop trigger if exists seo_page_settings_set_updated_at on public.seo_page_settings;
create trigger seo_page_settings_set_updated_at before update on public.seo_page_settings
for each row execute function public.set_updated_at();

drop trigger if exists seo_backlinks_set_updated_at on public.seo_backlinks;
create trigger seo_backlinks_set_updated_at before update on public.seo_backlinks
for each row execute function public.set_updated_at();

-- ------------------------------------------------------------------ row level security
alter table public.blog_posts enable row level security;
alter table public.seo_page_settings enable row level security;
alter table public.seo_internal_links enable row level security;
alter table public.seo_backlinks enable row level security;

drop policy if exists "blog_posts_public_read_published" on public.blog_posts;
create policy "blog_posts_public_read_published" on public.blog_posts
for select to anon, authenticated
using (status = 'published' and publish_at is not null and publish_at <= now());

drop policy if exists "blog_posts_admin_all" on public.blog_posts;
create policy "blog_posts_admin_all" on public.blog_posts
for all to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists "seo_page_settings_public_read" on public.seo_page_settings;
create policy "seo_page_settings_public_read" on public.seo_page_settings
for select to anon, authenticated using (true);

drop policy if exists "seo_page_settings_admin_write" on public.seo_page_settings;
create policy "seo_page_settings_admin_write" on public.seo_page_settings
for all to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists "seo_internal_links_public_read" on public.seo_internal_links;
create policy "seo_internal_links_public_read" on public.seo_internal_links
for select to anon, authenticated using (true);

drop policy if exists "seo_internal_links_admin_write" on public.seo_internal_links;
create policy "seo_internal_links_admin_write" on public.seo_internal_links
for all to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists "seo_backlinks_admin_all" on public.seo_backlinks;
create policy "seo_backlinks_admin_all" on public.seo_backlinks
for all to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

-- Sitemap / SEO global settings reuse public.site_settings (public read, admin write) under key 'seo'.
insert into public.site_settings (setting_key, setting_value)
values ('seo', '{"jobValidDays": 45, "excludePaths": [], "includeBlog": true}'::jsonb)
on conflict (setting_key) do nothing;
