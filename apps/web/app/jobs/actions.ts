"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  buildLearnedApplicationAnswerRows,
  fetchGreenhouseJobDetail,
  generateGreenhouseApplicationDraft,
  submitGreenhouseApplication,
} from "@/lib/greenhouse";
import { generateApplicationQuestionAnswers } from "@/lib/ai/gemini";
import { resumeBucketName } from "@/lib/resume-storage";
import { createClient } from "@/lib/supabase/server";
import { computeJobMatch } from "@/lib/matching";
import type {
  ApplicationRow,
  DraftApplyField,
  ExperienceEntry,
  GreenhouseSubmitResult,
  JobPostRow,
  ProfileRow,
  ProjectEntry,
  ResumeRow,
  SavedApplicationAnswerRow,
  UserPreferencesRow,
} from "@/lib/types";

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

function pickLatestDocumentByType(
  profile: ProfileRow | null,
  type: "Resume" | "Cover letter",
  resume: ResumeRow | null,
) {
  const documents = [...(profile?.application_profile?.documentEntries ?? [])]
    .filter((entry) => entry.documentType === type)
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime());

  if (type !== "Resume") {
    return documents[0] ?? null;
  }

  if (!resume) {
    return documents[0] ?? null;
  }

  return (
    documents.find((entry) => entry.resumeId === resume.id) ??
    documents.find((entry) => entry.storagePath === resume.storage_path) ??
    documents.find((entry) => entry.fileName === resume.file_name) ??
    documents[0] ??
    null
  );
}

async function createSignedStorageUrl(supabase: Awaited<ReturnType<typeof createClient>>, storagePath: string) {
  const result = await supabase.storage.from(resumeBucketName).createSignedUrl(storagePath, 60 * 15);
  return result.data?.signedUrl ?? null;
}

function parseSubmittedFieldValues(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !value.trim()) {
    return {};
  }

  try {
    const parsed = JSON.parse(value) as Record<string, unknown>;

    return Object.fromEntries(
      Object.entries(parsed).map(([key, entryValue]) => [key, typeof entryValue === "string" ? entryValue : ""]),
    );
  } catch {
    return {};
  }
}

export type GenerateGreenhouseDraftAnswerResult = {
  status: "generated" | "failed";
  answer: string | null;
  message: string;
};

function isGeneratableWriteInField(field: Pick<DraftApplyField, "type" | "group" | "label" | "rawQuestion" | "options">) {
  if (field.options.length > 0 || ["documents", "basic", "eligibility"].includes(field.group)) {
    return false;
  }

  if (field.type === "textarea") {
    return true;
  }

  const questionText = `${field.label} ${field.rawQuestion}`.toLowerCase();

  return (
    field.type === "text" &&
    /(describe|tell us|how |what |why |project|worked on|experience with|interested|motivation|challenge|example|explain|using ai|artificial intelligence)/i.test(
      questionText,
    )
  );
}

function compactProfileStrings(values: Array<string | null | undefined>, limit = 4) {
  return Array.from(new Set(values.map((value) => value?.trim()).filter((value): value is string => Boolean(value)))).slice(
    0,
    limit,
  );
}

function splitIntoBullets(value: string | null | undefined) {
  return (value ?? "")
    .split("\n")
    .map((item) => item.replace(/^[\s•*-]+/, "").trim())
    .filter(Boolean);
}

