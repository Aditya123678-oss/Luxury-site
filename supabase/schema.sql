-- ============================================================================
-- Aurelia Estates — Production Supabase Schema & Row Level Security (RLS)
-- Safe to run in Supabase SQL Editor. Never expose service_role keys to client.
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

-- 8. Site Settings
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

-- Helper: check whether current authenticated user is an authorized admin
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.admin_users where user_id = auth.uid()
  );
$$;

-- Enable Row Level Security across ALL tables
alter table public.projects enable row level security;
alter table public.project_media enable row level security;
alter table public.project_amenities enable row level security;
alter table public.project_specifications enable row level security;
alter table public.project_floor_plans enable row level security;
alter table public.inquiries enable row level security;
alter table public.admin_users enable row level security;
alter table public.site_settings enable row level security;

-- Public read access for published projects & child tables
create policy "Public read published projects" on public.projects
  for select using (status = 'published' or public.is_admin());

create policy "Admin write projects" on public.projects
  for all using (public.is_admin()) with check (public.is_admin());

create policy "Public read media of published projects" on public.project_media
  for select using (
    exists (select 1 from public.projects p where p.id = project_id and (p.status = 'published' or public.is_admin()))
  );
create policy "Admin write media" on public.project_media
  for all using (public.is_admin()) with check (public.is_admin());

create policy "Public read amenities of published projects" on public.project_amenities
  for select using (
    exists (select 1 from public.projects p where p.id = project_id and (p.status = 'published' or public.is_admin()))
  );
create policy "Admin write amenities" on public.project_amenities
  for all using (public.is_admin()) with check (public.is_admin());

create policy "Public read specs of published projects" on public.project_specifications
  for select using (
    exists (select 1 from public.projects p where p.id = project_id and (p.status = 'published' or public.is_admin()))
  );
create policy "Admin write specs" on public.project_specifications
  for all using (public.is_admin()) with check (public.is_admin());

create policy "Public read floor plans of published projects" on public.project_floor_plans
  for select using (
    exists (select 1 from public.projects p where p.id = project_id and (p.status = 'published' or public.is_admin()))
  );
create policy "Admin write floor plans" on public.project_floor_plans
  for all using (public.is_admin()) with check (public.is_admin());

-- Inquiries: anyone can submit, only admins can view/update/delete
create policy "Public insert inquiries" on public.inquiries
  for insert with check (true);
create policy "Admin manage inquiries" on public.inquiries
  for select using (public.is_admin());
create policy "Admin update inquiries" on public.inquiries
  for update using (public.is_admin()) with check (public.is_admin());
create policy "Admin delete inquiries" on public.inquiries
  for delete using (public.is_admin());

-- Site settings: public read, admin write
create policy "Public read site settings" on public.site_settings
  for select using (true);
create policy "Admin write site settings" on public.site_settings
  for all using (public.is_admin()) with check (public.is_admin());

-- Admin users: only admins can view
create policy "Admin read admin_users" on public.admin_users
  for select using (public.is_admin());

-- Storage bucket note:
-- Create a public bucket named "project-media" in Supabase Storage.
-- Allow public SELECT and restrict INSERT/UPDATE/DELETE to public.is_admin().
