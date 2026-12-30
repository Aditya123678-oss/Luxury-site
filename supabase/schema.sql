-- ============================================================================
-- Aurelia Estates — Production Supabase Schema, RLS & Storage Policies
-- Safe to run in the Supabase SQL Editor. Never expose service_role keys.
-- Run this file first, then optionally supabase/seed.sql for starter content.
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  subtitle text default '',
  location text default '',
  category text default 'Sky Residences',
  status text not null default 'draft' check (status in ('draft', 'published')),
  featured boolean not null default false,
  price_label text default 'Price on Private Request',
  configuration text default '',
  hero_image text default '',
  hero_video text default '',
  short_description text default '',
  description text default '',
  exterior text default '',
  interior text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Project Media (images & videos)
create table if not exists public.project_media (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  url text not null,
  video_url text default '',
  caption text default '',
  category text default 'interior',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 3. Project Amenities
create table if not exists public.project_amenities (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  detail text default '',
  sort_order integer not null default 0
);

-- 4. Project Specifications
create table if not exists public.project_specifications (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  label text not null,
  value text not null,
  sort_order integer not null default 0
);

-- 5. Project Floor Plans
create table if not exists public.project_floor_plans (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  area text default '',
  bedrooms text default '',
  notes text default '',
  image_url text default '',
  sort_order integer not null default 0
);

-- 6. Inquiries
create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text not null,
  visit_date date,
  project_slug text default '',
  project_name text default '',
  floor_number text,
  message text not null,
  status text not null default 'new' check (status in ('new', 'contacted', 'scheduled', 'archived')),
  created_at timestamptz not null default now()
);

-- 7. Admin Users (maps Supabase Auth users allowed to manage content)
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  role text not null default 'admin' check (role in ('admin', 'editor')),
  created_at timestamptz not null default now()
);

-- 8. Site Settings (single-row table)
create table if not exists public.site_settings (
  id uuid primary key default gen_random_uuid(),
  brand_name text default 'Aurelia Estates',
  brand_tagline text default 'Elevated Architectural Living',
  contact_email text default '',
  contact_phone text default '',
  whatsapp text default '',
  form_endpoint text default '',
  office_address text default '',
  updated_at timestamptz not null default now()
);

-- Guarantee a single settings row even on databases created before this column existed.
alter table public.site_settings add column if not exists singleton boolean not null default true;
create unique index if not exists site_settings_singleton_uniq on public.site_settings (singleton);

-- Keep updated_at fresh on edits
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

drop trigger if exists site_settings_set_updated_at on public.site_settings;
create trigger site_settings_set_updated_at
  before update on public.site_settings
  for each row execute function public.set_updated_at();

-- Helper: check whether current authenticated user is an authorized admin.
-- SECURITY DEFINER + pinned search_path avoids recursive RLS evaluation.
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users where user_id = auth.uid()
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- Enable Row Level Security across ALL tables
alter table public.projects enable row level security;
alter table public.project_media enable row level security;
alter table public.project_amenities enable row level security;
alter table public.project_specifications enable row level security;
alter table public.project_floor_plans enable row level security;
alter table public.inquiries enable row level security;
alter table public.admin_users enable row level security;
alter table public.site_settings enable row level security;

-- Table privileges (defense in depth alongside RLS).
-- Revoke Supabase's default broad grants first, then re-grant minimally:
--   anon          -> read public content + submit an enquiry (nothing else)
--   authenticated -> RLS-gated CRUD (only rows allowed by public.is_admin() pass)
grant usage on schema public to anon, authenticated;
revoke all on public.projects, public.project_media, public.project_amenities,
  public.project_specifications, public.project_floor_plans, public.inquiries,
  public.site_settings, public.admin_users
  from anon, authenticated;
grant select on public.projects, public.project_media, public.project_amenities,
  public.project_specifications, public.project_floor_plans, public.site_settings
  to anon, authenticated;
grant insert on public.inquiries to anon, authenticated;
grant select, insert, update, delete on public.projects, public.project_media,
  public.project_amenities, public.project_specifications, public.project_floor_plans,
  public.inquiries, public.site_settings, public.admin_users
  to authenticated;

-- ---- Policies (dropped & recreated so this script is safe to re-run) ----

