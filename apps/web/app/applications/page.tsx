import { PageShell } from "@/components/page-shell";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import { SetupNotice } from "@/components/setup-notice";
import { hasSupabaseClientEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { ApplicationWithJobRow } from "@/lib/types";
import { redirect } from "next/navigation";

export default async function ApplicationsPage() {
  if (!hasSupabaseClientEnv()) {
    return (
      <PageShell
        eyebrow="Applications"
        title="Monitor apply pipeline statuses"
        description="The applications page is rendering locally. Connect Supabase to see queued and processed applications."
      >
        <SetupNotice
          title="Applications preview is ready"
          description="This page now opens cleanly in local preview mode. After Supabase is configured, it will show live application statuses from the current worker flow."
        />
      </PageShell>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: applications } = await supabase
    .from("applications")
    .select(
      "id, job_post_id, status, created_at, applied_at, last_error, job_posts(company_name, title, location)",
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const rows = (applications as ApplicationWithJobRow[] | null) ?? [];

  return (
    <PageShell
      eyebrow="Applications"
      title="Monitor apply pipeline statuses"
      description="Applications are queued from the jobs page and updated by the worker. This view refreshes automatically when statuses change."
    >
      <RealtimeRefresh userId={user.id} tables={["applications", "automation_tasks"]} />
      <div className="space-y-4">
        {rows.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-line bg-white/70 p-8 text-sm text-slate-600">
            No applications yet. Queue one from the jobs page.
          </div>
        ) : (
          rows.map((application) => (
            <article key={application.id} className="rounded-3xl border border-line bg-white/90 p-6 shadow-sm">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-ink">
                    {application.job_posts?.title ?? "Unknown role"}
                  </h2>
                  <p className="text-sm text-slate-600">
                    {application.job_posts?.company_name ?? "Unknown company"}
                    {application.job_posts?.location ? ` • ${application.job_posts.location}` : ""}
                  </p>
                </div>
                <span className="rounded-full bg-sand px-3 py-1 text-sm font-semibold text-amber-700">
                  {application.status}
                </span>
              </div>
              {application.last_error ? (
                <p className="mt-4 text-sm text-rose-600">{application.last_error}</p>
              ) : null}
            </article>
          ))
        )}
      </div>
    </PageShell>
  );
}
