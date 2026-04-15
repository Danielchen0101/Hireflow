import { PageShell } from "@/components/page-shell";
import { SetupNotice } from "@/components/setup-notice";
import { hasSupabaseClientEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { ProfileRow, ResumeRow, UserPreferencesRow } from "@/lib/types";
import { redirect } from "next/navigation";
import { ProfileForm } from "./profile-form";

function getDependencyIssue(
  label: string,
  error: { code?: string; message?: string; details?: string | null } | null,
) {
  if (!error) {
    return null;
  }

  if (error.code === "PGRST205") {
    return `${label} is not exposed in the current Supabase REST schema (${error.code}).`;
  }

  if (error.code === "PGRST204") {
    return `${label} is missing a selected column or relationship (${error.code}).`;
  }

  return `${label} query failed: ${error.message ?? "Unknown Supabase error."}`;
}

export default async function ProfilePage() {
  if (!hasSupabaseClientEnv()) {
    return (
      <PageShell
        eyebrow="Profile"
        title="Build your application-ready profile"
        description="The profile page is rendering locally. Connect Supabase to upload resumes and save profile details."
      >
        <SetupNotice
          title="Profile preview is ready"
          description="Once Supabase environment variables are configured, this page will store your resume, extracted details, and application profile fields."
          note="Local note: Supabase public environment variables are missing for the web app, so Profile is in preview mode only."
        />
      </PageShell>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/profile");
  }

  const [profileResult, preferencesResult, resumesResult] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("user_preferences")
      .select("user_id, skills, preferred_roles, preferred_locations")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("resumes")
      .select("id, file_name, storage_path, file_size_bytes, mime_type, is_default, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);
  const dependencyIssues = [
    getDependencyIssue("profiles", profileResult.error),
    getDependencyIssue("user_preferences", preferencesResult.error),
    getDependencyIssue("resumes", resumesResult.error),
  ].filter(Boolean);

  if (dependencyIssues.length > 0) {
    return (
      <PageShell
        eyebrow="Profile"
        title="Profile data dependency issue"
        description="JobPilot reached Supabase, but one or more profile queries failed. The page is showing the exact dependency issue instead of treating every error like a full database setup failure."
      >
        <SetupNotice
          title="Fix the specific Profile dependency"
          description={dependencyIssues.join(" ")}
          note="Frontend note: /profile now only shows this notice when an actual profiles, user_preferences, or resumes query fails."
        />
      </PageShell>
    );
  }

  return (
    <PageShell
      eyebrow="Profile"
      title="Build your application-ready profile"
      description="Keep your default resume, contact details, education, work preferences, and job targeting info in one place before you apply."
    >
      <ProfileForm
        userId={user.id}
        email={user.email ?? (profileResult.data as ProfileRow | null)?.email ?? ""}
        profile={(profileResult.data as ProfileRow | null) ?? null}
        preferences={(preferencesResult.data as UserPreferencesRow | null) ?? null}
        resumes={(resumesResult.data as ResumeRow[] | null) ?? []}
      />
    </PageShell>
  );
}