-- Projects
drop policy if exists "Public read published projects" on public.projects;
create policy "Public read published projects" on public.projects
  for select using (status = 'published' or public.is_admin());

drop policy if exists "Admin write projects" on public.projects;
create policy "Admin write projects" on public.projects
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Project media
drop policy if exists "Public read media of published projects" on public.project_media;
create policy "Public read media of published projects" on public.project_media
  for select using (
    exists (select 1 from public.projects p where p.id = project_id and (p.status = 'published' or public.is_admin()))
  );
drop policy if exists "Admin write media" on public.project_media;
create policy "Admin write media" on public.project_media
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Amenities
drop policy if exists "Public read amenities of published projects" on public.project_amenities;
create policy "Public read amenities of published projects" on public.project_amenities
  for select using (
    exists (select 1 from public.projects p where p.id = project_id and (p.status = 'published' or public.is_admin()))
  );
drop policy if exists "Admin write amenities" on public.project_amenities;
create policy "Admin write amenities" on public.project_amenities
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Specifications
drop policy if exists "Public read specs of published projects" on public.project_specifications;
create policy "Public read specs of published projects" on public.project_specifications
  for select using (
    exists (select 1 from public.projects p where p.id = project_id and (p.status = 'published' or public.is_admin()))
  );
drop policy if exists "Admin write specs" on public.project_specifications;
create policy "Admin write specs" on public.project_specifications
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Floor plans
drop policy if exists "Public read floor plans of published projects" on public.project_floor_plans;
create policy "Public read floor plans of published projects" on public.project_floor_plans
  for select using (
    exists (select 1 from public.projects p where p.id = project_id and (p.status = 'published' or public.is_admin()))
  );
drop policy if exists "Admin write floor plans" on public.project_floor_plans;
create policy "Admin write floor plans" on public.project_floor_plans
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Inquiries: visitors may only create brand-new, reasonably sized enquiries.
-- Reading, updating status, and deleting are restricted to admins.
drop policy if exists "Public insert inquiries" on public.inquiries;
create policy "Public insert inquiries" on public.inquiries
  for insert to anon, authenticated
  with check (
    status = 'new'
    and char_length(btrim(name)) between 1 and 200
    and char_length(btrim(email)) between 3 and 320
    and email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    and char_length(btrim(phone)) between 1 and 40
    and char_length(btrim(message)) between 1 and 4000
    and char_length(coalesce(project_slug, '')) <= 120
    and char_length(coalesce(project_name, '')) <= 200
    and char_length(coalesce(floor_number, '')) <= 40
  );
drop policy if exists "Admin manage inquiries" on public.inquiries;
create policy "Admin manage inquiries" on public.inquiries
  for select to authenticated using (public.is_admin());
drop policy if exists "Admin update inquiries" on public.inquiries;
create policy "Admin update inquiries" on public.inquiries
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admin delete inquiries" on public.inquiries;
create policy "Admin delete inquiries" on public.inquiries
  for delete to authenticated using (public.is_admin());

-- Site settings: public read, admin write
drop policy if exists "Public read site settings" on public.site_settings;
create policy "Public read site settings" on public.site_settings
  for select using (true);
drop policy if exists "Admin write site settings" on public.site_settings;
create policy "Admin write site settings" on public.site_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Admin users: only admins can view (insert admin rows manually via SQL Editor)
drop policy if exists "Admin read admin_users" on public.admin_users;
create policy "Admin read admin_users" on public.admin_users
  for select to authenticated using (public.is_admin());

-- ============================================================================
-- Storage: public "project-media" bucket with admin-only writes
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'project-media',
  'project-media',
  true,
  52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'video/mp4', 'video/webm']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read project media files" on storage.objects;
create policy "Public read project media files" on storage.objects
  for select using (bucket_id = 'project-media');

drop policy if exists "Admin upload project media files" on storage.objects;
create policy "Admin upload project media files" on storage.objects
  for insert to authenticated with check (bucket_id = 'project-media' and public.is_admin());

drop policy if exists "Admin update project media files" on storage.objects;
create policy "Admin update project media files" on storage.objects
  for update to authenticated
  using (bucket_id = 'project-media' and public.is_admin())
  with check (bucket_id = 'project-media' and public.is_admin());

drop policy if exists "Admin delete project media files" on storage.objects;
create policy "Admin delete project media files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'project-media' and public.is_admin());
