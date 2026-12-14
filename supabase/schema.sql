-- Admission Scholar — Supabase PostgreSQL Schema
-- Run this script in your Supabase project's SQL Editor.

create extension if not exists pgcrypto;

-- 1. Core Colleges Table (designed to scale to 10,000+ AISHE / NIRF institutions)
create table if not exists public.colleges (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  short_name text,
  city text not null,
  state text not null,
  country text not null default 'India',
  ownership text not null check (ownership in ('Government', 'Private', 'Deemed', 'Autonomous')),
  established_year integer,
  nirf_rank integer,
  nirf_category text,
  rating_avg numeric(3, 2) not null default 0,
  review_count integer not null default 0,
  streams text[] not null default '{}',
  exams_accepted text[] not null default '{}',
  total_fees_min integer, -- in INR
  total_fees_max integer, -- in INR
  avg_package_lpa numeric(5, 2),
  highest_package_lpa numeric(6, 2),
  website text,
  brochure_url text,
  approvals text[] not null default '{}',
  highlights text[] not null default '{}',
  overview text,
  campus_size text,
  hostel_available boolean not null default true,
  scholarship_available boolean not null default true,
  aishe_code text,
  category text,
  institution_type text,
  affiliating_university text,
  location_area text,
  data_source text not null default 'curated',
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Alter support for existing deployments
alter table public.colleges add column if not exists category text;
alter table public.colleges add column if not exists institution_type text;
alter table public.colleges add column if not exists affiliating_university text;
alter table public.colleges add column if not exists location_area text;
alter table public.colleges add column if not exists data_source text not null default 'curated';

-- Fast search & filter indexes for 10,000+ to 70,000+ records
create index if not exists idx_colleges_state on public.colleges (state);
create index if not exists idx_colleges_ownership on public.colleges (ownership);
create index if not exists idx_colleges_category on public.colleges (category);
create index if not exists idx_colleges_nirf on public.colleges (nirf_rank nulls last);
create index if not exists idx_colleges_rating on public.colleges (rating_avg desc);
create unique index if not exists idx_colleges_aishe_code on public.colleges (aishe_code) where aishe_code is not null;
create index if not exists idx_colleges_streams on public.colleges using gin (streams);
create index if not exists idx_colleges_exams on public.colleges using gin (exams_accepted);
create index if not exists idx_colleges_fts on public.colleges using gin (
  to_tsvector('english', coalesce(name, '') || ' ' || coalesce(short_name, '') || ' ' || coalesce(city, '') || ' ' || coalesce(state, ''))
);

-- 2. Courses & Fee Structures
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  name text not null,
  degree text not null,
  stream text not null,
  duration text not null,
  total_fees integer,
  eligibility text,
  intake integer,
  exam_required text,
  created_at timestamptz not null default now()
);

create index if not exists idx_courses_college on public.courses (college_id);

-- 3. Entrance Exam Cutoffs
create table if not exists public.cutoffs (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  exam_name text not null,
  program text not null,
  category text not null default 'General',
  year integer not null default 2025,
  closing_rank text,
  percentile_or_score text,
  created_at timestamptz not null default now()
);

create index if not exists idx_cutoffs_college on public.cutoffs (college_id);

-- 4. Scholarships
create table if not exists public.scholarships (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  title text not null,
  provider text not null,
  amount_summary text not null,
  eligibility text,
  deadline text,
  apply_url text,
  created_at timestamptz not null default now()
);

create index if not exists idx_scholarships_college on public.scholarships (college_id);

-- 5. Parametric Student Reviews
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  author_name text not null,
  program text,
  graduation_year integer,
  overall_rating numeric(2, 1) not null check (overall_rating between 1 and 5),
  academics_rating numeric(2, 1) check (academics_rating between 1 and 5),
  placements_rating numeric(2, 1) check (placements_rating between 1 and 5),
  infra_rating numeric(2, 1) check (infra_rating between 1 and 5),
  campus_rating numeric(2, 1) check (campus_rating between 1 and 5),
  title text not null,
  pros text,
  cons text,
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_reviews_college on public.reviews (college_id, created_at desc);

-- Automatically update college rating_avg and review_count on new reviews
create or replace function public.refresh_college_rating()
returns trigger
language plpgsql
security definer
as $$
begin
  update public.colleges
  set
    rating_avg = coalesce((select round(avg(overall_rating)::numeric, 2) from public.reviews where college_id = new.college_id), 0),
    review_count = (select count(*) from public.reviews where college_id = new.college_id)
  where id = new.college_id;
  return new;
end;
$$;

drop trigger if exists trg_refresh_college_rating on public.reviews;
create trigger trg_refresh_college_rating
after insert or update or delete on public.reviews
for each row execute function public.refresh_college_rating();

-- 6. Community Q&A
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  author_name text not null,
  question text not null,
  answer text,
  answered_by text,
  created_at timestamptz not null default now()
);

