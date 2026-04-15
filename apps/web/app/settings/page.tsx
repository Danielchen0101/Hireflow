import { PageShell } from "@/components/page-shell";
import { SetupNotice } from "@/components/setup-notice";
import { hasSupabaseClientEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function SettingsPage() {
  if (!hasSupabaseClientEnv()) {
    return (
      <PageShell
        eyebrow="Settings"
        title="Manage account, resume, and automation defaults"
        description="The settings page is rendering locally. Connect Supabase to enable resume uploads and persisted account settings."
      >
        <SetupNotice
          title="Settings preview is ready"
          description="This page shell is loading correctly. Once local Supabase credentials are present, resume upload and settings data will become active."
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

  return (
    <PageShell
      eyebrow="Settings"
      title="Manage workspace settings"
      description="Settings is reserved for account and workspace defaults. Resume and application profile details now live in Profile."
    >
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-3xl border border-line bg-white/90 p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-ink">Account</h2>
          <p className="mt-2 text-sm text-slate-600">
            Placeholder area for profile edits and sign-out controls.
          </p>
        </div>
        <div className="rounded-3xl border border-line bg-white/90 p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-ink">Application profile</h2>
          <p className="mt-2 text-sm text-slate-600">
            Manage your default resume, extracted profile fields, education, links, and job preferences from Profile.
          </p>
          <Link
            href="/profile"
            className="mt-5 inline-flex rounded-2xl bg-accent px-4 py-3 text-sm font-semibold text-white"
          >
            Open Profile
          </Link>
        </div>
      </div>
    </PageShell>
  );
}
