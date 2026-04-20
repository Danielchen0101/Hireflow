import {
  classifyJobMajor,
  getJobMajorLabel,
  getJobMajorOptions,
  getJobMajorSlugFromLabel,
  getRelatedMajorSlugsForSelection,
} from "@/lib/job-major-classifier";
import type {
  GreenhouseJobSummary,
  JobPostRow,
  JobMajorSlug,
  JobsFilterDefaults,
  JobsFilterDiagnostics,
  JobsFilterStage,
  JobsFilters,
  JobsJobTypeFilter,
  JobsFilterStateValue,
  JobsWorkModeFilter,
  ProfileRow,
  RankedJob,
  UserPreferencesRow,
} from "@/lib/types";

type FilterOption<TValue extends string> = {
  value: TValue;
  label: string;
};

type FilterableJobInput = {
  title: string;
  department?: string | null;
  location: string | null;
  description: string | null;
  metadataText?: string[];
};

export const workModeFilterOptions: FilterOption<JobsWorkModeFilter>[] = [
  { value: "all", label: "All" },
  { value: "remote", label: "Remote" },
  { value: "hybrid", label: "Hybrid" },
  { value: "in-person", label: "In-person" },
];

export const jobTypeFilterOptions: FilterOption<JobsJobTypeFilter>[] = [
  { value: "all", label: "All" },
  { value: "internship", label: "Internship" },
  { value: "new-grad", label: "New Grad" },
  { value: "full-time", label: "Full-time" },
  { value: "part-time", label: "Part-time" },
  { value: "contract", label: "Contract" },
  { value: "temporary", label: "Temporary" },
  { value: "co-op", label: "Co-op" },
  { value: "apprenticeship", label: "Apprenticeship" },
];

const stateEntries = [
  ["AL", "Alabama"],
  ["AK", "Alaska"],
  ["AZ", "Arizona"],
  ["AR", "Arkansas"],
  ["CA", "California"],
  ["CO", "Colorado"],
  ["CT", "Connecticut"],
  ["DE", "Delaware"],
  ["FL", "Florida"],
  ["GA", "Georgia"],
  ["HI", "Hawaii"],
  ["ID", "Idaho"],
  ["IL", "Illinois"],
  ["IN", "Indiana"],
  ["IA", "Iowa"],
  ["KS", "Kansas"],
  ["KY", "Kentucky"],
  ["LA", "Louisiana"],
  ["ME", "Maine"],
  ["MD", "Maryland"],
  ["MA", "Massachusetts"],
  ["MI", "Michigan"],
  ["MN", "Minnesota"],
  ["MS", "Mississippi"],
  ["MO", "Missouri"],
  ["MT", "Montana"],
  ["NE", "Nebraska"],
  ["NV", "Nevada"],
  ["NH", "New Hampshire"],
  ["NJ", "New Jersey"],
  ["NM", "New Mexico"],
  ["NY", "New York"],
  ["NC", "North Carolina"],
  ["ND", "North Dakota"],
  ["OH", "Ohio"],
  ["OK", "Oklahoma"],
  ["OR", "Oregon"],
  ["PA", "Pennsylvania"],
  ["RI", "Rhode Island"],
  ["SC", "South Carolina"],
  ["SD", "South Dakota"],
  ["TN", "Tennessee"],
  ["TX", "Texas"],
  ["UT", "Utah"],
  ["VT", "Vermont"],
  ["VA", "Virginia"],
  ["WA", "Washington"],
  ["WV", "West Virginia"],
  ["WI", "Wisconsin"],
  ["WY", "Wyoming"],
] as const;

export const stateFilterOptions: FilterOption<JobsFilterStateValue>[] = [
  { value: "all", label: "All states" },
  { value: "remote", label: "Remote" },
  ...stateEntries.map(([value, label]) => ({ value, label })),
];

export const majorFilterOptions: FilterOption<JobMajorSlug>[] = getJobMajorOptions();

