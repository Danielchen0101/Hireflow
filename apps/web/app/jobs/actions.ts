"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { computeJobMatch } from "@/lib/matching";
import type { ApplicationRow, JobPostRow, ProfileRow, ResumeRow, UserPreferencesRow } from "@/lib/types";

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Unauthorized");
  }

  return { supabase, user };
}

function normalizeJobsReturnTo(value: string | null) {
  if (!value || !value.startsWith("/jobs")) {
    return "/jobs";
  }

  return value;
}

export async function refreshMatchesAction(formData: FormData) {
  const returnTo = normalizeJobsReturnTo(String(formData.get("returnTo") ?? ""));
  const { supabase, user } = await requireUser();

  const [{ data: profile }, { data: preferences }, { data: jobs }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, email, full_name, major, graduation_date, visa_sponsorship_preference, onboarding_completed")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("user_preferences")
      .select("user_id, skills, preferred_roles, preferred_locations")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("job_posts")
      .select("id, company_name, title, location, employment_type, apply_url, description, major_keywords, skill_keywords")
      .eq("is_active", true),
  ]);

  if (!profile || !jobs) {
    revalidatePath("/jobs");
    redirect(returnTo);
    return;
  }

  const typedProfile = profile as ProfileRow;
  const typedPreferences = (preferences as UserPreferencesRow | null) ?? {
    user_id: user.id,
    skills: [],
    preferred_roles: [],
    preferred_locations: [],
  };
  const typedJobs = jobs as JobPostRow[];

  const matches = typedJobs.map((job) => {
    const result = computeJobMatch(
      {
        major: typedProfile.major,
        skills: typedPreferences.skills,
        preferredRoles: typedPreferences.preferred_roles,
        preferredLocations: typedPreferences.preferred_locations,
      },
      {
        title: job.title,
        location: job.location,
        description: job.description,
        majorKeywords: job.major_keywords,
        skillKeywords: job.skill_keywords,
      },
    );

    return {
      user_id: user.id,
      job_post_id: job.id,
      score: result.score,
      matched_major: result.matchedMajor,
      matched_skills: result.matchedSkills,
      matched_keywords: result.matchedKeywords,
      explanation: result.explanation,
    };
  });

  await supabase.from("job_matches").upsert(matches, { onConflict: "user_id,job_post_id" });
  revalidatePath("/jobs");
  revalidatePath("/dashboard");
  redirect(returnTo);
}

export async function applyToJobAction(formData: FormData) {
  const jobPostId = String(formData.get("jobPostId") ?? "");
  const { supabase, user } = await requireUser();

  const [{ data: existing }, { data: resume }, { data: jobPost }] = await Promise.all([
    supabase
      .from("applications")
      .select("id, job_post_id, status, created_at, applied_at, last_error")
      .eq("user_id", user.id)
      .eq("job_post_id", jobPostId)
      .maybeSingle(),
    supabase
      .from("resumes")
      .select("id, file_name, storage_path, file_size_bytes, mime_type, is_default, created_at")
      .eq("user_id", user.id)
      .eq("is_default", true)
      .maybeSingle(),
    supabase.from("job_posts").select("apply_url").eq("id", jobPostId).single(),
  ]);

  const activeResume = (resume as ResumeRow | null) ?? null;
  const existingApplication = (existing as ApplicationRow | null) ?? null;

  if (existingApplication) {
    revalidatePath("/applications");
    revalidatePath("/jobs");
    return;
  }

  const { data: application, error: applicationError } = await supabase
    .from("applications")
    .insert({
      user_id: user.id,
      job_post_id: jobPostId,
      resume_id: activeResume?.id ?? null,
      status: "pending",
    })
    .select("id, job_post_id, status, created_at, applied_at, last_error")
    .single();

  if (applicationError || !application) {
    throw new Error(applicationError?.message ?? "Failed to create application.");
  }

  await Promise.all([
    supabase.from("application_events").insert({
      application_id: application.id,
      status: "pending",
      message: "Application queued from jobs page.",
      metadata: {
        source: "web",
      },
    }),
    supabase.from("automation_tasks").insert({
      user_id: user.id,
      application_id: application.id,
      task_type: "apply_job",
      status: "pending",
      payload: {
        job_post_id: jobPostId,
        job_url: jobPost?.apply_url ?? null,
        resume_id: activeResume?.id ?? null,
      },
    }),
  ]);

  revalidatePath("/applications");
  revalidatePath("/jobs");
  revalidatePath("/dashboard");
}
