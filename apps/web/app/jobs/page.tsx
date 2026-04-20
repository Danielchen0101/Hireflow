import { PageShell } from "@/components/page-shell";
import { SetupNotice } from "@/components/setup-notice";
import { getJobMajorLabel } from "@/lib/job-major-classifier";
import {
  fetchGreenhouseJobDetail,
  fetchGreenhouseJobs,
  generateGreenhouseApplicationDraft,
  submitGreenhouseApplication,
} from "@/lib/greenhouse";
import { hasSupabaseClientEnv } from "@/lib/env";
import {
  analyzeGreenhouseJobsFilters,
  buildIndeedSearchFromFilters,
  buildJobsFilterDefaults,
  rankGreenhouseJobs,
  rankStoredJobs,
  resolveJobsFilters,
} from "@/lib/job-filters";
import { createClient } from "@/lib/supabase/server";
import type {
  ApplicationRow,
  GreenhouseApplicationDraft,
  GreenhouseJobDetail,
  GreenhouseJobSummary,
  GreenhouseSubmitResult,
  JobMatchRow,
  JobPostRow,
  JobsFilterDefaults,
  JobsFilters,
  ProfileRow,
  RankedJob,
  ResumeRow,
  UserPreferencesRow,
} from "@/lib/types";
import Link from "next/link";
import { redirect } from "next/navigation";
import { JobsFiltersBar } from "./_components/JobsFiltersBar";
import { StoredJobAiApplicationDraftPanel } from "./_components/GreenhouseAiPanels";
import { GreenhouseJobsPanel } from "./_components/GreenhouseJobsPanel";
import { IndeedJobsPanel } from "./_components/IndeedJobsPanel";
import { ApplyButton, RefreshMatchesButton } from "./job-actions";

type JobsPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

type SearchParamValue = string | string[] | undefined;

function readSearchParamValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function readSearchParamNumber(value: string | string[] | undefined) {
  const normalizedValue = readSearchParamValue(value);
  if (!normalizedValue) {
    return null;
  }

  const parsedValue = Number(normalizedValue);
  return Number.isFinite(parsedValue) ? parsedValue : null;
}

function buildJobsHref(
  searchParams: Record<string, SearchParamValue>,
  updates: Record<string, string | null>,
) {
  const nextSearchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(searchParams)) {
    const normalizedValue = readSearchParamValue(value);

    if (normalizedValue) {
      nextSearchParams.set(key, normalizedValue);
    }
  }

  for (const [key, value] of Object.entries(updates)) {
    if (value === null) {
      nextSearchParams.delete(key);
      continue;
    }

    nextSearchParams.set(key, value);
  }

  const queryString = nextSearchParams.toString();
  return queryString ? `/jobs?${queryString}` : "/jobs";
}

