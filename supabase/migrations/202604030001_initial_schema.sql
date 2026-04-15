create extension if not exists "pgcrypto";

create type public.application_status as enum (
  'pending',
  'running',
  'submitted',
  'failed',
  'needs_review',
  'updated'
);

create type public.automation_task_status as enum (
  'pending',
  'running',
  'completed',
  'failed'
);

create type public.automation_task_type as enum (
  'apply_job'
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text,
  major text,
  graduation_date date,
  visa_sponsorship_preference text,
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.user_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  skills text[] not null default '{}',
  preferred_roles text[] not null default '{}',
  preferred_locations text[] not null default '{}',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  file_name text not null,
  storage_bucket text not null default 'resumes',
  storage_path text not null,
  file_size_bytes integer,
  mime_type text not null default 'application/pdf',
  is_default boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, storage_path)
);

create table public.job_posts (
  id uuid primary key default gen_random_uuid(),
  source text not null default 'manual',
  external_job_id text,
  company_name text not null,
  title text not null,
  location text,
  employment_type text,
  apply_url text not null,
  description text,
  major_keywords text[] not null default '{}',
  skill_keywords text[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (source, external_job_id)
);

create table public.job_matches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  job_post_id uuid not null references public.job_posts (id) on delete cascade,
  score integer not null check (score >= 0 and score <= 100),
  matched_major boolean not null default false,
  matched_skills text[] not null default '{}',
  matched_keywords text[] not null default '{}',
  explanation text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, job_post_id)
);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  job_post_id uuid not null references public.job_posts (id) on delete cascade,
  resume_id uuid references public.resumes (id) on delete set null,
  status public.application_status not null default 'pending',
  applied_at timestamptz,
  last_error text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, job_post_id)
);

create table public.application_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  status public.application_status not null,
  message text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create table public.automation_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  application_id uuid not null references public.applications (id) on delete cascade,
  task_type public.automation_task_type not null default 'apply_job',
  status public.automation_task_status not null default 'pending',
  attempts integer not null default 0,
  max_attempts integer not null default 3,
  last_error text,
  payload jsonb not null default '{}'::jsonb,
  locked_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index job_posts_active_idx on public.job_posts (is_active, created_at desc);
create index job_matches_user_score_idx on public.job_matches (user_id, score desc);
create index applications_user_status_idx on public.applications (user_id, status, created_at desc);
create index application_events_application_idx on public.application_events (application_id, created_at desc);
create index automation_tasks_status_idx on public.automation_tasks (status, created_at asc);

create trigger set_profiles_updated_at
before update on public.profiles
for each row
execute function public.set_updated_at();

create trigger set_user_preferences_updated_at
before update on public.user_preferences
for each row
execute function public.set_updated_at();

create trigger set_resumes_updated_at
before update on public.resumes
for each row
execute function public.set_updated_at();

create trigger set_job_posts_updated_at
before update on public.job_posts
for each row
execute function public.set_updated_at();

create trigger set_job_matches_updated_at
before update on public.job_matches
for each row
execute function public.set_updated_at();

create trigger set_applications_updated_at
before update on public.applications
for each row
execute function public.set_updated_at();

create trigger set_automation_tasks_updated_at
before update on public.automation_tasks
for each row
execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.resumes enable row level security;
alter table public.job_posts enable row level security;
alter table public.job_matches enable row level security;
alter table public.applications enable row level security;
alter table public.application_events enable row level security;
alter table public.automation_tasks enable row level security;

create policy "Users can read own profile"
on public.profiles
for select
using (auth.uid() = id);

create policy "Users can insert own profile"
on public.profiles
for insert
with check (auth.uid() = id);

create policy "Users can update own profile"
on public.profiles
for update
using (auth.uid() = id);

create policy "Users can manage own preferences"
on public.user_preferences
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can manage own resumes"
on public.resumes
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Authenticated users can read active jobs"
on public.job_posts
for select
using (auth.role() = 'authenticated');

create policy "Users can manage own matches"
on public.job_matches
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can manage own applications"
on public.applications
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can read events for own applications"
on public.application_events
for select
using (
  exists (
    select 1
    from public.applications
    where public.applications.id = application_id
      and public.applications.user_id = auth.uid()
  )
);

create policy "Users can insert events for own applications"
on public.application_events
for insert
with check (
  exists (
    select 1
    from public.applications
    where public.applications.id = application_id
      and public.applications.user_id = auth.uid()
  )
);

create policy "Users can read own automation tasks"
on public.automation_tasks
for select
using (auth.uid() = user_id);

create policy "Users can insert own automation tasks"
on public.automation_tasks
for insert
with check (auth.uid() = user_id);

notify pgrst, 'reload schema';