const stateNameByValue = new Map<string, string>(stateEntries.map(([value, label]) => [value, label]));
const stateValueByNormalizedName = new Map<string, string>(
  stateEntries.flatMap(([value, label]) => [
    [value.toLowerCase(), value],
    [label.toLowerCase(), value],
  ]),
);


const indeedSearchByMajor: Record<string, string> = {
  "computer science": "software engineer",
  "software engineering": "software engineer",
  "data science": "data scientist",
  "information technology": "it specialist",
  "information systems": "systems analyst",
  "electrical engineering": "electrical engineer",
  "computer engineering": "software engineer",
  "mechanical engineering": "mechanical engineer",
  "civil engineering": "civil engineer",
  "industrial engineering": "industrial engineer",
  mathematics: "data analyst",
  statistics: "data analyst",
  physics: "research scientist",
  chemistry: "chemist",
  biology: "research associate",
  finance: "financial analyst",
  accounting: "accountant",
  economics: "business analyst",
  "business administration": "business analyst",
  marketing: "marketing specialist",
  operations: "operations analyst",
  psychology: "research coordinator",
  design: "product designer",
};

function normalizeWhitespace(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function normalizeText(value: string | null | undefined) {
  return normalizeWhitespace(value ?? "").toLowerCase();
}

function stripHtml(value: string | null | undefined) {
  if (!value) {
    return "";
  }

  return normalizeWhitespace(
    value
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">"),
  );
}

function buildFilterText(job: FilterableJobInput) {
  return normalizeText(
    [job.title, job.department, job.location, job.description, ...(job.metadataText ?? [])].join(" "),
  );
}

function inferWorkMode(job: FilterableJobInput): JobsWorkModeFilter {
  const searchText = buildFilterText(job);

  if (searchText.includes("hybrid")) {
    return "hybrid";
  }

  if (searchText.includes("remote")) {
    return "remote";
  }

  if (
    searchText.includes("on-site") ||
    searchText.includes("onsite") ||
    searchText.includes("in-person") ||
    searchText.includes("in person") ||
    searchText.includes("in-office") ||
    searchText.includes("in office")
  ) {
    return "in-person";
  }

  return "in-person";
}

function inferJobType(job: FilterableJobInput): JobsJobTypeFilter {
  const searchText = buildFilterText(job);

  if (/(intern|internship)/.test(searchText)) {
    return "internship";
  }

  if (/(new grad|graduate|entry level)/.test(searchText)) {
    return "new-grad";
  }

  if (/(part-time|part time)/.test(searchText)) {
    return "part-time";
  }

  if (/temporary/.test(searchText)) {
    return "temporary";
  }

  if (/contract/.test(searchText)) {
    return "contract";
  }

  if (/(co-op|co op)/.test(searchText)) {
    return "co-op";
  }

  if (/apprentice/.test(searchText)) {
    return "apprenticeship";
  }

  return "full-time";
}

function resolveStateValue(value: string | null | undefined): JobsFilterStateValue {
  const normalizedValue = normalizeText(value);

  if (!normalizedValue || normalizedValue === "all states") {
    return "all";
  }

  if (normalizedValue === "remote") {
    return "remote";
  }

  return stateValueByNormalizedName.get(normalizedValue) ?? "all";
}

function matchState(job: FilterableJobInput, state: JobsFilterStateValue) {
  if (state === "all") {
    return true;
  }

  const searchText = buildFilterText(job);

  if (state === "remote") {
    return searchText.includes("remote");
  }

  const stateName = stateNameByValue.get(state)?.toLowerCase() ?? "";
  return searchText.includes(` ${state.toLowerCase()} `) || searchText.includes(stateName);
}

