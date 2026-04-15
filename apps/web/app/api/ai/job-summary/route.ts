import { NextResponse } from "next/server";
import { generateJobSummary } from "@/lib/ai/gemini";
import { hasSupabaseClientEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { GreenhouseJobDetail, GreenhouseJobSummary, ProfileRow, UserPreferencesRow } from "@/lib/types";

type JobSummaryRequestBody = {
  job?: GreenhouseJobSummary;
  detail?: GreenhouseJobDetail | null;
};

function isValidJobSummaryRequest(body: JobSummaryRequestBody): body is {
  job: GreenhouseJobSummary;
  detail?: GreenhouseJobDetail | null;
} {
  return (
    typeof body === "object" &&
    body !== null &&
    typeof body.job?.id === "number" &&
    typeof body.job?.title === "string" &&
    body.job.title.trim().length > 0
  );
}

export async function POST(request: Request) {
  const isLocalQaPreview =
    process.env.NODE_ENV !== "production" && new URL(request.url).searchParams.get("qaPreview") === "1";
  let body: JobSummaryRequestBody;

  try {
    body = (await request.json()) as JobSummaryRequestBody;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
  }

  if (!isValidJobSummaryRequest(body)) {
    return NextResponse.json({ ok: false, error: "Job details are required." }, { status: 400 });
  }

  try {
    let profile: ProfileRow | null = null;
    let preferences: UserPreferencesRow | null = null;
    let email: string | null = null;

    if (hasSupabaseClientEnv() && !isLocalQaPreview) {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
      }

      const [profileResult, preferencesResult] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, email, full_name, major, graduation_date, visa_sponsorship_preference, onboarding_completed, application_profile")
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("user_preferences")
          .select("user_id, skills, preferred_roles, preferred_locations")
          .eq("user_id", user.id)
          .maybeSingle(),
      ]);

      profile = (profileResult.data as ProfileRow | null) ?? null;
      preferences = (preferencesResult.data as UserPreferencesRow | null) ?? null;
      email = user.email ?? null;
    }

    const data = await generateJobSummary({
      job: body.job,
      detail: body.detail ?? null,
      profile,
      preferences,
      resume: null,
      email,
    });

    return NextResponse.json({ ok: true, data });
  } catch (error) {
    console.error("[ai/job-summary] Failed to generate AI summary.", error);

    return NextResponse.json(
      {
        ok: false,
        error: "AI summary is unavailable right now.",
      },
      { status: 500 },
    );
  }
}
