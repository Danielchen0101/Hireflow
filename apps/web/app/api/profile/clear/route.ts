import { NextResponse } from "next/server";
import { resumeBucketName } from "@/lib/resume-storage";
import { createClient } from "@/lib/supabase/server";
import type { ProfileRow, ResumeRow, SupportingDocumentEntry } from "@/lib/types";

function normalizeDocumentEntries(value: ProfileRow["application_profile"]) {
  const entries = value?.documentEntries;
  return Array.isArray(entries) ? (entries as SupportingDocumentEntry[]) : [];
}

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const [profileResult, resumesResult] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("resumes")
      .select("id, storage_path")
      .eq("user_id", user.id),
  ]);

  if (profileResult.error) {
    return NextResponse.json({ error: profileResult.error.message }, { status: 400 });
  }

  if (resumesResult.error) {
    return NextResponse.json({ error: resumesResult.error.message }, { status: 400 });
  }

  const profile = (profileResult.data as ProfileRow | null) ?? null;
  const resumes = (resumesResult.data as Pick<ResumeRow, "id" | "storage_path">[] | null) ?? [];
  const documentEntries = normalizeDocumentEntries(profile?.application_profile ?? null);
  const storagePaths = Array.from(
    new Set(
      [...resumes.map((resume) => resume.storage_path), ...documentEntries.map((entry) => entry.storagePath)].filter(
        Boolean,
      ),
    ),
  );

  if (storagePaths.length > 0) {
    const storageResult = await supabase.storage.from(resumeBucketName).remove(storagePaths);

    if (storageResult.error) {
      console.error("Profile clear storage cleanup failed:", storageResult.error.message);
    }
  }

  const [profileUpdateResult, preferencesUpdateResult, resumesDeleteResult] = await Promise.all([
    supabase.from("profiles").upsert(
      {
        id: user.id,
        email: user.email ?? profile?.email ?? "",
        full_name: null,
        major: null,
        graduation_date: null,
        visa_sponsorship_preference: null,
        onboarding_completed: false,
        application_profile: {},
      },
      { onConflict: "id" },
    ),
    supabase.from("user_preferences").upsert(
      {
        user_id: user.id,
        skills: [],
        preferred_roles: [],
        preferred_locations: [],
      },
      { onConflict: "user_id" },
    ),
    supabase.from("resumes").delete().eq("user_id", user.id),
  ]);

  const firstError =
    profileUpdateResult.error ?? preferencesUpdateResult.error ?? resumesDeleteResult.error ?? null;

  if (firstError) {
    return NextResponse.json({ error: firstError.message }, { status: 400 });
  }

  return NextResponse.json({
    success: true,
    cleared: {
      profiles: true,
      userPreferences: true,
      resumes: resumes.length,
      documentFiles: storagePaths.length,
    },
  });
}
