import { PageShell } from "@/components/page-shell";
import { SetupNotice } from "@/components/setup-notice";
import { hasSupabaseClientEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { ProfileRow, UserPreferencesRow } from "@/lib/types";
import { OnboardingForm } from "./onboarding-form";
import { redirect } from "next/navigation";

export default async function OnboardingPage() {
  if (!hasSupabaseClientEnv()) {
    return (
      <PageShell
        eyebrow="Profile"
        title="Collect user profile and preferences"
        description="The onboarding page is rendering locally. Connect Supabase to save profile and preference data."
      >
        <SetupNotice
          title="Profile setup preview is ready"
          description="This page can now be opened reliably in local preview mode. Once Supabase environment variables are configured, the onboarding form will read and save real user data."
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

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, major, graduation_date, visa_sponsorship_preference, onboarding_completed")
    .eq("id", user.id)
    .maybeSingle();

  const { data: preferences } = await supabase
    .from("user_preferences")
    .select("user_id, skills, preferred_roles, preferred_locations")
    .eq("user_id", user.id)
    .maybeSingle();

  return (
    <PageShell
      eyebrow="Profile"
      title="Collect user profile and preferences"
      description="Save the core data JobPilot needs for simple job matching and application automation."
    >
      <OnboardingForm
        userId={user.id}
        email={user.email ?? (profile as ProfileRow | null)?.email ?? ""}
        profile={(profile as ProfileRow | null) ?? null}
        preferences={(preferences as UserPreferencesRow | null) ?? null}
      />
    </PageShell>
  );
}
