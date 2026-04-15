import { NextResponse } from "next/server";
import { generateApplicationDraft } from "@/lib/ai/gemini";
import { hasSupabaseClientEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type {
  AiStoredJobDraftInput,
  GreenhouseApplicationDraft,
  GreenhouseJobDetail,
  GreenhouseJobSummary,
  JobPostRow,
  ProfileRow,
  ResumeRow,
  UserPreferencesRow,
} from "@/lib/types";

type ApplicationDraftRequestBody = {
  source?: "greenhouse" | "stored";
  job?: GreenhouseJobSummary;
  detail?: GreenhouseJobDetail | null;
  existingDraft?: GreenhouseApplicationDraft | null;
  jobPostId?: string;
};

function isGreenhouseDraftRequest(body: ApplicationDraftRequestBody): body is {
  job: GreenhouseJobSummary;
  detail?: GreenhouseJobDetail | null;
  existingDraft?: GreenhouseApplicationDraft | null;
} {
  return (
    typeof body === "object" &&
    body !== null &&
    typeof body.job?.id === "number" &&
    typeof body.job?.title === "string" &&
    body.job.title.trim().length > 0
  );
}

function isStoredDraftRequest(body: ApplicationDraftRequestBody): body is {
  source: "stored";
  jobPostId: string;
} {
  return body.source === "stored" && typeof body.jobPostId === "string" && body.jobPostId.trim().length > 0;
}

function mapStoredJobDraftInput(job: JobPostRow): AiStoredJobDraftInput {
  return {
    id: job.id,
    title: job.title,
    companyName: job.company_name,
    location: job.location,
    employmentType: job.employment_type,
    applyUrl: job.apply_url,
    description: job.description,
    majorKeywords: job.major_keywords,
    skillKeywords: job.skill_keywords,
  };
}

export async function POST(request: Request) {
  const isLocalQaPreview =
    process.env.NODE_ENV !== "production" && new URL(request.url).searchParams.get("qaPreview") === "1";
  let body: ApplicationDraftRequestBody;

  try {
    body = (await request.json()) as ApplicationDraftRequestBody;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
  }

  if (!isGreenhouseDraftRequest(body) && !isStoredDraftRequest(body)) {
    return NextResponse.json({ ok: false, error: "Job details are required." }, { status: 400 });
  }

  try {
    let profile: ProfileRow | null = null;
    let preferences: UserPreferencesRow | null = null;
    let resume: ResumeRow | null = null;
    let email: string | null = null;
    let storedJob: JobPostRow | null = null;

    if (hasSupabaseClientEnv() && !isLocalQaPreview) {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
      }

      const [profileResult, preferencesResult, resumeResult, storedJobResult] = await Promise.all([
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
        supabase
          .from("resumes")
          .select("id, file_name, storage_path, file_size_bytes, mime_type, is_default, created_at")
          .eq("user_id", user.id)
          .eq("is_default", true)
          .maybeSingle(),
        isStoredDraftRequest(body)
          ? supabase
              .from("job_posts")
              .select(
                "id, company_name, title, location, employment_type, apply_url, description, major_keywords, skill_keywords",
              )
              .eq("id", body.jobPostId)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);

      profile = (profileResult.data as ProfileRow | null) ?? null;
      preferences = (preferencesResult.data as UserPreferencesRow | null) ?? null;
      resume = (resumeResult.data as ResumeRow | null) ?? null;
      email = user.email ?? null;
      storedJob = (storedJobResult.data as JobPostRow | null) ?? null;
    }

    if (isStoredDraftRequest(body)) {
      if (!storedJob) {
        return NextResponse.json({ ok: false, error: "Job details are unavailable." }, { status: 404 });
      }

      const data = await generateApplicationDraft({
        job: mapStoredJobDraftInput(storedJob),
        detail: null,
        existingDraft: null,
        profile,
        preferences,
        resume,
        email,
      });

      return NextResponse.json({ ok: true, data });
    }

    const data = await generateApplicationDraft({
      job: body.job,
      detail: body.detail ?? null,
      existingDraft: body.existingDraft ?? null,
      profile,
      preferences,
      resume,
      email,
    });

    return NextResponse.json({ ok: true, data });
  } catch (error) {
    console.error("[ai/application-draft] Failed to generate AI draft.", error);

    return NextResponse.json(
      {
        ok: false,
        error: "AI application draft is unavailable right now.",
      },
      { status: 500 },
    );
  }
}