function resolveWorkModeFilter(value: string | null | undefined): JobsWorkModeFilter {
  const normalizedValue = normalizeText(value);

  if (normalizedValue === "remote") {
    return "remote";
  }

  if (normalizedValue === "hybrid") {
    return "hybrid";
  }

  if (normalizedValue === "on-site" || normalizedValue === "onsite" || normalizedValue === "in-person") {
    return "in-person";
  }

  return "all";
}

function resolveJobTypeFilter(value: string | null | undefined): JobsJobTypeFilter {
  const normalizedValue = normalizeText(value);

  if (normalizedValue === "internship" || normalizedValue === "intern") {
    return "internship";
  }

  if (normalizedValue === "new grad" || normalizedValue === "new-grad") {
    return "new-grad";
  }

  if (normalizedValue === "full-time" || normalizedValue === "full time") {
    return "full-time";
  }

  if (normalizedValue === "part-time" || normalizedValue === "part time") {
    return "part-time";
  }

  if (normalizedValue === "contract" || normalizedValue === "contract / temporary") {
    return "contract";
  }

  if (normalizedValue === "temporary") {
    return "temporary";
  }

  if (normalizedValue === "co-op" || normalizedValue === "co op") {
    return "co-op";
  }

  if (normalizedValue === "apprenticeship") {
    return "apprenticeship";
  }

  return "all";
}

function parseStateFromLocationText(value: string | null | undefined) {
  const normalizedValue = normalizeText(value);
  if (!normalizedValue) {
    return "all" as const;
  }

  if (normalizedValue.includes("remote")) {
    return "remote" as const;
  }

  const commaParts = normalizedValue.split(",").map((part) => part.trim());
  for (const part of commaParts.reverse()) {
    const stateValue = resolveStateValue(part);
    if (stateValue !== "all") {
      return stateValue;
    }
  }

  for (const [value, label] of stateEntries) {
    if (normalizedValue.includes(label.toLowerCase())) {
      return value;
    }
  }

  return "all" as const;
}

export function getMajorFilterOptions(currentMajor?: string | null) {
  const slug = getJobMajorSlugFromLabel(currentMajor);

  if (slug === "all") {
    return majorFilterOptions;
  }

  const currentOption = majorFilterOptions.find((option) => option.value === slug);
  return currentOption ? majorFilterOptions : majorFilterOptions;
}

export function buildJobsFilterDefaults(
  profile: ProfileRow | null,
  preferences: UserPreferencesRow | null,
): JobsFilterDefaults {
  const details = profile?.application_profile ?? {};
  const profileFieldsUsed: string[] = [];

  const profileMajorSlug = getJobMajorSlugFromLabel(profile?.major ?? null);
  const majors = profileMajorSlug === "all" ? [] : [profileMajorSlug];
  if (profile?.major?.trim()) {
    profileFieldsUsed.push("profiles.major");
  }

  let state = "all" as JobsFilterStateValue;
  if (details.preferredState?.trim()) {
    state = resolveStateValue(details.preferredState);
    profileFieldsUsed.push("profiles.application_profile.preferredState");
  } else if (details.currentLocation?.trim()) {
    state = parseStateFromLocationText(details.currentLocation);
    profileFieldsUsed.push("profiles.application_profile.currentLocation");
  } else if (preferences?.preferred_locations[0]?.trim()) {
    state = parseStateFromLocationText(preferences.preferred_locations[0]);
    profileFieldsUsed.push("user_preferences.preferred_locations");
  }

  const workMode = resolveWorkModeFilter(details.workStyle);
  if (details.workStyle?.trim()) {
    profileFieldsUsed.push("profiles.application_profile.workStyle");
  }

  const jobType = resolveJobTypeFilter(details.opportunityType || details.availabilityType);
  if (details.opportunityType?.trim()) {
    profileFieldsUsed.push("profiles.application_profile.opportunityType");
  } else if (details.availabilityType?.trim()) {
    profileFieldsUsed.push("profiles.application_profile.availabilityType");
  }

  return {
    majors,
    state,
    workMode,
    jobType,
    profileFieldsUsed: Array.from(new Set(profileFieldsUsed)),
  };
}

