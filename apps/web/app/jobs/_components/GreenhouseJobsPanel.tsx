import Link from "next/link";
import { getJobMajorLabel } from "@/lib/job-major-classifier";
import type {
  DraftApplyField,
  GreenhouseApplicationDraft,
  GreenhouseJobDetail,
  GreenhouseJobsResult,
  GreenhouseJobSummary,
  GreenhouseSubmitResult,
  RankedJob,
} from "@/lib/types";
import {
  GreenhouseAiApplicationDraftPanel,
  GreenhouseAiJobSummaryPanel,
} from "./GreenhouseAiPanels";

type SearchParamValue = string | string[] | undefined;
type JobsSearchParams = Record<string, SearchParamValue>;

type GreenhouseJobsPanelProps = {
  jobsResult: GreenhouseJobsResult;
  searchParams: JobsSearchParams;
  selectedJobId: number | null;
  selectedJobDetail: GreenhouseJobDetail | null;
  draftRequested: boolean;
  applicationDraft: GreenhouseApplicationDraft | null;
  submitRequested: boolean;
  submitResult: GreenhouseSubmitResult | null;
  canGenerateDraft: boolean;
  draftSupportMessage?: string;
  jobs: RankedJob<GreenhouseJobSummary>[];
};

function decodeHtmlEntities(value: string) {
  return value
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ");
}

function getReadableDescriptionSections(value: string | null | undefined) {
  if (!value) {
    return [];
  }

  const decodedValue = decodeHtmlEntities(value);

  const cleanedValue = decodedValue
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|section|article|h1|h2|h3|h4|h5|h6)>/gi, "\n\n")
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<\/(li|ul|ol)>/gi, "\n")
    .replace(/<[^>]+>/g, " ");

  return cleanedValue
    .split(/\n{2,}/)
    .map((section) =>
      section
        .split("\n")
        .map((line) => line.replace(/\s+/g, " ").trim())
        .filter(Boolean)
        .join("\n"),
    )
    .filter(Boolean);
}