function cleanSentence(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  const trimmed = value.replace(/\s+/g, " ").replace(/^[\s•*-]+/, "").trim();

  if (!trimmed) {
    return null;
  }

  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function toLowerSentenceStart(value: string) {
  return value.charAt(0).toLowerCase() + value.slice(1);
}

function startsWithActionVerb(value: string) {
  return /^(built|developed|designed|implemented|created|led|engineered|launched|deployed|optimized|improved|automated)\b/i.test(
    value.trim(),
  );
}

function formatProjectLine(entry: ProjectEntry) {
  return [entry.projectName, entry.role, entry.techStack, splitIntoBullets(entry.bulletPoints)[0]].filter(Boolean).join(" - ");
}

function formatExperienceLine(entry: ExperienceEntry) {
  return [entry.jobTitle, entry.company, splitIntoBullets(entry.bulletPoints)[0]].filter(Boolean).join(" - ");
}

function scoreTechnicalExample(text: string, questionText: string) {
  const combined = `${text} ${questionText}`.toLowerCase();
  let score = 0;

  if (/(project|platform|infrastructure|backend|system|api|service|distributed|cloud|devops|trading|data pipeline|architecture)/i.test(text)) {
    score += 8;
  }

  if (/(quantitative trading platform|trading platform)/i.test(text)) {
    score += 10;
  }

  if (/(python|typescript|javascript|react|node|sql|fastapi|docker|kubernetes|aws|gcp|backend|api|database|pipeline)/i.test(text)) {
    score += 4;
  }

  if (/(fitness|kitchen|room monitor|front desk|cafeteria|server|host)/i.test(text)) {
    score -= 12;
  }

  if (/(infrastructure|platform|backend|system)/i.test(questionText) && /(infrastructure|platform|backend|system|api|service|trading)/i.test(text)) {
    score += 8;
  }

  if (/(project|worked on|built|recent)/i.test(questionText) && /(project|built|developed|implemented|designed)/i.test(text)) {
    score += 4;
  }

  if (/(project|platform|infrastructure|backend|system)/i.test(combined)) {
    score += 2;
  }

  return score;
}

function selectMostRelevantProjectEntry(questionText: string, projectEntries: ProjectEntry[]) {
  return [...projectEntries]
    .sort((left, right) => {
      const leftScore = scoreTechnicalExample(formatProjectLine(left), questionText);
      const rightScore = scoreTechnicalExample(formatProjectLine(right), questionText);

      if (leftScore !== rightScore) {
        return rightScore - leftScore;
      }

      return formatProjectLine(right).length - formatProjectLine(left).length;
    })[0] ?? null;
}

function selectMostRelevantTechnicalExperience(questionText: string, experienceEntries: ExperienceEntry[]) {
  return [...experienceEntries]
    .filter((entry) => scoreTechnicalExample(formatExperienceLine(entry), questionText) > 0)
    .sort((left, right) => scoreTechnicalExample(formatExperienceLine(right), questionText) - scoreTechnicalExample(formatExperienceLine(left), questionText))[0] ?? null;
}

function buildProjectQuestionFallbackAnswer(questionText: string, profile: ProfileRow | null) {
  const details = profile?.application_profile ?? {};
  const topProject = selectMostRelevantProjectEntry(questionText, details.projectEntries ?? []);

  if (topProject) {
    const bullets = splitIntoBullets(topProject.bulletPoints);
    const stack = compactProfileStrings(topProject.techStack.split(",").map((item) => item.trim()), 5).join(", ");
    const sentences = compactProfileStrings(
      [
        cleanSentence(
          `${topProject.projectName} was the most recent platform-focused project I worked on${topProject.role ? `, where I contributed as ${topProject.role}` : ""}`,
        ),
        bullets[0]
          ? startsWithActionVerb(bullets[0])
            ? cleanSentence(bullets[0])
            : cleanSentence(
                `The project focused on ${toLowerSentenceStart(bullets[0].replace(/[.!?]+$/, ""))}`,
              )
          : null,
        bullets[1]
          ? startsWithActionVerb(bullets[1])
            ? cleanSentence(bullets[1])
            : cleanSentence(`My work centered on ${toLowerSentenceStart(bullets[1].replace(/[.!?]+$/, ""))}`)
          : topProject.role
            ? cleanSentence(`My main contribution was owning core work aligned with the ${topProject.role} scope`)
            : null,
        stack
          ? cleanSentence(`The stack included ${stack}, which helped me think more carefully about system design and implementation tradeoffs`)
          : null,
        bullets[2]
          ? cleanSentence(bullets[2])
          : cleanSentence("It strengthened how I approach building technical systems that are clear, structured, and practical"),
      ],
      5,
    );

    return sentences.join(" ");
  }

  const topExperience = selectMostRelevantTechnicalExperience(questionText, details.experienceEntries ?? []);

  if (topExperience) {
    const bullets = splitIntoBullets(topExperience.bulletPoints);

    return compactProfileStrings(
      [
        cleanSentence(`One of the most recent technical projects I worked on was in my ${topExperience.jobTitle} role at ${topExperience.company}`),
        bullets[0] ? cleanSentence(bullets[0]) : null,
        bullets[1] ? cleanSentence(`I was specifically responsible for ${toLowerSentenceStart(bullets[1].replace(/[.!?]+$/, ""))}`) : null,
        cleanSentence("That work sharpened how I break down backend and system problems into practical implementation steps"),
      ],
      4,
    ).join(" ");
  }

  return "One of the most recent technical projects I worked on came from my broader software and project experience, where I focused on turning technical ideas into concrete systems. I usually start by clarifying the problem, narrowing the scope, and building the core workflow before refining edge cases. My strongest background is in technical coursework, software projects, and hands-on implementation rather than non-technical roles. That approach has helped me learn how to explain system decisions clearly and keep the final result practical.";
}

function buildProfileGroundedFallbackAnswer(
  questionText: string,
  profile: ProfileRow | null,
  preferences: UserPreferencesRow | null,
  learnedAnswers: SavedApplicationAnswerRow[],
) {
  const details = profile?.application_profile ?? {};
  const experienceHighlights = compactProfileStrings(
    (details.experienceEntries ?? []).map((entry) =>
      [entry.jobTitle, entry.company, entry.bulletPoints?.split("\n")[0]].filter(Boolean).join(" - "),
    ),
    2,
  );
  const projectHighlights = compactProfileStrings(
    (details.projectEntries ?? []).map((entry) =>
      [entry.projectName, entry.role, entry.techStack, entry.bulletPoints?.split("\n")[0]].filter(Boolean).join(" - "),
    ),
    2,
  );
  const skills = compactProfileStrings(
    [
      ...(preferences?.skills ?? []),
      ...(details.roleAreas ?? []),
      ...((details.projectEntries ?? []).flatMap((entry) => entry.techStack.split(",")).map((item) => item.trim())),
    ],
    6,
  );
  const education = compactProfileStrings(
    [
      [details.school, details.degreeLevel || profile?.major].filter(Boolean).join(" - "),
      details.relevantCoursework,
      details.professionalSummary,
    ],
    3,
  );
  const priorStyleAnswer = learnedAnswers.find((answer) => answer.answer_value.trim().length > 40)?.answer_value.trim();
  const anchors = compactProfileStrings(
    [
      details.professionalSummary,
      ...experienceHighlights,
      ...projectHighlights,
      ...education,
      skills.length > 0 ? `skills including ${skills.join(", ")}` : null,
    ],
    4,
  );
  const question = questionText.toLowerCase();
  const strongestAnchor = anchors[0] ?? null;
  const secondaryAnchor = anchors[1] ?? null;
  const strongestProject = projectHighlights[0] ?? null;
  const strongestExperience = experienceHighlights[0] ?? null;
  const strongestSkillSet = skills.length > 0 ? skills.slice(0, 4).join(", ") : null;

  if (/(^|[^a-z])ai([^a-z]|$)|artificial intelligence|experiment/i.test(question)) {
    return [
      "I use AI as a practical support tool rather than a replacement for my own judgment.",
      strongestProject
        ? cleanSentence(`A good example is ${strongestProject.replace(/[.!?]+$/, "")}`)
        : strongestExperience
          ? cleanSentence(`I use it most often in work similar to ${strongestExperience.replace(/[.!?]+$/, "")}`)
          : cleanSentence("I typically use it to break down unfamiliar problems, compare approaches, and speed up early exploration"),
      "I still check the output against the actual requirements, source material, and technical constraints before I rely on it.",
      "That helps me move faster without losing accuracy or judgment.",
    ].join(" ");
  }

  if (/project|worked on|built|example|platform|infrastructure|system|backend/i.test(question)) {
    return buildProjectQuestionFallbackAnswer(questionText, profile);
  }

  if (/why|interest|motivation|role|company/i.test(question)) {
    return [
      "I am interested in this opportunity because it gives me a chance to apply my background in a practical, high-impact setting.",
      strongestAnchor
        ? cleanSentence(`My background is most aligned with ${strongestAnchor.replace(/[.!?]+$/, "")}`)
        : cleanSentence("My background is strongest in technical projects, hands-on implementation, and steady problem solving"),
      "I would bring curiosity, careful execution, and a willingness to keep learning while contributing to the team.",
    ].join(" ");
  }

  return [
    strongestAnchor
      ? cleanSentence(`My background is strongest in ${toLowerSentenceStart(strongestAnchor.replace(/[.!?]+$/, ""))}`)
      : cleanSentence("My background is strongest in technical coursework, software projects, and practical problem solving"),
    secondaryAnchor
      ? cleanSentence(`One relevant example is ${toLowerSentenceStart(secondaryAnchor.replace(/[.!?]+$/, ""))}`)
      : strongestProject
        ? cleanSentence(`One relevant example is ${toLowerSentenceStart(strongestProject.replace(/[.!?]+$/, ""))}`)
        : strongestExperience
          ? cleanSentence(`One relevant example is ${toLowerSentenceStart(strongestExperience.replace(/[.!?]+$/, ""))}`)
          : null,
    strongestSkillSet
      ? cleanSentence(`That experience helped me build skills in ${strongestSkillSet}`)
      : cleanSentence("That experience helped me build a clearer and more practical way of applying what I learn"),
    priorStyleAnswer
      ? cleanSentence("I would bring that same clear and professional tone to this kind of work")
      : cleanSentence("It also taught me how to keep my work clear, specific, and useful to the team"),
  ].join(" ");
}

export async function generateGreenhouseDraftAnswerAction(
  jobId: number,
  field: Pick<
    DraftApplyField,
    "id" | "label" | "fieldName" | "type" | "required" | "rawQuestion" | "group" | "options"
  >,
): Promise<GenerateGreenhouseDraftAnswerResult> {
  if (!Number.isFinite(jobId) || jobId <= 0) {
    return {
      status: "failed",
      answer: null,
      message: "The answer could not be generated because the job details were missing.",
    };
  }

  if (!isGeneratableWriteInField(field)) {
    return {
      status: "failed",
      answer: null,
      message: "This field is not an open-ended write-in question.",
    };
  }

  const { supabase, user } = await requireUser();
  const greenhouseDetailResult = await fetchGreenhouseJobDetail(jobId);

  if (greenhouseDetailResult.status !== "ready" || !greenhouseDetailResult.job) {
    return {
      status: "failed",
      answer: null,
      message: "The application form could not be loaded for this job.",
    };
  }

  const [profileResult, preferencesResult, resumeResult, answerBankResult] = await Promise.all([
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
    supabase
      .from("application_answer_bank")
      .select(
        "id, user_id, provider, source_type, question_text, normalized_question_key, field_name, field_type, field_group, answer_value, option_labels, provider_job_id, company_name, job_title, learned_at, created_at, updated_at",
      )
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false }),
  ]);

  const profile = (profileResult.data as ProfileRow | null) ?? null;
  const preferences = (preferencesResult.data as UserPreferencesRow | null) ?? null;
  const resume = (resumeResult.data as ResumeRow | null) ?? null;
  const learnedAnswers = (answerBankResult.data as SavedApplicationAnswerRow[] | null) ?? [];
  const questionText = field.rawQuestion || field.label;
  const answers = await generateApplicationQuestionAnswers({
    job: greenhouseDetailResult.job,
    detail: greenhouseDetailResult.job,
    profile,
    preferences,
    email: user.email ?? profile?.email ?? "",
    resume,
    learnedAnswers,
    questions: [
      {
        id: field.id,
        label: questionText,
        fieldNames: [field.fieldName].filter(Boolean),
        required: field.required,
      },
    ],
  }).catch((error): Record<string, string> => {
    console.error("[jobs] Draft answer generation failed.", error);
    return {};
  });
  const answer = answers[field.id]?.trim() ?? "";

  if (!answer) {
    return {
      status: "generated",
      answer: buildProfileGroundedFallbackAnswer(questionText, profile, preferences, learnedAnswers),
      message: "Draft answer generated from your saved profile.",
    };
  }

  return {
    status: "generated",
    answer,
    message: "Draft answer generated from your saved profile.",
  };
}