export function resolveJobsFilters(
  searchParams: Record<string, string | string[] | undefined>,
  defaults: JobsFilterDefaults,
): JobsFilters {
  const readSearchParamValue = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const readSearchParamValues = (value: string | string[] | undefined) => {
    if (Array.isArray(value)) {
      return value.flatMap((entry) => entry.split(","));
    }

    return value ? value.split(",") : [];
  };

  const majors = Array.from(
    new Set(
      readSearchParamValues(searchParams.majors)
        .map((value) => value.trim())
        .filter(Boolean)
        .map((value) => getJobMajorSlugFromLabel(value))
        .filter((value): value is JobMajorSlug => value !== "all"),
    ),
  );
  const hasExplicitAllMajors = readSearchParamValues(searchParams.majors)
    .map((value) => value.trim().toLowerCase())
    .includes("all");
  const majorsMode = readSearchParamValue(searchParams.majorsMode);

  return {
    majors:
      hasExplicitAllMajors || (majorsMode === "custom" && majors.length === 0)
        ? []
        : majors.length > 0
          ? majors
          : defaults.majors,
    state: resolveStateValue(readSearchParamValue(searchParams.state) ?? defaults.state),
    workMode: resolveWorkModeFilter(readSearchParamValue(searchParams.workMode) ?? defaults.workMode),
    jobType: resolveJobTypeFilter(readSearchParamValue(searchParams.jobType) ?? defaults.jobType),
  };
}

export function rankJobs<TJob>(
  jobs: TJob[],
  filters: JobsFilters,
  toFilterableJob: (job: TJob) => FilterableJobInput,
): RankedJob<TJob>[] {
  const selectedMajorSlugs = filters.majors;
  const relatedMajorSlugs = Array.from(
    new Set(selectedMajorSlugs.flatMap((selectedMajorSlug) => getRelatedMajorSlugsForSelection(selectedMajorSlug))),
  );
  const rankedJobs: Array<RankedJob<TJob> | null> = jobs.map((job) => {
    const normalizedJob = toFilterableJob(job);
    const classification = classifyJobMajor({
      title: normalizedJob.title,
      department: normalizedJob.department,
      location: normalizedJob.location,
      description: normalizedJob.description,
    });
    const majorMatch =
      relatedMajorSlugs.length === 0
        ? true
        : relatedMajorSlugs.some(
            (relatedMajorSlug) =>
              classification.primaryMajor === relatedMajorSlug ||
              classification.matchedMajors.includes(relatedMajorSlug),
          );
    const stateMatch = matchState(normalizedJob, filters.state);
    const inferredWorkMode = inferWorkMode(normalizedJob);
    const inferredJobType = inferJobType(normalizedJob);
    const workModeMatch = filters.workMode === "all" ? true : inferredWorkMode === filters.workMode;
    const jobTypeMatch = filters.jobType === "all" ? true : inferredJobType === filters.jobType;

    if (relatedMajorSlugs.length > 0 && !majorMatch) {
      return null;
    }

    if (!stateMatch || !workModeMatch || !jobTypeMatch) {
      return null;
    }

    let score = 0;
    if (relatedMajorSlugs.length > 0 && majorMatch) {
      score += selectedMajorSlugs.includes(classification.primaryMajor) ? 6 : 4;
    }
    if (stateMatch && filters.state !== "all") {
      score += 4;
    }
    if (workModeMatch && filters.workMode !== "all") {
      score += 3;
    }
    if (jobTypeMatch && filters.jobType !== "all") {
      score += 3;
    }

    return {
      job,
      score,
      classification,
      matches: {
        major: majorMatch,
        state: stateMatch,
        workMode: workModeMatch,
        jobType: jobTypeMatch,
      },
    };
  });

  return rankedJobs
    .filter((job): job is RankedJob<TJob> => job !== null)
    .sort((left, right) => right.score - left.score);
}

