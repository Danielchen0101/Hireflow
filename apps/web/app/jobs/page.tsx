import { PageShell } from "@/components/page-shell";
import { createClient } from "@/lib/supabase/server";
import type { ApplicationRow, JobMatchRow, JobPostRow } from "@/lib/types";
import { redirect } from "next/navigation";
import { ApplyButton, RefreshMatchesButton, SeedJobsButton } from "./job-actions";

export default async function JobsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: jobs }, { data: matches }, { data: applications }] = await Promise.all([
    supabase
      .from("job_posts")
      .select("id, company_name, title, location, employment_type, apply_url, description, major_keywords, skill_keywords")
      .eq("is_active", true)
      .order("created_at", { ascending: false }),
    supabase
      .from("job_matches")
      .select("job_post_id, score, matched_major, matched_skills, matched_keywords, explanation")
      .eq("user_id", user.id),
    supabase
      .from("applications")
      .select("id, job_post_id, status, created_at, applied_at, last_error")
      .eq("user_id", user.id),
  ]);

  const jobRows = (jobs as JobPostRow[] | null) ?? [];
  const matchRows = (matches as JobMatchRow[] | null) ?? [];
  const applicationRows = (applications as ApplicationRow[] | null) ?? [];

  const matchMap = new Map(matchRows.map((match) => [match.job_post_id, match]));
  const applicationMap = new Map(applicationRows.map((application) => [application.job_post_id, application]));

  return (
    <PageShell
      eyebrow="Jobs"
      title="Browse matched roles"
      description="Seed a small mock job set, compute cheap keyword-based match scores, and queue applications for the worker."
    >
      <div className="mb-6 flex flex-wrap gap-3">
        <SeedJobsButton />
        <RefreshMatchesButton />
      </div>
      <div className="space-y-4">
        {jobRows.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-line bg-white/70 p-8 text-sm text-slate-600">
            No jobs stored yet. Seed the mock dataset to populate `job_posts`.
          </div>
        ) : (
          jobRows.map((job) => {
            const match = matchMap.get(job.id);
            const application = applicationMap.get(job.id);

            return (
              <article
                key={job.id}
                className="flex flex-col gap-4 rounded-3xl border border-line bg-white/90 p-6 shadow-sm"
              >
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div className="space-y-1">
                    <h2 className="text-lg font-semibold text-ink">{job.title}</h2>
                    <p className="text-sm text-slate-600">
                      {job.company_name}
                      {job.location ? ` • ${job.location}` : ""}
                    </p>
                    <p className="text-sm text-slate-500">{job.employment_type}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-sand px-3 py-1 text-sm font-semibold text-amber-700">
                      Match {match?.score ?? 0}%
                    </span>
                    <ApplyButton jobPostId={job.id} disabled={Boolean(application)} />
                  </div>
                </div>
                <p className="text-sm text-slate-600">{job.description}</p>
                <div className="flex flex-wrap gap-2 text-xs text-slate-500">
                  {match?.matched_skills.map((skill) => (
                    <span key={skill} className="rounded-full border border-line px-3 py-1">
                      {skill}
                    </span>
                  ))}
                  {match?.matched_keywords.map((keyword) => (
                    <span key={keyword} className="rounded-full border border-line px-3 py-1">
                      {keyword}
                    </span>
                  ))}
                </div>
                {application ? (
                  <p className="text-sm font-medium text-slate-600">
                    Application status: {application.status}
                  </p>
                ) : null}
              </article>
            );
          })
        )}
      </div>
    </PageShell>
  );
}
