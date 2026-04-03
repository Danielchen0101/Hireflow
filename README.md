# JobPilot

JobPilot is a low-cost MVP for an automated job application platform built as a local-first monorepo. The current scaffold combines a Next.js frontend, Supabase for auth/data/storage/realtime, and a lightweight Python worker that polls queued application tasks and runs a placeholder Playwright flow, with the goal of keeping the first version simple, cheap, and easy to run without extra infrastructure.

## Core Features Implemented So Far

- Next.js app scaffold with App Router, TypeScript, Tailwind CSS, shared layout, and core navigation
- Routes for `/`, `/login`, `/onboarding`, `/dashboard`, `/jobs`, `/applications`, and `/settings`
- Supabase email/password auth wiring with protected routes
- Onboarding form that saves profile data and user preferences to Supabase
- Resume PDF upload to Supabase Storage with file metadata stored in Postgres
- Initial Supabase schema for profiles, preferences, resumes, job posts, matches, applications, events, and automation tasks
- Mock job seeding flow for the jobs page
- Basic keyword-based matching using major, skills, preferred roles, and preferred locations
- Apply action that creates an application, event log entry, and queued automation task
- Dashboard and applications pages wired to database-backed data with simple Supabase Realtime refreshes
- FastAPI worker with a health endpoint, polling loop, task processing flow, and placeholder Playwright browser step

## Tech Stack

- Frontend: Next.js 15, React 19, TypeScript
- Styling: Tailwind CSS
- Backend and data platform: Supabase Auth, Postgres, Storage, Realtime
- Worker: Python, FastAPI, Playwright
- Repo layout: lightweight monorepo using npm workspaces

## Monorepo Structure

```text
.
├── apps/
│   └── web/                 # Next.js frontend
├── docs/
│   └── local-development.md
├── services/
│   └── worker/              # FastAPI + Playwright worker
├── supabase/
│   └── migrations/          # SQL schema
├── .env.example
├── package.json
└── README.md
```

## Local Development Setup

### Prerequisites

- Node.js 24+ and npm
- Python 3.11+ recommended
- A Supabase project

### Web App

1. Copy `.env.example` to `.env`.
2. Fill in the Supabase environment variables.
3. Install dependencies from the repo root:

```bash
npm install
```

4. Start the frontend:

```bash
npm run dev:web
```

The web app lives in `apps/web`.

## Required Environment Variables

Set these in the repo root `.env` file:

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_SUPABASE_RESUME_BUCKET=resumes
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_RESUME_BUCKET=resumes
WORKER_PORT=8000
```

Notes:

- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are required by the web app.
- `SUPABASE_SERVICE_ROLE_KEY` is required for privileged server actions and the worker.
- `NEXT_PUBLIC_SUPABASE_RESUME_BUCKET` defaults to `resumes` in the frontend.
- `SUPABASE_RESUME_BUCKET` is currently documented for worker/backend consistency, though the current worker scaffold does not use the bucket directly yet.

## Supabase Setup Steps

1. Create a Supabase project.
2. Open the SQL editor and apply the migration in `supabase/migrations/202604030001_initial_schema.sql`.
3. Create a storage bucket named `resumes`.
4. Enable Realtime for:
   - `applications`
   - `automation_tasks`
   - `job_matches`
5. Ensure email/password auth is enabled in Supabase Auth.

Current schema includes:

- `profiles`
- `user_preferences`
- `resumes`
- `job_posts`
- `job_matches`
- `applications`
- `application_events`
- `automation_tasks`

## Worker Setup Steps

From `services/worker`:

1. Create and activate a virtual environment.
2. Install Python dependencies:

```bash
pip install -r requirements.txt
```

3. Install the Playwright Chromium browser:

```bash
playwright install chromium
```

4. Start the worker:

```bash
uvicorn main:app --reload --port 8000
```

5. Check health:

```bash
curl http://localhost:8000/health
```

## Current MVP Flow

1. A user signs up or signs in on `/login`.
2. The user completes `/onboarding` with profile fields and job preferences.
3. The user uploads a resume PDF from `/settings`.
4. On `/jobs`, mock jobs can be seeded into the database.
5. The user refreshes matches to compute keyword-based scores against stored jobs.
6. The user clicks Apply on a matched job.
7. The app creates:
   - an `applications` row
   - an `application_events` row
   - an `automation_tasks` row
8. The Python worker polls pending tasks, marks the application as running, opens the target URL in a placeholder Playwright flow, and then marks the application as submitted or failed.
9. `/dashboard` and `/applications` refresh when relevant Supabase changes arrive.

## Known Limitations

- Dependencies are declared, but the repo has not been bootstrapped in this environment because package installation was not run here.
- The worker uses a placeholder Playwright pipeline. It does not perform site-specific form filling yet.
- Matching is intentionally simple and only uses major, skills, preferred roles, preferred locations, and job keywords.
- There is no admin ingestion pipeline for real job scraping yet.
- There are no automated tests yet.
- There is no logout flow in the UI yet.
- Storage bucket policies and any extra production hardening still need to be configured in Supabase.
- Realtime is implemented as route refreshes, not a more granular client-side state sync layer.

## Next Steps Roadmap

- Add a proper logout action and session-aware nav state
- Add better onboarding validation and UX polish
- Add storage bucket access policies and resume file management improvements
- Add a real job ingestion path beyond mock seed data
- Expand the matching logic with better keyword normalization and scoring controls
- Show application event history in the UI
- Strengthen worker task claiming and retry behavior
- Replace the placeholder Playwright step with site-specific apply adapters
- Add local test coverage for web logic, matching logic, and worker flows
- Prepare a simple cloud deployment path for the web app and worker
