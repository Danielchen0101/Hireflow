# JobPilot Local Development

## Web

1. Copy `.env.example` to `.env`.
2. Fill in your Supabase URL, anon key, and service role key.
3. Install Node dependencies.
4. Run `npm run dev:web` from the repo root.

## Supabase

1. Create a Supabase project on the free tier.
2. Apply the SQL migration in `supabase/migrations`.
3. Create a storage bucket named `resumes`.
4. Enable Realtime for `applications`, `automation_tasks`, and `job_matches`.

## Worker

1. Create a virtual environment inside `services/worker`.
2. Install `requirements.txt`.
3. Install Playwright browsers with `playwright install chromium`.
4. Run `uvicorn main:app --reload --port 8000` from `services/worker`.
