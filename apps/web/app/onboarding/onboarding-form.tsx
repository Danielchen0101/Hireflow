"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { ProfileRow, UserPreferencesRow } from "@/lib/types";

type OnboardingFormProps = {
  userId: string;
  email: string;
  profile: ProfileRow | null;
  preferences: UserPreferencesRow | null;
};

function parseList(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function OnboardingForm({
  userId,
  email,
  profile,
  preferences,
}: OnboardingFormProps) {
  const router = useRouter();
  const supabase = createClient();
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    fullName: profile?.full_name ?? "",
    major: profile?.major ?? "",
    graduationDate: profile?.graduation_date ?? "",
    skills: preferences?.skills.join(", ") ?? "",
    preferredRoles: preferences?.preferred_roles.join(", ") ?? "",
    preferredLocations: preferences?.preferred_locations.join(", ") ?? "",
    visaPreference: profile?.visa_sponsorship_preference ?? "",
  });

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setMessage(null);

    const { error: profileError } = await supabase.from("profiles").upsert({
      id: userId,
      email,
      full_name: formData.fullName,
      major: formData.major,
      graduation_date: formData.graduationDate || null,
      visa_sponsorship_preference: formData.visaPreference,
      onboarding_completed: true,
    });

    if (profileError) {
      setMessage(profileError.message);
      setIsSaving(false);
      return;
    }

    const { error: preferencesError } = await supabase.from("user_preferences").upsert({
      user_id: userId,
      skills: parseList(formData.skills),
      preferred_roles: parseList(formData.preferredRoles),
      preferred_locations: parseList(formData.preferredLocations),
    });

    if (preferencesError) {
      setMessage(preferencesError.message);
      setIsSaving(false);
      return;
    }

    setMessage("Profile saved.");
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
      <label className="space-y-2 rounded-3xl border border-line bg-white/90 p-5 shadow-sm">
        <span className="text-sm font-semibold text-ink">Name</span>
        <input
          value={formData.fullName}
          onChange={(event) => setFormData((current) => ({ ...current, fullName: event.target.value }))}
          className="w-full rounded-2xl border border-line px-4 py-3 outline-none"
          placeholder="Ada Lovelace"
          required
        />
      </label>
      <label className="space-y-2 rounded-3xl border border-line bg-white/90 p-5 shadow-sm">
        <span className="text-sm font-semibold text-ink">Email</span>
        <input value={email} disabled className="w-full rounded-2xl border border-line bg-slate-50 px-4 py-3 text-slate-500" />
      </label>
      <label className="space-y-2 rounded-3xl border border-line bg-white/90 p-5 shadow-sm">
        <span className="text-sm font-semibold text-ink">Major</span>
        <input
          value={formData.major}
          onChange={(event) => setFormData((current) => ({ ...current, major: event.target.value }))}
          className="w-full rounded-2xl border border-line px-4 py-3 outline-none"
          placeholder="Computer Science"
        />
      </label>
      <label className="space-y-2 rounded-3xl border border-line bg-white/90 p-5 shadow-sm">
        <span className="text-sm font-semibold text-ink">Graduation date</span>
        <input
          type="date"
          value={formData.graduationDate}
          onChange={(event) =>
            setFormData((current) => ({ ...current, graduationDate: event.target.value }))
          }
          className="w-full rounded-2xl border border-line px-4 py-3 outline-none"
        />
      </label>
      <label className="space-y-2 rounded-3xl border border-line bg-white/90 p-5 shadow-sm">
        <span className="text-sm font-semibold text-ink">Skills</span>
        <textarea
          value={formData.skills}
          onChange={(event) => setFormData((current) => ({ ...current, skills: event.target.value }))}
          className="min-h-28 w-full rounded-2xl border border-line px-4 py-3 outline-none"
          placeholder="Python, SQL, React"
        />
      </label>
      <label className="space-y-2 rounded-3xl border border-line bg-white/90 p-5 shadow-sm">
        <span className="text-sm font-semibold text-ink">Preferred roles</span>
        <textarea
          value={formData.preferredRoles}
          onChange={(event) =>
            setFormData((current) => ({ ...current, preferredRoles: event.target.value }))
          }
          className="min-h-28 w-full rounded-2xl border border-line px-4 py-3 outline-none"
          placeholder="Software Engineer Intern, Backend Engineer"
        />
      </label>
      <label className="space-y-2 rounded-3xl border border-line bg-white/90 p-5 shadow-sm">
        <span className="text-sm font-semibold text-ink">Preferred locations</span>
        <textarea
          value={formData.preferredLocations}
          onChange={(event) =>
            setFormData((current) => ({ ...current, preferredLocations: event.target.value }))
          }
          className="min-h-28 w-full rounded-2xl border border-line px-4 py-3 outline-none"
          placeholder="New York, Remote"
        />
      </label>
      <label className="space-y-2 rounded-3xl border border-line bg-white/90 p-5 shadow-sm">
        <span className="text-sm font-semibold text-ink">Visa / sponsorship preference</span>
        <input
          value={formData.visaPreference}
          onChange={(event) =>
            setFormData((current) => ({ ...current, visaPreference: event.target.value }))
          }
          className="w-full rounded-2xl border border-line px-4 py-3 outline-none"
          placeholder="Requires sponsorship"
        />
      </label>
      <div className="md:col-span-2">
        {message ? <p className="mb-3 text-sm text-slate-600">{message}</p> : null}
        <button
          type="submit"
          disabled={isSaving}
          className="rounded-2xl bg-accent px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {isSaving ? "Saving..." : "Save and continue"}
        </button>
      </div>
    </form>
  );
}