export function rankGreenhouseJobs(jobs: GreenhouseJobSummary[], filters: JobsFilters) {
  return rankJobs(jobs, filters, (job) => ({
    title: job.title,
    department: job.departmentNames.join(", "),
    location: job.location,
    description: job.content ? stripHtml(job.content) : null,
    metadataText: [...job.officeNames],
  }));
}

export function analyzeGreenhouseJobsFilters(
  jobs: GreenhouseJobSummary[],
  filters: JobsFilters,
): JobsFilterDiagnostics {
  const selectedMajorSlugs = filters.majors;
  const relatedMajorSlugs = Array.from(
    new Set(selectedMajorSlugs.flatMap((selectedMajorSlug) => getRelatedMajorSlugsForSelection(selectedMajorSlug))),
  );
  const normalizedJobs = jobs.map((job) => ({
    title: job.title,
    department: job.departmentNames.join(", "),
    location: job.location,
    description: job.content ? stripHtml(job.content) : null,
    metadataText: [...job.officeNames],
  }));

  const afterMajor = normalizedJobs.filter((job) => {
    if (relatedMajorSlugs.length === 0) {
      return true;
    }

    const classification = classifyJobMajor({
      title: job.title,
      department: job.department,
      location: job.location,
      description: job.description,
    });

    return relatedMajorSlugs.some(
      (relatedMajorSlug) =>
        classification.primaryMajor === relatedMajorSlug || classification.matchedMajors.includes(relatedMajorSlug),
    );
  });
  const afterState = afterMajor.filter((job) => matchState(job, filters.state));
  const afterWorkMode = afterState.filter((job) =>
    filters.workMode === "all" ? true : inferWorkMode(job) === filters.workMode,
  );
  const afterJobType = afterWorkMode.filter((job) =>
    filters.jobType === "all" ? true : inferJobType(job) === filters.jobType,
  );

  const firstZeroStage: JobsFilterStage | null =
    afterMajor.length === 0
      ? "major"
      : afterState.length === 0
        ? "state"
        : afterWorkMode.length === 0
          ? "workMode"
          : afterJobType.length === 0
            ? "jobType"
            : null;

  return {
    rawFetchedCount: jobs.length,
    afterMajorCount: afterMajor.length,
    afterStateCount: afterState.length,
    afterWorkModeCount: afterWorkMode.length,
    afterJobTypeCount: afterJobType.length,
    firstZeroStage,
  };
}

export function rankStoredJobs(jobs: JobPostRow[], filters: JobsFilters) {
  return rankJobs(jobs, filters, (job) => ({
    title: job.title,
    department: null,
    location: job.location,
    description: job.description,
    metadataText: [job.company_name, job.employment_type, ...job.major_keywords, ...job.skill_keywords].filter(
      Boolean,
    ) as string[],
  }));
}

export function buildIndeedSearchFromFilters(filters: JobsFilters) {
  const selectedPrimaryMajor = filters.majors[0];
  const normalizedMajor = selectedPrimaryMajor ? getJobMajorLabel(selectedPrimaryMajor).toLowerCase() : "";
  const majorTerm =
    normalizedMajor
      ? indeedSearchByMajor[normalizedMajor] ?? getJobMajorLabel(selectedPrimaryMajor as JobMajorSlug)
      : "software engineer";

  const jobTypeLabel = jobTypeFilterOptions.find((option) => option.value === filters.jobType)?.label;
  const what = normalizeWhitespace(
    [majorTerm, filters.jobType === "all" ? "" : jobTypeLabel, filters.workMode === "remote" ? "remote" : ""].join(
      " ",
    ),
  );

  const where =
    filters.state === "remote"
      ? "Remote"
      : filters.state === "all"
        ? "United States"
        : stateNameByValue.get(filters.state) ?? "United States";

  return {
    what: what || "software engineer",
    where,
  };
}
