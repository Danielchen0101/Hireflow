import { PageShell } from "@/components/page-shell";
import { createClient } from "@/lib/supabase/server";
import type { ResumeRow } from "@/lib/types";
import { redirect } from "next/navigation";
import { ResumeUpload } from "./resume-upload";

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: resumes } = await supabase
    .from("resumes")
    .select("id, file_name, storage_path, file_size_bytes, mime_type, is_default, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  return (
    <PageShell
      eyebrow="Settings"
      title="Manage account, resume, and automation defaults"
      description="Settings will hold resume file metadata, auth actions, and worker-level preferences after the core flows are wired."
    >
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-3xl border border-line bg-white/90 p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-ink">Account</h2>
          <p className="mt-2 text-sm text-slate-600">
            Placeholder area for profile edits and sign-out controls.
          </p>
        </div>
        <ResumeUpload userId={user.id} resumes={(resumes as ResumeRow[] | null) ?? []} />
      </div>
    </PageShell>
  );
}
