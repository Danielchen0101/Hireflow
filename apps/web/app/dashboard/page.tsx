import { PageShell } from "@/components/page-shell";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import { SetupNotice } from "@/components/setup-notice";
import { hasSupabaseClientEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { ApplicationWithJobRow } from "@/lib/types";
import { redirect } from "next/navigation";

export default async function DashboardPage() {
  if (!hasSupabaseClientEnv()) {
    return (
      <PageShell
        eyebrow="Overview"
        title="Track automation activity in one place"
        description="The dashboard UI is available locally. Connect Supabase to unlock live application data."
      >
        <SetupNotice
          title="Dashboard preview is ready"
          description="The page shell and styling are loading correctly. Once local Supabase environment variables are configured, this page will show real match counts and application status data."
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

  const [
    { count: matchCount },
    { count: pendingCount },
    { count: submittedCount },
    { count: reviewCount },
    { data: applications },
  ] = await Promise.all([
    supabase.from("job_matches").select("job_post_id", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("applications").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "pending"),
    supabase.from("applications").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "submitted"),
    supabase.from("applications").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "needs_review"),
    supabase
      .from("applications")
      .select(
        "id, job_post_id, status, created_at, applied_at, last_error, job_posts(company_name, title, location)",
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const applicationRows = (applications as ApplicationWithJobRow[] | null) ?? [];
  const stats = [
    { label: "Matched jobs", value: String(matchCount ?? 0) },
    { label: "Pending applications", value: String(pendingCount ?? 0) },
    { label: "Submitted", value: String(submittedCount ?? 0) },
    { label: "Needs review", value: String(reviewCount ?? 0) },
  ];

  return (
    <PageShell
      eyebrow="Overview"
      title="Track automation activity in one place"
      description="This view uses simple Supabase Realtime refreshes so users can watch application status changes without extra infrastructure."
    >
      <RealtimeRefresh userId={user.id} tables={["applications", "automation_tasks", "job_matches"]} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-3xl border border-line bg-white/90 p-6 shadow-sm">
            <p className="text-sm text-slate-500">{stat.label}</p>
            <p className="mt-2 text-3xl font-semibold text-ink">{stat.value}</p>
          </div>
        ))}
      </div>
      <div className="rounded-3xl border border-line bg-white/90 p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-ink">Recent applications</h2>
        <div className="mt-4 space-y-4">
          {applicationRows.length === 0 ? (
            <p className="text-sm text-slate-500">No applications yet.</p>
          ) : (
            applicationRows.map((application) => (
              <div key={application.id} className="flex items-center justify-between gap-4 border-b border-line pb-4 last:border-none last:pb-0">
                <div>
                  <p className="font-medium text-ink">{application.job_posts?.title ?? "Unknown role"}</p>
                  <p className="text-sm text-slate-500">
                    {application.job_posts?.company_name ?? "Unknown company"}
                  </p>
                </div>
                <span className="rounded-full bg-sand px-3 py-1 text-sm font-semibold text-amber-700">
                  {application.status}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </PageShell>
  );
}
