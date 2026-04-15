alter table public.profiles
add column if not exists application_profile jsonb not null default '{}'::jsonb;

notify pgrst, 'reload schema';