export async function submitGreenhouseDraftAction(
  _previousState: GreenhouseSubmitResult | null,
  formData: FormData,
): Promise<GreenhouseSubmitResult> {
  const jobId = Number(formData.get("jobId") ?? 0);
  const submittedFieldValues = parseSubmittedFieldValues(formData.get("draftValues"));

  if (!Number.isFinite(jobId) || jobId <= 0) {
    return {
      status: "failed",
      message: "The application could not be submitted because the job details were missing.",
    };
  }

  const { supabase, user } = await requireUser();
  const greenhouseDetailResult = await fetchGreenhouseJobDetail(jobId);

  if (greenhouseDetailResult.status !== "ready" || !greenhouseDetailResult.job) {
    return {
      status: "failed",
      message: "The application form could not be loaded for this job.",
    };
  }

  const [profileResult, preferencesResult, resumeResult, answerBankResult] = await Promise.all([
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
    supabase
      .from("application_answer_bank")
      .select(
        "id, user_id, provider, source_type, question_text, normalized_question_key, field_name, field_type, field_group, answer_value, option_labels, provider_job_id, company_name, job_title, learned_at, created_at, updated_at",
      )
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false }),
  ]);

  const profile = (profileResult.data as ProfileRow | null) ?? null;
  const preferences = (preferencesResult.data as UserPreferencesRow | null) ?? null;
  const resume = (resumeResult.data as ResumeRow | null) ?? null;
  const learnedAnswers = (answerBankResult.data as SavedApplicationAnswerRow[] | null) ?? [];

  const draft = await generateGreenhouseApplicationDraft({
    boardName: greenhouseDetailResult.boardName,
    job: greenhouseDetailResult.job,
    profile,
    preferences,
    email: user.email ?? profile?.email ?? "",
    resume,
    learnedAnswers,
  });

  const resumeDocument = pickLatestDocumentByType(profile, "Resume", resume);
  const coverLetterDocument = pickLatestDocumentByType(profile, "Cover letter", resume);

  const [resumeUrl, coverLetterUrl] = await Promise.all([
    resumeDocument?.storagePath ? createSignedStorageUrl(supabase, resumeDocument.storagePath) : Promise.resolve(null),
    coverLetterDocument?.storagePath
      ? createSignedStorageUrl(supabase, coverLetterDocument.storagePath)
      : Promise.resolve(null),
  ]);

  const submitResult = await submitGreenhouseApplication({
    jobId,
    draft,
    submittedFieldValues,
    resumeUrl,
    resumeFileName: resumeDocument?.fileName ?? resume?.file_name ?? null,
    coverLetterUrl,
    coverLetterFileName: coverLetterDocument?.fileName ?? null,
  });

  if (submitResult.status !== "submitted") {
    return submitResult;
  }

  const learnedRows = buildLearnedApplicationAnswerRows(
    user.id,
    greenhouseDetailResult.boardName,
    greenhouseDetailResult.job,
    draft,
    submittedFieldValues,
  );

  if (learnedRows.length > 0) {
    const { error } = await supabase.from("application_answer_bank").upsert(learnedRows, {
      onConflict: "user_id,normalized_question_key",
    });

    if (error) {
      console.error("[jobs] Failed to save submitted application answers.", error);
    }
  }

  revalidatePath("/jobs");
  return submitResult;
}
