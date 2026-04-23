create table public.application_answer_bank (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  provider text not null default 'unknown',
  source_type text not null default 'submitted_application',
  question_text text not null,
  normalized_question_key text not null,
  field_name text,
  field_type text not null default 'text',
  field_group text,
  answer_value text not null,
  option_labels text[] not null default '{}',
  provider_job_id text,
  company_name text,
  job_title text,
  learned_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, normalized_question_key)
);

create index application_answer_bank_user_updated_idx
on public.application_answer_bank (user_id, updated_at desc);

create trigger set_application_answer_bank_updated_at
before update on public.application_answer_bank
for each row
execute function public.set_updated_at();

alter table public.application_answer_bank enable row level security;

create policy "Users can manage own application answer bank"
on public.application_answer_bank
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

notify pgrst, 'reload schema';