function normalizeText(value: string | null | undefined) {
  return decodeHtmlEntities(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function inferEmploymentType(text: string) {
  if (/(intern|internship)/i.test(text)) {
    return "Internship";
  }

  if (/(new grad|graduate|entry level)/i.test(text)) {
    return "New grad";
  }

  if (/(part-time|part time)/i.test(text)) {
    return "Part-time";
  }

  if (/contract/i.test(text)) {
    return "Contract";
  }

  if (/temporary/i.test(text)) {
    return "Temporary";
  }

  if (/(co-op|co op)/i.test(text)) {
    return "Co-op";
  }

  if (/apprentice/i.test(text)) {
    return "Apprenticeship";
  }

  return "Full-time";
}

function inferWorkMode(locationLabel: string, text: string) {
  const combinedText = `${locationLabel} ${text}`;

  if (/hybrid/i.test(combinedText)) {
    return "Hybrid";
  }

  if (/remote/i.test(combinedText)) {
    return "Remote";
  }

  if (/(on-site|onsite|in-person|in person|in-office|in office)/i.test(combinedText)) {
    return "In-person";
  }

  return "Not specified";
}

function findSectionByHeading(sections: string[], headings: string[]) {
  const normalizedHeadings = headings.map((heading) => heading.toLowerCase());

  return (
    sections.find((section) => {
      const normalizedSection = section.toLowerCase();
      return normalizedHeadings.some(
        (heading) =>
          normalizedSection.startsWith(heading) ||
          normalizedSection.includes(`${heading}:`) ||
          normalizedSection.includes(`${heading}\n`),
      );
    }) ?? null
  );
}

function extractCompensation(text: string) {
  const rangeMatch = text.match(
    /\$\s?\d{2,3}(?:,\d{3})*(?:\s?(?:-|to)\s?\$?\d{2,3}(?:,\d{3})*)?(?:\s?(?:per year|yearly|annually|per hour|hourly))?/i,
  );

  return rangeMatch?.[0]?.trim() || null;
}

function getMissingDraftFields(draft: GreenhouseApplicationDraft) {
  if (draft.summary.missingRequiredFields.length > 0) {
    return draft.summary.missingRequiredFields;
  }

  const missingFields: string[] = [];

  if (!draft.firstName.trim()) {
    missingFields.push("First name");
  }

  if (!draft.lastName.trim()) {
    missingFields.push("Last name");
  }

  if (!draft.email.trim()) {
    missingFields.push("Email");
  }

  if (!draft.phone.trim()) {
    missingFields.push("Phone");
  }

  if (!draft.resumeReference?.trim()) {
    missingFields.push("Default resume");
  }

  return missingFields;
}

const draftFieldGroups: Array<{
  key: DraftApplyField["group"];
  label: string;
}> = [
  { key: "basic", label: "Basic info" },
  { key: "documents", label: "Documents" },
  { key: "education", label: "Education" },
  { key: "experience", label: "Experience" },
  { key: "eligibility", label: "Work eligibility" },
  { key: "custom", label: "Custom questions" },
];

function formatFieldValue(field: DraftApplyField, draft: GreenhouseApplicationDraft) {
  if (field.prefilledValue?.trim()) {
    return field.prefilledValue;
  }

  if (field.group === "documents" && /resume/i.test(field.label) && draft.documents.resume.reference) {
    return draft.documents.resume.reference;
  }

  if (field.group === "documents" && /cover letter/i.test(field.label) && draft.documents.coverLetter.content) {
    return draft.documents.coverLetter.content;
  }

  return null;
}

function getJobHighlights(job: GreenhouseJobSummary, detail: GreenhouseJobDetail | null) {
  const descriptionSections = getReadableDescriptionSections(detail?.content ?? job.content);
  const fullText = descriptionSections.join("\n\n");
  const metadata = detail?.metadata ?? [];
  const normalizedFullText = normalizeText(fullText);
  const locationLabel = job.location || job.officeNames[0] || "Location not listed";

  const compensationFromMetadata = metadata.find((item) =>
    /(salary|compensation|pay)/i.test(item.name),
  )?.value;
  const sponsorshipFromMetadata = metadata.find((item) =>
    /(sponsorship|visa|work authorization|authorized to work)/i.test(item.name),
  )?.value;

  return {
    descriptionSections,
    compensation:
      compensationFromMetadata?.trim() ||
      extractCompensation(fullText) ||
      findSectionByHeading(descriptionSections, ["compensation", "salary", "pay", "base salary"]),
    responsibilities:
      findSectionByHeading(descriptionSections, [
        "what you'll do",
        "what you’ll do",
        "responsibilities",
        "in this role",
        "what you'll work on",
        "what you’ll work on",
      ]) ?? null,
    qualifications:
      findSectionByHeading(descriptionSections, [
        "requirements",
        "minimum qualifications",
        "preferred qualifications",
        "qualifications",
        "we're looking for",
        "we’re looking for",
        "about you",
      ]) ?? null,
    location: locationLabel,
    workMode: inferWorkMode(locationLabel, fullText),
    employmentType: inferEmploymentType(`${job.title} ${fullText}`),
    sponsorship:
      sponsorshipFromMetadata?.trim() ||
      findSectionByHeading(descriptionSections, ["visa", "sponsorship", "work authorization"]) ||
      (/visa|sponsorship|authorized to work/i.test(normalizedFullText)
        ? "Mentioned in the job description."
        : null),
  };
}

function getSearchParamValue(value: SearchParamValue) {
  return Array.isArray(value) ? value[0] : value;
}

function buildJobsHref(searchParams: JobsSearchParams, updates: Record<string, string | null>) {
  const nextSearchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(searchParams)) {
    const normalizedValue = getSearchParamValue(value);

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

export function GreenhouseJobsPanel({
  jobsResult,
  jobs,
  searchParams,
  selectedJobId,
  selectedJobDetail,
  draftRequested,
  applicationDraft,
  submitRequested,
  submitResult,
  canGenerateDraft,
  draftSupportMessage,
}: GreenhouseJobsPanelProps) {
  const renderAutoApplyButton = (href: string) =>
    canGenerateDraft ? (
      <Link
        href={href}
        className="rounded-2xl border border-accent bg-accent/10 px-4 py-2 text-sm font-semibold text-accent"
      >
        Auto apply
      </Link>
    ) : (
      <span
        aria-disabled="true"
        className="rounded-2xl border border-line bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-400"
        title={draftSupportMessage ?? "Profile data is required before a draft can be generated."}
      >
        Auto apply
      </span>
    );

  return (
    <section className="rounded-3xl border border-line bg-white/90 p-6 shadow-sm">
      <div className="space-y-2">
        <h2 className="text-xl font-semibold text-ink">Greenhouse Jobs</h2>
        <p className="max-w-3xl text-sm text-slate-600">
          Browse Greenhouse roles, review job details, and generate an application draft before any
          formal submission is enabled.
        </p>
        {jobsResult.boardName ? (
          <p className="text-xs text-slate-500">Board: {jobsResult.boardName}</p>
        ) : null}
      </div>

      {jobsResult.status === "not-configured" ? (
        <div className="mt-4 rounded-2xl border border-dashed border-line bg-slate-50/80 p-4 text-sm text-slate-600">
          <p className="font-medium text-ink">Greenhouse integration not configured yet.</p>
          <p className="mt-2">
            Add <code>GREENHOUSE_BOARD_TOKEN</code> to load live Greenhouse jobs here.
          </p>
        </div>
      ) : null}

      {jobsResult.status === "error" ? (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {jobsResult.message ?? "Greenhouse jobs could not be loaded right now."}
        </div>
      ) : null}

      {jobsResult.status === "ready" && jobsResult.jobs.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-line bg-slate-50/80 p-4 text-sm text-slate-600">
          No published Greenhouse jobs are available for this board right now.
        </div>
      ) : null}

      {jobsResult.status === "ready" && jobsResult.jobs.length > 0 ? (
        <div className="mt-4 space-y-4">
          <div className="rounded-2xl border border-line bg-slate-50/70 px-4 py-3 text-sm text-slate-600">
            Showing {jobs.length} of {jobsResult.jobs.length} Greenhouse jobs matching your
            selected majors and filters, with stronger matches ranked first.
          </div>
          {jobs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-slate-50/80 p-4 text-sm text-slate-600">
              No Greenhouse jobs match your selected majors and filters. Switch Major to{" "}
              <span className="font-semibold text-ink">All majors</span> to browse more roles.
            </div>
          ) : null}
          {jobs.map(({ job, score, classification }) => {
            const isSelected = selectedJobId === job.id;
            const jobDetail = isSelected ? selectedJobDetail : null;
            const departmentLabel =
              job.departmentNames.length > 0 ? job.departmentNames.join(", ") : "Unspecified department";
            const locationLabel = job.location || job.officeNames[0] || "Location not listed";
            const highlights = getJobHighlights(job, jobDetail);
            const detailsHref = isSelected
              ? buildJobsHref(searchParams, {
                  greenhouseJobId: null,
                  greenhouseDraft: null,
                  greenhouseSubmit: null,
                })
              : buildJobsHref(searchParams, {
                  greenhouseJobId: String(job.id),
                  greenhouseDraft: null,
                  greenhouseSubmit: null,
                });
            const draftHref = buildJobsHref(searchParams, {
              greenhouseJobId: String(job.id),
              greenhouseDraft: "1",
              greenhouseSubmit: null,
            });
            const submitHref = buildJobsHref(searchParams, {
              greenhouseJobId: String(job.id),
              greenhouseDraft: "1",
              greenhouseSubmit: "1",
            });

            return (
              <article
                key={job.id}
                className="rounded-3xl border border-line bg-white/80 p-5 shadow-sm"
              >
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.15em] text-emerald-700">
                        Greenhouse
                      </span>
                      <span className="rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-slate-600">
                        Match score {score}
                      </span>
                      <span
                        title={classification.classificationReasons.join(" | ")}
                        className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-500"
                      >
                        Major: {getJobMajorLabel(classification.primaryMajor)}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-lg font-semibold text-ink">{job.title}</h3>
                      <p className="text-sm text-slate-600">{locationLabel}</p>
                      <p className="text-sm text-slate-500">{departmentLabel}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <Link
                      href={job.absoluteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-2xl bg-accent px-4 py-2 text-sm font-semibold text-white"
                    >
                      Apply on Greenhouse
                    </Link>
                    {renderAutoApplyButton(draftHref)}
                    <Link
                      href={detailsHref}
                      className="rounded-2xl border border-line bg-white px-4 py-2 text-sm font-semibold text-ink"
                    >
                      {isSelected ? "Hide details" : "View details"}
                    </Link>
                  </div>
                </div>

                {isSelected && !draftRequested ? (
                  <div className="mt-4 space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="space-y-2">
                      <p className="text-sm font-semibold text-ink">Job details</p>
                      <div className="grid gap-2 text-sm text-slate-600 md:grid-cols-2">
                        <p>
                          <span className="font-semibold text-ink">Source:</span> Greenhouse
                        </p>
                        <p>
                          <span className="font-semibold text-ink">Location:</span> {locationLabel}
                        </p>
                        <p className="md:col-span-2">
                          <span className="font-semibold text-ink">Department:</span> {departmentLabel}
                        </p>
                      </div>
                    </div>

                    <GreenhouseAiJobSummaryPanel job={job} detail={jobDetail} />

                    <div className="space-y-2">
                      <p className="text-sm font-semibold text-ink">Application preview</p>
                      <p className="text-sm text-slate-600">
                        Preview how many application items were detected and how much can already be
                        filled before you open Draft Apply.
                      </p>
                      {applicationDraft ? (
                        <div className="rounded-2xl border border-line bg-white p-4">
                          <div className="grid gap-3 text-sm text-slate-700 md:grid-cols-2">
                            <div className="rounded-2xl border border-line bg-slate-50 p-3">
                              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                                Fields detected
                              </p>
                              <p className="mt-1 text-sm font-semibold text-ink">
                                {applicationDraft.summary.totalFields}
                              </p>
                            </div>
                            <div className="rounded-2xl border border-line bg-slate-50 p-3">
                              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                                Prefilled
                              </p>
                              <p className="mt-1 text-sm font-semibold text-ink">
                                {applicationDraft.summary.prefilledFields}
                              </p>
                            </div>
                            <div className="rounded-2xl border border-line bg-slate-50 p-3">
                              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                                Missing required
                              </p>
                              <p className="mt-1 text-sm font-semibold text-ink">
                                {applicationDraft.summary.missingRequiredCount}
                              </p>
                              {applicationDraft.summary.missingRequiredFields.length > 0 ? (
                                <p className="mt-2 text-sm leading-6 text-slate-600">
                                  {applicationDraft.summary.missingRequiredFields.join(", ")}
                                </p>
                              ) : (
                                <p className="mt-2 text-sm text-emerald-700">
                                  Required fields were detected and prefilled where possible.
                                </p>
                              )}
                            </div>
                            <div className="rounded-2xl border border-line bg-slate-50 p-3">
                              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                                Documents
                              </p>
                              <p className="mt-1 text-sm leading-6 text-slate-700">
                                Resume:{" "}
                                {applicationDraft.documents.resume.available
                                  ? applicationDraft.documents.resume.fileName || "Available"
                                  : "Missing"}
                              </p>
                              <p className="mt-1 text-sm leading-6 text-slate-700">
                                Cover letter:{" "}
                                {applicationDraft.documents.coverLetter.available ? "Draft ready" : "Not prepared"}
                              </p>
                            </div>
                          </div>
                          {!applicationDraft.summary.usedRealQuestions ? (
                            <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                              {applicationDraft.summary.fallbackReason ??
                                "The real application form could not be loaded for this role yet."}
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <div className="rounded-2xl border border-dashed border-line bg-white p-4 text-sm text-slate-600">
                          Application preview is not available until the job form can be loaded.
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <p className="text-sm font-semibold text-ink">Job highlights</p>
                      <div className="grid gap-3 md:grid-cols-2">
                        {highlights.compensation ? (
                          <div className="rounded-2xl border border-line bg-white p-3">
                            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                              Compensation
                            </p>
                            <p className="mt-1 text-sm leading-6 text-slate-700">{highlights.compensation}</p>
                          </div>
                        ) : null}
                        <div className="rounded-2xl border border-line bg-white p-3">
                          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                            Location / work mode
                          </p>
                          <p className="mt-1 text-sm leading-6 text-slate-700">
                            {highlights.location} • {highlights.workMode}
                          </p>
                        </div>
                        <div className="rounded-2xl border border-line bg-white p-3">
                          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                            Job type
                          </p>
                          <p className="mt-1 text-sm leading-6 text-slate-700">
                            {highlights.employmentType}
                          </p>
                        </div>
                        {highlights.sponsorship ? (
                          <div className="rounded-2xl border border-line bg-white p-3">
                            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                              Sponsorship / visa
                            </p>
                            <p className="mt-1 text-sm leading-6 text-slate-700">{highlights.sponsorship}</p>
                          </div>
                        ) : null}
                        {highlights.responsibilities ? (
                          <div className="rounded-2xl border border-line bg-white p-3 md:col-span-2">
                            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                              Responsibilities
                            </p>
                            <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-700">
                              {highlights.responsibilities}
                            </p>
                          </div>
                        ) : null}
                        {highlights.qualifications ? (
                          <div className="rounded-2xl border border-line bg-white p-3 md:col-span-2">
                            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                              Requirements
                            </p>
                            <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-700">
                              {highlights.qualifications}
                            </p>
                          </div>
                        ) : null}
                      </div>
                    </div>

                    {jobDetail?.questions.length || jobDetail?.locationQuestions.length ? (
                      <div className="space-y-2">
                        <p className="text-sm font-semibold text-ink">Application questions</p>
                        <div className="flex flex-wrap gap-2 text-xs text-slate-600">
                          {[...(jobDetail?.locationQuestions ?? []), ...(jobDetail?.questions ?? [])].map(
                            (question) => (
                              <span
                                key={`${job.id}-${question.label}-${question.fields[0]?.name ?? "field"}`}
                                className="rounded-full border border-line px-3 py-1"
                              >
                                {question.required ? "Required" : "Optional"}: {question.label}
                              </span>
                            ),
                          )}
                        </div>
                      </div>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-3">
                      {renderAutoApplyButton(draftHref)}
                      {!canGenerateDraft ? (
                        <p className="text-sm text-slate-500">
                          {draftSupportMessage ?? "Profile data is required before a draft can be generated."}
                        </p>
                      ) : null}
                      <p className="text-xs text-slate-500">
                        Formal Greenhouse submission is not enabled in this phase.
                      </p>
                    </div>
                  </div>
                ) : null}

                {isSelected && draftRequested ? (
                  <div className="mt-4 space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="space-y-2">
                      <p className="text-sm font-semibold text-ink">Application draft</p>
                      <p className="text-sm text-slate-600">
                        Quick apply mode focuses on your draft package and readiness, without
                        repeating the full job description here.
                      </p>
                    </div>

                    {applicationDraft ? (
                      <div className="rounded-2xl border border-teal-200 bg-white p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <h4 className="text-base font-semibold text-ink">Draft Apply</h4>
                          <span className="text-xs font-medium text-slate-500">
                            Draft only, not submitted
                          </span>
                        </div>

                        <div className="mt-4 rounded-2xl border border-line bg-slate-50 p-4">
                          <p className="text-sm font-semibold text-ink">Readiness</p>
                          {getMissingDraftFields(applicationDraft).length === 0 ? (
                            <p className="mt-2 text-sm text-emerald-700">
                              Real application fields were loaded and prefilled where backend data
                              was available.
                            </p>
                          ) : (
                            <p className="mt-2 text-sm text-amber-700">
                              Missing fields: {getMissingDraftFields(applicationDraft).join(", ")}
                            </p>
                          )}
                          <p className="mt-2 text-sm text-slate-600">
                            Detected {applicationDraft.summary.totalFields} application items and
                            prefilled {applicationDraft.summary.prefilledFields}.
                          </p>
                        </div>

                        {applicationDraft.summary.usedRealQuestions ? (
                          <div className="mt-4 space-y-4">
                            {draftFieldGroups.map((group) => {
                              const fields = applicationDraft.fields.filter((field) => field.group === group.key);

                              if (fields.length === 0) {
                                return null;
                              }

                              return (
                                <div key={group.key} className="space-y-3">
                                  <p className="text-sm font-semibold text-ink">{group.label}</p>
                                  <div className="space-y-3">
                                    {fields.map((field) => {
                                      const value = formatFieldValue(field, applicationDraft);

                                      return (
                                        <div
                                          key={`${job.id}-${field.id}`}
                                          className="rounded-2xl border border-line bg-slate-50 p-3"
                                        >
                                          <div className="flex flex-wrap items-center gap-2">
                                            <p className="text-sm font-semibold text-ink">
                                              {field.label}
                                              {field.required ? " *" : ""}
                                            </p>
                                            <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-500">
                                              {field.type}
                                            </span>
                                            <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-500">
                                              {field.answerSource === "unfilled"
                                                ? "Blank"
                                                : `${field.answerSource} • ${field.confidence}`}
                                            </span>
                                            {field.needsReview ? (
                                              <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                                                Needs review
                                              </span>
                                            ) : null}
                                          </div>
                                          {field.rawQuestion && field.rawQuestion !== field.label ? (
                                            <p className="mt-1 text-xs text-slate-500">{field.rawQuestion}</p>
                                          ) : null}
                                          {value ? (
                                            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                                              {value}
                                            </p>
                                          ) : (
                                            <p className="mt-2 text-sm text-slate-400">Blank</p>
                                          )}
                                          {field.options.length > 0 ? (
                                            <p className="mt-2 text-xs text-slate-500">
                                              Options: {field.options.map((option) => option.label).join(", ")}
                                            </p>
                                          ) : null}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="mt-4 space-y-3">
                            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                              {applicationDraft.summary.fallbackReason ??
                                "The real application form could not be loaded, so this is a smaller fallback draft."}
                            </div>
                            <GreenhouseAiApplicationDraftPanel
                              job={job}
                              detail={jobDetail}
                              existingDraft={applicationDraft}
                            />
                          </div>
                        )}

                        {applicationDraft.documents.coverLetter.available ? (
                          <div className="mt-4 space-y-2">
                            <p className="text-sm font-semibold text-ink">Cover letter draft</p>
                            <pre className="whitespace-pre-wrap rounded-2xl bg-slate-50 p-4 text-sm leading-6 text-slate-700">
                              {applicationDraft.documents.coverLetter.content}
                            </pre>
                          </div>
                        ) : null}

                        <div className="mt-6 space-y-3 border-t border-line pt-4">
                          <Link
                            href={submitHref}
                            className="inline-flex rounded-2xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white"
                          >
                            Submit
                          </Link>
                          {submitRequested && submitResult ? (
                            <div
                              className={`rounded-2xl px-4 py-3 text-sm ${
                                submitResult.status === "not-enabled"
                                  ? "border border-amber-200 bg-amber-50 text-amber-800"
                                  : "border border-slate-200 bg-slate-50 text-slate-700"
                              }`}
                            >
                              {submitResult.message}
                            </div>
                          ) : (
                            <p className="text-xs text-slate-500">
                              This button uses the current Greenhouse submit service. If submission
                              is not enabled yet, the page will show the real status instead of
                              pretending success.
                            </p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="rounded-2xl border border-dashed border-line bg-white p-4 text-sm text-slate-600">
                          The real application form could not be loaded for this role yet. Showing
                          the smaller fallback draft instead.
                        </div>
                        <GreenhouseAiApplicationDraftPanel
                          job={job}
                          detail={jobDetail}
                          existingDraft={applicationDraft}
                        />
                      </div>
                    )}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