export default async function JobsPage({ searchParams }: JobsPageProps) {
  const resolvedSearchParams = (await searchParams) ?? {};
  const selectedGreenhouseJobId = readSearchParamNumber(resolvedSearchParams.greenhouseJobId);
  const draftRequested = readSearchParamValue(resolvedSearchParams.greenhouseDraft) === "1";
  const submitRequested = readSearchParamValue(resolvedSearchParams.greenhouseSubmit) === "1";
  const selectedStoredJobId = readSearchParamValue(resolvedSearchParams.jobPostId) ?? null;
  const storedDraftRequested = readSearchParamValue(resolvedSearchParams.jobPostDraft) === "1";
  const isLocalQaPreview =
    process.env.NODE_ENV !== "production" && readSearchParamValue(resolvedSearchParams.qaPreview) === "1";
  const preservedFilterSearchParams: Record<string, string> = isLocalQaPreview ? { qaPreview: "1" } : {};
  const currentJobsHref = buildJobsHref(resolvedSearchParams, {});

  const [greenhouseJobsResult, greenhouseDetailResult] = await Promise.all([
    fetchGreenhouseJobs(),
    selectedGreenhouseJobId ? fetchGreenhouseJobDetail(selectedGreenhouseJobId) : Promise.resolve(null),
  ]);

  const previewFilterDefaults: JobsFilterDefaults = buildJobsFilterDefaults(null, null);
  const previewFilters: JobsFilters = resolveJobsFilters(resolvedSearchParams, previewFilterDefaults);
  const previewGreenhouseDiagnostics = analyzeGreenhouseJobsFilters(greenhouseJobsResult.jobs, previewFilters);
  const previewRankedGreenhouseJobs: RankedJob<GreenhouseJobSummary>[] = rankGreenhouseJobs(
    greenhouseJobsResult.jobs,
    previewFilters,
  );
  const previewGreenhouseJobDetail = (greenhouseDetailResult?.job as GreenhouseJobDetail | null) ?? null;
  const shouldPreparePreviewDraft =
    greenhouseDetailResult?.status === "ready" && Boolean(previewGreenhouseJobDetail);
  const previewGreenhouseDraft = shouldPreparePreviewDraft && previewGreenhouseJobDetail
    ? await generateGreenhouseApplicationDraft({
        boardName: greenhouseDetailResult?.boardName ?? greenhouseJobsResult.boardName,
        job: previewGreenhouseJobDetail,
        profile: null,
        preferences: null,
        email: "",
        resume: null,
      })
    : null;
  const previewGreenhouseSubmitResult =
    submitRequested && draftRequested && shouldPreparePreviewDraft && previewGreenhouseJobDetail && previewGreenhouseDraft
      ? await submitGreenhouseApplication({
          jobId: previewGreenhouseJobDetail.id,
          draft: previewGreenhouseDraft,
        })
      : null;
  const previewIndeedSearch = buildIndeedSearchFromFilters(previewFilters);

  if (!hasSupabaseClientEnv() || isLocalQaPreview) {
    return (
      <PageShell
        eyebrow="Jobs"
        title="Browse matched roles"
        description="The jobs page is rendering locally. Connect Supabase to load stored jobs, matches, and apply state."
      >
        <SetupNotice
          title="Jobs preview is ready"
          description="The page shell is up and stable on port 3001. After local Supabase configuration, this page will load real jobs and enable the current apply flow."
        />
        <div className="lg:hidden">
          <details className="mt-6 rounded-3xl border border-line bg-white/95 shadow-sm">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-sm font-semibold text-ink marker:content-none">
              <span>Filters</span>
              <span className="text-xs font-medium text-slate-500">Tap to refine jobs</span>
            </summary>
            <div className="border-t border-line p-4">
              <JobsFiltersBar
                filters={previewFilters}
                defaults={previewFilterDefaults}
                embedded
                preservedSearchParams={preservedFilterSearchParams}
              />
            </div>
          </details>
        </div>
        <div className="mt-6 grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start">
          <aside className="hidden lg:block lg:sticky lg:top-6">
            <JobsFiltersBar
              filters={previewFilters}
              defaults={previewFilterDefaults}
              preservedSearchParams={preservedFilterSearchParams}
            />
          </aside>
          <div className="min-w-0 space-y-4">
            <div className="rounded-2xl border border-line bg-white/80 px-4 py-3 text-sm text-slate-600">
              Showing preview job sources. Connect Supabase to load stored jobs and profile-aware defaults.
            </div>
            <GreenhouseJobsPanel
              jobsResult={greenhouseJobsResult}
              jobs={previewRankedGreenhouseJobs}
              searchParams={resolvedSearchParams}
              selectedJobId={selectedGreenhouseJobId}
              selectedJobDetail={previewGreenhouseJobDetail}
              draftRequested={draftRequested}
              applicationDraft={previewGreenhouseDraft}
              submitRequested={submitRequested}
              submitResult={previewGreenhouseSubmitResult}
              canGenerateDraft
              draftSupportMessage="Preview mode uses a lightweight draft with no saved profile or resume."
              filterDiagnostics={previewGreenhouseDiagnostics}
            />
            <IndeedJobsPanel what={previewIndeedSearch.what} where={previewIndeedSearch.where} />
          </div>
        </div>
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

  const shouldPrepareGreenhouseDraft =
    greenhouseDetailResult?.status === "ready" && Boolean(greenhouseDetailResult.job);

  const [{ data: jobs }, { data: matches }, { data: applications }, profileResult, preferencesResult, resumeResult] =
    await Promise.all([
    supabase
      .from("job_posts")
      .select("id, company_name, title, location, employment_type, apply_url, description, major_keywords, skill_keywords")
      .eq("is_active", true)
      .order("created_at", { ascending: false }),
    supabase
      .from("job_matches")
      .select("job_post_id, score, matched_major, matched_skills, matched_keywords, explanation")
      .eq("user_id", user.id),
    supabase
      .from("applications")
      .select("id, job_post_id, status, created_at, applied_at, last_error")
      .eq("user_id", user.id),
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
    shouldPrepareGreenhouseDraft
      ? supabase
          .from("resumes")
          .select("id, file_name, storage_path, file_size_bytes, mime_type, is_default, created_at")
          .eq("user_id", user.id)
          .eq("is_default", true)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  const jobRows = (jobs as JobPostRow[] | null) ?? [];
  const matchRows = (matches as JobMatchRow[] | null) ?? [];
  const applicationRows = (applications as ApplicationRow[] | null) ?? [];
  const profile = (profileResult.data as ProfileRow | null) ?? null;
  const preferences = (preferencesResult.data as UserPreferencesRow | null) ?? null;
  const defaultResume = (resumeResult.data as ResumeRow | null) ?? null;
  const jobsFilterDefaults: JobsFilterDefaults = buildJobsFilterDefaults(profile, preferences);
  const jobsFilters: JobsFilters = resolveJobsFilters(resolvedSearchParams, jobsFilterDefaults);
  const greenhouseFilterDiagnostics = analyzeGreenhouseJobsFilters(greenhouseJobsResult.jobs, jobsFilters);
  const rankedGreenhouseJobs: RankedJob<GreenhouseJobSummary>[] = rankGreenhouseJobs(
    greenhouseJobsResult.jobs,
    jobsFilters,
  );
  const rankedStoredJobs: RankedJob<JobPostRow>[] = rankStoredJobs(jobRows, jobsFilters);
  const indeedSearch = buildIndeedSearchFromFilters(jobsFilters);
  const totalMatchingJobs = rankedGreenhouseJobs.length + rankedStoredJobs.length;
  const defaultsSummary =
    jobsFilterDefaults.profileFieldsUsed.length > 0
      ? "Defaults based on your profile."
      : "Using All defaults until your profile has preferences.";

  const matchMap = new Map(matchRows.map((match) => [match.job_post_id, match]));
  const applicationMap = new Map(applicationRows.map((application) => [application.job_post_id, application]));
  const greenhouseJobDetail = (greenhouseDetailResult?.job as GreenhouseJobDetail | null) ?? null;

  let greenhouseDraft: GreenhouseApplicationDraft | null = null;
  let greenhouseSubmitResult: GreenhouseSubmitResult | null = null;

  if (shouldPrepareGreenhouseDraft && greenhouseJobDetail) {
    greenhouseDraft = await generateGreenhouseApplicationDraft({
      boardName: greenhouseDetailResult?.boardName ?? greenhouseJobsResult.boardName,
      job: greenhouseJobDetail,
      profile,
      preferences,
      email: user.email ?? profile?.email ?? "",
      resume: defaultResume,
    });
  }

  if (submitRequested && draftRequested && shouldPrepareGreenhouseDraft && greenhouseJobDetail && greenhouseDraft) {
    greenhouseSubmitResult = await submitGreenhouseApplication({
      jobId: greenhouseJobDetail.id,
      draft: greenhouseDraft,
    });
  }

  return (
    <PageShell
      eyebrow="Jobs"
      title="Browse matched roles"
      description="Refresh your current match data, review filtered roles, and queue applications for the worker."
    >
      <div className="mb-6 flex flex-wrap gap-3">
        <RefreshMatchesButton returnTo={currentJobsHref} />
      </div>
      <div className="lg:hidden">
        <details className="rounded-3xl border border-line bg-white/95 shadow-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-sm font-semibold text-ink marker:content-none">
            <span>Filters</span>
            <span className="text-xs font-medium text-slate-500">Tap to refine jobs</span>
          </summary>
          <div className="border-t border-line p-4">
            <JobsFiltersBar filters={jobsFilters} defaults={jobsFilterDefaults} embedded />
          </div>
        </details>
      </div>
      <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start">
        <aside className="hidden lg:block lg:sticky lg:top-6">
          <JobsFiltersBar filters={jobsFilters} defaults={jobsFilterDefaults} />
        </aside>
        <div className="min-w-0 space-y-4">
          <div className="rounded-2xl border border-line bg-white/80 px-4 py-3 text-sm text-slate-600">
            Showing {totalMatchingJobs} matching jobs. {defaultsSummary} Indeed uses the same selected
            filters below.
          </div>
          {rankedGreenhouseJobs.length === 0 && rankedStoredJobs.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-line bg-white/80 p-6 text-sm text-slate-600">
              No stored or Greenhouse jobs match your selected filters. Switch Major to{" "}
              <span className="font-semibold text-ink">All majors</span> if you want to browse more
              roles. Indeed will use the same selected filters below.
            </div>
          ) : null}
          <GreenhouseJobsPanel
            jobsResult={greenhouseJobsResult}
            jobs={rankedGreenhouseJobs}
            searchParams={resolvedSearchParams}
            selectedJobId={selectedGreenhouseJobId}
            selectedJobDetail={greenhouseJobDetail}
            draftRequested={draftRequested}
            applicationDraft={greenhouseDraft}
            submitRequested={submitRequested}
            submitResult={greenhouseSubmitResult}
            canGenerateDraft
            draftSupportMessage="Complete your profile and upload a default resume to improve the generated draft."
            filterDiagnostics={greenhouseFilterDiagnostics}
          />
          <IndeedJobsPanel what={indeedSearch.what} where={indeedSearch.where} />
          <div className="space-y-4">
            {jobRows.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-line bg-white/70 p-8 text-sm text-slate-600">
                No jobs stored yet. Seed the mock dataset to populate `job_posts`.
              </div>
            ) : rankedStoredJobs.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-line bg-white/70 p-8 text-sm text-slate-600">
                No stored jobs match your selected filters. Switch Major to{" "}
                <span className="font-semibold text-ink">All majors</span> to browse more roles.
              </div>
            ) : (
              rankedStoredJobs.map(({ job, classification }) => {
                const match = matchMap.get(job.id);
                const application = applicationMap.get(job.id);
                const isSelected = selectedStoredJobId === job.id;
                const detailsHref = isSelected
                  ? buildJobsHref(resolvedSearchParams, {
                      jobPostId: null,
                      jobPostDraft: null,
                    })
                  : buildJobsHref(resolvedSearchParams, {
                      jobPostId: job.id,
                      jobPostDraft: null,
                    });
                const draftHref = buildJobsHref(resolvedSearchParams, {
                  jobPostId: job.id,
                  jobPostDraft: "1",
                });

                return (
                  <article
                    key={job.id}
                    className="flex flex-col gap-4 rounded-3xl border border-line bg-white/90 p-6 shadow-sm"
                  >
                    <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                      <div className="space-y-1">
                        <h2 className="text-lg font-semibold text-ink">{job.title}</h2>
                        <p className="text-sm text-slate-600">
                          {job.company_name}
                          {job.location ? ` • ${job.location}` : ""}
                        </p>
                        <p className="text-sm text-slate-500">{job.employment_type}</p>
                        <p
                          title={classification.classificationReasons.join(" | ")}
                          className="text-xs font-medium text-slate-400"
                        >
                          Primary major: {getJobMajorLabel(classification.primaryMajor)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="rounded-full bg-sand px-3 py-1 text-sm font-semibold text-amber-700">
                          Match {match?.score ?? 0}%
                        </span>
                        <Link
                          href={draftHref}
                          className="rounded-2xl border border-accent bg-accent/10 px-4 py-2 text-sm font-semibold text-accent"
                        >
                          Auto apply
                        </Link>
                        <Link
                          href={detailsHref}
                          className="rounded-2xl border border-line bg-white px-4 py-2 text-sm font-semibold text-ink"
                        >
                          {isSelected ? "Hide details" : "View details"}
                        </Link>
                        <ApplyButton jobPostId={job.id} disabled={Boolean(application)} />
                      </div>
                    </div>
                    <p className="text-sm text-slate-600">{job.description}</p>
                    <div className="flex flex-wrap gap-2 text-xs text-slate-500">
                      {match?.matched_skills.map((skill) => (
                        <span key={skill} className="rounded-full border border-line px-3 py-1">
                          {skill}
                        </span>
                      ))}
                      {match?.matched_keywords.map((keyword) => (
                        <span key={keyword} className="rounded-full border border-line px-3 py-1">
                          {keyword}
                        </span>
                      ))}
                    </div>
                    {application ? (
                      <p className="text-sm font-medium text-slate-600">
                        Application status: {application.status}
                      </p>
                    ) : null}
                    {isSelected && !storedDraftRequested ? (
                      <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                        <div className="space-y-2">
                          <p className="text-sm font-semibold text-ink">Job details</p>
                          <div className="grid gap-2 text-sm text-slate-600 md:grid-cols-2">
                            <p>
                              <span className="font-semibold text-ink">Company:</span> {job.company_name}
                            </p>
                            <p>
                              <span className="font-semibold text-ink">Location:</span> {job.location || "Not listed"}
                            </p>
                            <p>
                              <span className="font-semibold text-ink">Employment type:</span>{" "}
                              {job.employment_type || "Not listed"}
                            </p>
                            <p>
                              <span className="font-semibold text-ink">Apply URL:</span> External application
                            </p>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <p className="text-sm font-semibold text-ink">AI application draft preview</p>
                          <p className="text-sm text-slate-600">
                            Tailored from your saved profile, resume-derived application profile, and preferences.
                          </p>
                          <StoredJobAiApplicationDraftPanel jobPostId={job.id} mode="preview" />
                        </div>

                        <div className="space-y-2">
                          <p className="text-sm font-semibold text-ink">Role details</p>
                          <div className="grid gap-3 md:grid-cols-2">
                            {job.skill_keywords.length > 0 ? (
                              <div className="rounded-2xl border border-line bg-white p-3">
                                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                                  Skills
                                </p>
                                <p className="mt-1 text-sm leading-6 text-slate-700">
                                  {job.skill_keywords.join(", ")}
                                </p>
                              </div>
                            ) : null}
                            {job.major_keywords.length > 0 ? (
                              <div className="rounded-2xl border border-line bg-white p-3">
                                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                                  Relevant majors
                                </p>
                                <p className="mt-1 text-sm leading-6 text-slate-700">
                                  {job.major_keywords.join(", ")}
                                </p>
                              </div>
                            ) : null}
                            {job.description ? (
                              <div className="rounded-2xl border border-line bg-white p-3 md:col-span-2">
                                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                                  Description
                                </p>
                                <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-700">
                                  {job.description}
                                </p>
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    ) : null}
                    {isSelected && storedDraftRequested ? (
                      <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                        <div className="space-y-2">
                          <p className="text-sm font-semibold text-ink">Application draft</p>
                          <p className="text-sm text-slate-600">
                            Quick apply mode keeps the draft front and center while preserving the current apply action.
                          </p>
                        </div>

                        <StoredJobAiApplicationDraftPanel jobPostId={job.id} mode="full" />

                        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
                          <ApplyButton jobPostId={job.id} disabled={Boolean(application)} />
                          <p className="text-xs text-slate-500">
                            The existing apply flow still runs even if AI draft generation is unavailable.
                          </p>
                        </div>
                      </div>
                    ) : null}
                  </article>
                );
              })
            )}
          </div>
        </div>
      </div>
    </PageShell>
  );
}