create index if not exists idx_questions_college on public.questions (college_id, created_at desc);

-- 7. Common Application Form (CAF) Submissions
create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null,
  phone text not null,
  target_stream text not null,
  exam_name text,
  exam_score text,
  preferred_city text,
  college_slugs text[] not null default '{}',
  notes text,
  status text not null default 'submitted',
  created_at timestamptz not null default now()
);

-- 8. Admin Allowlist (governs all write/PII policies via public.is_admin())
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.admin_users where user_id = auth.uid()
  );
$$;

-- Row Level Security (RLS)
alter table public.colleges enable row level security;
alter table public.courses enable row level security;
alter table public.cutoffs enable row level security;
alter table public.scholarships enable row level security;
alter table public.reviews enable row level security;
alter table public.questions enable row level security;
alter table public.applications enable row level security;
alter table public.admin_users enable row level security;

-- Public read access for directory tables
drop policy if exists "Public read colleges" on public.colleges;
create policy "Public read colleges" on public.colleges for select using (true);

drop policy if exists "Public read courses" on public.courses;
create policy "Public read courses" on public.courses for select using (true);

drop policy if exists "Public read cutoffs" on public.cutoffs;
create policy "Public read cutoffs" on public.cutoffs for select using (true);

drop policy if exists "Public read scholarships" on public.scholarships;
create policy "Public read scholarships" on public.scholarships for select using (true);

drop policy if exists "Public read reviews" on public.reviews;
create policy "Public read reviews" on public.reviews for select using (true);

drop policy if exists "Public read questions" on public.questions;
create policy "Public read questions" on public.questions for select using (true);

-- Public community submissions (reviews, Q&A, applications)
drop policy if exists "Public insert reviews" on public.reviews;
create policy "Public insert reviews" on public.reviews for insert with check (true);

drop policy if exists "Public insert questions" on public.questions;
create policy "Public insert questions" on public.questions for insert with check (true);

drop policy if exists "Public insert applications" on public.applications;
create policy "Public insert applications" on public.applications for insert with check (true);

-- Admin-only management policies (strictly enforced via public.is_admin())
drop policy if exists "Authenticated manage colleges" on public.colleges;
create policy "Authenticated manage colleges" on public.colleges for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Authenticated manage courses" on public.courses;
create policy "Authenticated manage courses" on public.courses for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Authenticated manage cutoffs" on public.cutoffs;
create policy "Authenticated manage cutoffs" on public.cutoffs for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Authenticated manage scholarships" on public.scholarships;
create policy "Authenticated manage scholarships" on public.scholarships for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin manage applications" on public.applications;
create policy "Admin manage applications" on public.applications for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin manage reviews" on public.reviews;
create policy "Admin manage reviews" on public.reviews for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin delete reviews" on public.reviews;
create policy "Admin delete reviews" on public.reviews for delete to authenticated using (public.is_admin());

drop policy if exists "Admin manage questions" on public.questions;
create policy "Admin manage questions" on public.questions for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin delete questions" on public.questions;
create policy "Admin delete questions" on public.questions for delete to authenticated using (public.is_admin());

-- Explicit role grants (required when applying schema via psql / CI)
grant usage on schema public to anon, authenticated;
grant select on public.colleges, public.courses, public.cutoffs, public.scholarships, public.reviews, public.questions to anon, authenticated;
grant insert on public.reviews, public.questions, public.applications to anon, authenticated;
grant all on public.colleges, public.courses, public.cutoffs, public.scholarships, public.applications to authenticated;
grant update, delete on public.reviews, public.questions to authenticated;
grant execute on function public.is_admin() to authenticated;

-- Fast aggregated facets RPC for 10,000+ to 72,000+ institutions
create or replace function public.get_college_facets()
returns jsonb
language sql
stable
security definer
as $$
  select jsonb_build_object(
    'totalCount', (select count(*) from public.colleges),
    'states', coalesce((select jsonb_agg(s order by s) from (select distinct state as s from public.colleges where state is not null and state <> '') t), '[]'::jsonb),
    'ownerships', coalesce((select jsonb_agg(o order by o) from (select distinct ownership as o from public.colleges where ownership is not null) t), '[]'::jsonb),
    'categories', coalesce((select jsonb_agg(c order by c) from (select distinct category as c from public.colleges where category is not null and category <> '') t), '[]'::jsonb),
    'streams', coalesce((select jsonb_agg(st order by st) from (select distinct unnest(streams) as st from public.colleges) t where st is not null and st <> ''), '[]'::jsonb),
    'exams', coalesce((select jsonb_agg(ex order by ex) from (select distinct unnest(exams_accepted) as ex from public.colleges) t where ex is not null and ex <> ''), '[]'::jsonb)
  );
$$;

grant execute on function public.get_college_facets() to anon, authenticated;

