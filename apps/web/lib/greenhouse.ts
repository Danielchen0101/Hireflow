import type {
  DraftApplyAnswerSource,
  DraftApplyConfidence,
  DraftApplyField,
  DraftApplyFieldGroup,
  DraftApplyFieldType,
  DraftApplySummary,
  GreenhouseApplicationDraft,
  GreenhouseDraftAnswer,
  GreenhouseFilteredJob,
  GreenhouseJobFilterDefaults,
  GreenhouseJobFilters,
  GreenhouseJobDetail,
  GreenhouseJobDetailResult,
  GreenhouseJobField,
  GreenhouseJobFieldOption,
  GreenhouseJobQuestion,
  GreenhouseJobTypeFilter,
  GreenhouseJobsResult,
  GreenhouseJobSummary,
  GreenhouseWorkModeFilter,
  GreenhouseSubmitResult,
  ProfileRow,
  ResumeRow,
  UserPreferencesRow,
} from "@/lib/types";

const GREENHOUSE_API_BASE_URL = "https://boards-api.greenhouse.io/v1";
const greenhouseBoardToken = process.env.GREENHOUSE_BOARD_TOKEN?.trim();
const greenhouseApiKey = process.env.GREENHOUSE_API_KEY?.trim();

type GreenhouseDepartmentResponse = {
  id: number;
  name: string;
};

type GreenhouseOfficeResponse = {
  id: number;
  name: string;
  location?: string | null;
};

type GreenhouseFieldOptionResponse = {
  value?: string | number | null;
  label?: string | null;
};

type GreenhouseFieldResponse = {
  name?: string | null;
  type?: string | null;
  values?: GreenhouseFieldOptionResponse[] | null;
};

type GreenhouseQuestionResponse = {
  label?: string | null;
  required?: boolean | null;
  fields?: GreenhouseFieldResponse[] | null;
};

type GreenhouseJobResponse = {
  id: number;
  internal_job_id?: number | null;
  title?: string | null;
  location?: {
    name?: string | null;
  } | null;
  absolute_url?: string | null;
  updated_at?: string | null;
  content?: string | null;
  departments?: GreenhouseDepartmentResponse[] | null;
  offices?: GreenhouseOfficeResponse[] | null;
  metadata?:
    | Array<{
        id?: number | null;
        name?: string | null;
        value?: string | null;
        value_type?: string | null;
      }>
    | null;
  questions?: GreenhouseQuestionResponse[] | null;
  location_questions?: GreenhouseQuestionResponse[] | null;
};

type GreenhouseJobsResponse = {
  jobs?: GreenhouseJobResponse[] | null;
};

type GreenhouseBoardResponse = {
  name?: string | null;
};

type GreenhouseDraftContext = {
  boardName: string | null;
  job: GreenhouseJobDetail;
  profile: ProfileRow | null;
  preferences?: UserPreferencesRow | null;
  email: string;
  resume: ResumeRow | null;
};

type GreenhouseSubmitInput = {
  jobId: number;
  draft: GreenhouseApplicationDraft;
};

function getBoardToken(boardToken = greenhouseBoardToken) {
  return boardToken?.trim() ? boardToken.trim() : null;
}

async function fetchGreenhouseJson<T>(
  path: string,
  boardToken: string,
  searchParams?: Record<string, string>,
): Promise<T> {
  const url = new URL(`${GREENHOUSE_API_BASE_URL}/boards/${encodeURIComponent(boardToken)}${path}`);

  if (searchParams) {
    for (const [key, value] of Object.entries(searchParams)) {
      url.searchParams.set(key, value);
    }
  }

  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Greenhouse request failed with status ${response.status}.`);
  }

  return (await response.json()) as T;
}

function mapFieldOptions(values: GreenhouseFieldOptionResponse[] | null | undefined): GreenhouseJobFieldOption[] {
  return (values ?? []).map((value) => ({
    value: String(value.value ?? ""),
    label: value.label?.trim() || String(value.value ?? ""),
  }));
}

function mapFields(fields: GreenhouseFieldResponse[] | null | undefined): GreenhouseJobField[] {
  return (fields ?? []).map((field) => ({
    name: field.name?.trim() || "",
    type: field.type?.trim() || "input_text",
    values: mapFieldOptions(field.values),
  }));
}

function mapQuestions(questions: GreenhouseQuestionResponse[] | null | undefined): GreenhouseJobQuestion[] {
  return (questions ?? [])
    .map((question) => ({
      label: question.label?.trim() || "Untitled question",
      required: Boolean(question.required),
      fields: mapFields(question.fields),
    }))
    .filter((question) => question.fields.length > 0);
}

function mapJobSummary(job: GreenhouseJobResponse): GreenhouseJobSummary {
  return {
    id: job.id,
    internalJobId: job.internal_job_id ?? null,
    title: job.title?.trim() || "Untitled role",
    location: job.location?.name?.trim() || null,
    absoluteUrl: job.absolute_url?.trim() || "",
    updatedAt: job.updated_at?.trim() || "",
    content: job.content?.trim() || null,
    departmentNames: (job.departments ?? []).map((department) => department.name).filter(Boolean),
    officeNames: (job.offices ?? []).map((office) => office.name).filter(Boolean),
  };
}

function mapJobDetail(job: GreenhouseJobResponse): GreenhouseJobDetail {
  return {
    ...mapJobSummary(job),
    metadata: (job.metadata ?? [])
      .map((item) => ({
        id: item.id ?? 0,
        name: item.name?.trim() || "Metadata",
        value: item.value?.trim() || "",
        valueType: item.value_type?.trim() || "text",
      }))
      .filter((item) => item.id !== 0 || item.value.length > 0),
    questions: mapQuestions(job.questions),
    locationQuestions: mapQuestions(job.location_questions),
  };
}

function normalizeWhitespace(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function normalizeFilterText(value: string | null | undefined) {
  return normalizeWhitespace(value ?? "").toLowerCase();
}

function stripHtml(value: string | null | undefined) {
  if (!value) {
    return "";
  }

  return normalizeWhitespace(
    value
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/(p|div|section|article|li|ul|ol|h1|h2|h3|h4|h5|h6)>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  );
}

function buildJobSearchText(job: GreenhouseJobSummary) {
  return normalizeFilterText(
    [
      job.title,
      job.location,
      job.content,
      ...job.departmentNames,
      ...job.officeNames,
    ].join(" "),
  );
}

const majorKeywordMap: Record<string, string[]> = {
  "computer science": [
    "software",
    "engineer",
    "engineering",
    "developer",
    "backend",
    "frontend",
    "full stack",
    "full-stack",
    "platform",
    "data",
    "machine learning",
    "ai",
  ],
  "software engineering": [
    "software",
    "engineer",
    "engineering",
    "developer",
    "backend",
    "frontend",
    "full stack",
    "platform",
    "ai",
  ],
  "data science": [
    "data",
    "analytics",
    "analyst",
    "machine learning",
    "ai",
    "business intelligence",
    "data engineer",
  ],
  "information systems": [
    "software",
    "systems",
    "it",
    "data",
    "operations",
    "platform",
  ],
  "electrical engineering": [
    "hardware",
    "embedded",
    "firmware",
    "systems",
    "electrical",
    "controls",
    "robotics",
  ],
  "mechanical engineering": [
    "mechanical",
    "hardware",
    "robotics",
    "manufacturing",
    "controls",
    "systems",
  ],
  business: [
    "sales",
    "marketing",
    "operations",
    "finance",
    "strategy",
    "business development",
    "customer success",
  ],
  "business administration": [
    "sales",
    "marketing",
    "operations",
    "finance",
    "strategy",
    "business development",
    "customer success",
  ],
  management: [
    "sales",
    "marketing",
    "operations",
    "finance",
    "strategy",
    "program manager",
  ],
  operations: [
    "operations",
    "strategy",
    "business",
    "program manager",
    "customer support",
  ],
  marketing: [
    "marketing",
    "growth",
    "brand",
    "demand generation",
    "product marketing",
    "communications",
  ],
  finance: [
    "finance",
    "accounting",
    "analyst",
    "fp&a",
    "audit",
    "tax",
    "treasury",
    "strategy",
  ],
  accounting: ["finance", "accounting", "audit", "tax", "compliance"],
  economics: ["finance", "analyst", "strategy", "operations", "business"],
};

function buildMajorKeywords(major: string) {
  const normalizedMajor = normalizeFilterText(major);
  const mappedKeywords = majorKeywordMap[normalizedMajor];
  const fallbackKeywords = normalizedMajor
    .split(/[^a-z0-9]+/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 4);

  return {
    normalizedMajor,
    mappedKeywords: mappedKeywords ?? [],
    fallbackKeywords,
    usesMappedKeywords: Boolean(mappedKeywords?.length),
  };
}

function matchMajor(job: GreenhouseJobSummary, major: string) {
  const normalizedMajor = normalizeFilterText(major);

  if (!normalizedMajor || normalizedMajor === "all") {
    return { isMatch: true, shouldFilter: false };
  }

  const searchText = buildJobSearchText(job);
  const { mappedKeywords, fallbackKeywords, usesMappedKeywords } = buildMajorKeywords(major);
  const keywordsToCheck = usesMappedKeywords ? mappedKeywords : fallbackKeywords;
  const textMatches = keywordsToCheck.some((keyword) => searchText.includes(keyword));

  if (!usesMappedKeywords) {
    return {
      isMatch: textMatches || searchText.includes(normalizedMajor),
      shouldFilter: false,
    };
  }

  return {
    isMatch: textMatches || searchText.includes(normalizedMajor),
    shouldFilter: true,
  };
}

function inferWorkMode(job: GreenhouseJobSummary): GreenhouseWorkModeFilter {
  const searchText = buildJobSearchText(job);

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
    searchText.includes("in-office")
  ) {
    return "in-person";
  }

  return "in-person";
}

function inferJobType(job: GreenhouseJobSummary): GreenhouseJobTypeFilter {
  const searchText = buildJobSearchText(job);

  if (
    /(intern|internship|co-op|co op|new grad|graduate|fellowship|apprentice)/.test(searchText)
  ) {
    return "intern";
  }

  return "full-time";
}

function matchLocation(job: GreenhouseJobSummary, location: string) {
  const normalizedLocation = normalizeFilterText(location);

  if (!normalizedLocation || normalizedLocation === "all") {
    return true;
  }

  const locationText = normalizeFilterText([job.location, ...job.officeNames].join(" "));
  if (!locationText) {
    return false;
  }

  const candidateTokens = normalizedLocation
    .split(/[,/]| - /)
    .map((part) => part.trim())
    .filter(Boolean);

  return candidateTokens.some((token) => token.length >= 2 && locationText.includes(token));
}

function resolveWorkModeFilter(value: string | null | undefined): GreenhouseWorkModeFilter {
  const normalizedValue = normalizeFilterText(value);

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

function resolveJobTypeFilter(value: string | null | undefined): GreenhouseJobTypeFilter {
  const normalizedValue = normalizeFilterText(value);

  if (/(intern|internship|co-op|co op|new grad|graduate|fellowship)/.test(normalizedValue)) {
    return "intern";
  }

  if (normalizedValue === "full-time" || normalizedValue === "full time") {
    return "full-time";
  }

  return "all";
}

function splitFullName(profile: ProfileRow | null, email: string) {
  const applicationProfile = profile?.application_profile ?? {};
  const preferredFirstName = applicationProfile.preferredName?.trim();
  const legalFirstName = applicationProfile.legalFirstName?.trim();
  const legalLastName = applicationProfile.legalLastName?.trim();

  if (preferredFirstName || legalFirstName || legalLastName) {
    return {
      firstName: preferredFirstName || legalFirstName || "",
      lastName: legalLastName || "",
    };
  }

  const fullName = profile?.full_name?.trim();
  if (fullName) {
    const [firstName, ...rest] = fullName.split(/\s+/);
    return {
      firstName: firstName ?? "",
      lastName: rest.join(" "),
    };
  }

  const emailName = email.split("@")[0] ?? "";
  return {
    firstName: emailName,
    lastName: "",
  };
}

function buildPhone(profile: ProfileRow | null) {
  const applicationProfile = profile?.application_profile ?? {};
  const phoneNumber = applicationProfile.phoneNumber?.trim() || "";
  const countryCode = applicationProfile.phoneCountryCode?.trim() || "";

  return normalizeWhitespace(`${countryCode} ${phoneNumber}`.trim());
}

function buildProfileHighlights(profile: ProfileRow | null) {
  const applicationProfile = profile?.application_profile ?? {};
  const highlights = [
    applicationProfile.professionalSummary?.trim(),
    profile?.major ? `I am studying ${profile.major}.` : null,
    applicationProfile.experienceEntries?.[0]?.bulletPoints?.split("\n")[0]?.trim(),
    applicationProfile.projectEntries?.[0]?.bulletPoints?.split("\n")[0]?.trim(),
  ].filter(Boolean);

  return highlights.slice(0, 2).join(" ");
}

function buildFullName(profile: ProfileRow | null, email: string) {
  const { firstName, lastName } = splitFullName(profile, email);
  return normalizeWhitespace([firstName, lastName].filter(Boolean).join(" "));
}

function buildLocation(profile: ProfileRow | null, preferences?: UserPreferencesRow | null) {
  const applicationProfile = profile?.application_profile ?? {};

  return (
    normalizeWhitespace(
      [
        applicationProfile.addressLine1,
        applicationProfile.city,
        applicationProfile.state,
        applicationProfile.postalCode,
      ]
        .filter(Boolean)
        .join(", "),
    ) ||
    applicationProfile.currentLocation?.trim() ||
    normalizeWhitespace(
      [applicationProfile.preferredCity, applicationProfile.preferredState].filter(Boolean).join(", "),
    ) ||
    preferences?.preferred_locations[0]?.trim() ||
    ""
  );
}

function buildGraduationLabel(profile: ProfileRow | null) {
  const applicationProfile = profile?.application_profile ?? {};
  const graduation = [applicationProfile.graduationMonth, applicationProfile.graduationYear]
    .filter(Boolean)
    .join(" ")
    .trim();

  if (graduation) {
    return graduation;
  }

  if (!profile?.graduation_date) {
    return "";
  }

  const parsedDate = new Date(profile.graduation_date);
  if (Number.isNaN(parsedDate.getTime())) {
    return profile.graduation_date;
  }

  return parsedDate.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
  });
}

function buildResumeReference(resume: ResumeRow | null) {
  return resume ? `${resume.file_name} (${resume.storage_path})` : null;
}

function normalizeFieldKey(question: GreenhouseJobQuestion, field: GreenhouseJobField) {
  return normalizeFilterText([field.name, question.label].join(" "));
}

function toReadableLabel(value: string) {
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\burl\b/gi, "URL")
    .replace(/\bgpa\b/gi, "GPA")
    .replace(/\busa?\b/gi, "US")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function getFieldLabel(question: GreenhouseJobQuestion, field: GreenhouseJobField) {
  const normalizedName = field.name.trim().toLowerCase();
  const standardLabelMap: Record<string, string> = {
    first_name: "First name",
    last_name: "Last name",
    full_name: "Full name",
    email: "Email",
    phone: "Phone",
    resume: "Resume",
    resume_text: "Resume",
    cover_letter: "Cover letter",
    cover_letter_text: "Cover letter",
    school: "School",
    degree: "Degree",
    major: "Major",
    linkedin_url: "LinkedIn",
    github_url: "GitHub",
    portfolio_url: "Portfolio",
    website: "Portfolio",
    current_location: "Location",
    work_authorization: "Work authorization",
  };

  if (standardLabelMap[normalizedName]) {
    return standardLabelMap[normalizedName];
  }

  if (question.fields.length > 1 && field.name.trim()) {
    return toReadableLabel(field.name);
  }

  if (question.label.trim() && question.label !== "Untitled question") {
    return question.label;
  }

  return field.name.trim() ? toReadableLabel(field.name) : "Application field";
}

function inferDraftFieldType(question: GreenhouseJobQuestion, field: GreenhouseJobField): DraftApplyFieldType {
  const normalizedName = normalizeFieldKey(question, field);
  const normalizedType = normalizeFilterText(field.type);

  if (normalizedType.includes("file")) {
    return "file";
  }

  if (normalizedType.includes("textarea")) {
    return "textarea";
  }

  if (normalizedType.includes("multi_value_multi_select")) {
    return "checkbox";
  }

  if (normalizedType.includes("multi_value_single_select")) {
    const optionLabels = field.values.map((option) => normalizeFilterText([option.label, option.value].join(" ")));
    const hasBooleanOptions =
      optionLabels.length > 0 &&
      optionLabels.every((option) => ["yes", "no", "true", "false"].includes(option));

    return hasBooleanOptions ? "boolean" : "select";
  }

  if (normalizedName.includes("email")) {
    return "email";
  }

  if (normalizedName.includes("phone") || normalizedName.includes("mobile")) {
    return "phone";
  }

  if (
    normalizedName.includes("linkedin") ||
    normalizedName.includes("github") ||
    normalizedName.includes("portfolio") ||
    normalizedName.includes("website") ||
    normalizedName.includes("url")
  ) {
    return "url";
  }

  if (
    normalizedName.includes("date") ||
    normalizedName.includes("graduation") ||
    normalizedName.includes("earliest_start")
  ) {
    return "date";
  }

  return "text";
}

function inferDraftFieldGroup(question: GreenhouseJobQuestion, field: GreenhouseJobField): DraftApplyFieldGroup {
  const normalizedName = normalizeFieldKey(question, field);

  if (
    normalizedName.includes("resume") ||
    normalizedName.includes("cover letter") ||
    normalizedName.includes("cover_letter") ||
    normalizedName.includes("attachment") ||
    normalizedName.includes("upload") ||
    normalizedName.includes("document") ||
    normalizedName.includes("transcript") ||
    normalizedName.includes("cv")
  ) {
    return "documents";
  }

  if (
    normalizedName.includes("school") ||
    normalizedName.includes("university") ||
    normalizedName.includes("college") ||
    normalizedName.includes("degree") ||
    normalizedName.includes("major") ||
    normalizedName.includes("gpa") ||
    normalizedName.includes("graduation") ||
    normalizedName.includes("coursework")
  ) {
    return "education";
  }

  if (
    normalizedName.includes("experience") ||
    normalizedName.includes("employment") ||
    normalizedName.includes("company") ||
    normalizedName.includes("project") ||
    normalizedName.includes("years") ||
    normalizedName.includes("skills")
  ) {
    return "experience";
  }

  if (
    normalizedName.includes("authorization") ||
    normalizedName.includes("authorized") ||
    normalizedName.includes("sponsorship") ||
    normalizedName.includes("visa") ||
    normalizedName.includes("citizen") ||
    normalizedName.includes("relocate") ||
    normalizedName.includes("travel") ||
    normalizedName.includes("work permit")
  ) {
    return "eligibility";
  }

  if (
    normalizedName.includes("first name") ||
    normalizedName.includes("first_name") ||
    normalizedName.includes("last name") ||
    normalizedName.includes("last_name") ||
    normalizedName.includes("full name") ||
    normalizedName.includes("full_name") ||
    normalizedName.includes("email") ||
    normalizedName.includes("phone") ||
    normalizedName.includes("address") ||
    normalizedName.includes("city") ||
    normalizedName.includes("state") ||
    normalizedName.includes("postal") ||
    normalizedName.includes("country") ||
    normalizedName.includes("location") ||
    normalizedName.includes("linkedin") ||
    normalizedName.includes("github") ||
    normalizedName.includes("portfolio") ||
    normalizedName.includes("website")
  ) {
    return "basic";
  }

  return "custom";
}

function isSensitiveQuestion(question: GreenhouseJobQuestion, field: GreenhouseJobField) {
  const normalizedText = normalizeFieldKey(question, field);

  return /(gender|race|ethnicity|veteran|disability|sexual orientation|self[- ]?identify|pronouns|demographic)/i.test(
    normalizedText,
  );
}

function matchOptionValue(options: GreenhouseJobFieldOption[], candidate: string) {
  const normalizedCandidate = normalizeFilterText(candidate);
  if (!normalizedCandidate) {
    return null;
  }

  const matchedOption =
    options.find((option) => normalizeFilterText(option.value) === normalizedCandidate) ??
    options.find((option) => normalizeFilterText(option.label) === normalizedCandidate) ??
    options.find((option) => normalizeFilterText(option.label).includes(normalizedCandidate)) ??
    options.find((option) => normalizeFilterText(option.value).includes(normalizedCandidate));

  return matchedOption?.label || matchedOption?.value || null;
}

function buildMotivationDraft(context: GreenhouseDraftContext) {
  const profileHighlights = buildProfileHighlights(context.profile);
  const department = context.job.departmentNames[0] ?? "the team";

  return normalizeWhitespace(
    [
      `I'm excited about the ${context.job.title} role.`,
      profileHighlights,
      `My background aligns with ${department}, and I would welcome the chance to contribute here.`,
    ]
      .filter(Boolean)
      .join(" "),
  );
}

function resolveGeneratedAnswerSource(
  preferredSource: DraftApplyAnswerSource | null,
): DraftApplyAnswerSource {
  return preferredSource ?? "ai";
}

function getPrefilledFieldValue(
  question: GreenhouseJobQuestion,
  field: GreenhouseJobField,
  context: GreenhouseDraftContext,
  coverLetterDraft: string,
): {
  prefilledValue: string | null;
  answerSource: DraftApplyAnswerSource;
  confidence: DraftApplyConfidence;
} {
  if (isSensitiveQuestion(question, field)) {
    return {
      prefilledValue: null,
      answerSource: "unfilled",
      confidence: "low",
    };
  }

  const applicationProfile = context.profile?.application_profile ?? {};
  const normalizedKey = normalizeFieldKey(question, field);
  const fieldGroup = inferDraftFieldGroup(question, field);
  const fieldType = inferDraftFieldType(question, field);
  const fullName = buildFullName(context.profile, context.email);
  const location = buildLocation(context.profile, context.preferences);
  const graduation = buildGraduationLabel(context.profile);
  const resumeReference = buildResumeReference(context.resume);
  const options = field.values;

  const directStringValue = (
    value: string | null | undefined,
    source: DraftApplyAnswerSource,
    confidence: DraftApplyConfidence,
  ) => ({
    prefilledValue: value?.trim() || null,
    answerSource: value?.trim() ? source : "unfilled",
    confidence: value?.trim() ? confidence : "low",
  });

  if (normalizedKey.includes("first_name") || normalizedKey.includes("first name")) {
    return directStringValue(splitFullName(context.profile, context.email).firstName, "profile", "high");
  }

  if (normalizedKey.includes("last_name") || normalizedKey.includes("last name")) {
    return directStringValue(splitFullName(context.profile, context.email).lastName, "profile", "high");
  }

  if (normalizedKey.includes("full_name") || normalizedKey.includes("full name")) {
    return directStringValue(fullName, "profile", "high");
  }

  if (normalizedKey.includes("email")) {
    return directStringValue(context.email, "profile", "high");
  }

  if (normalizedKey.includes("phone")) {
    return directStringValue(buildPhone(context.profile), "profile", "high");
  }

  if (normalizedKey.includes("linkedin")) {
    return directStringValue(applicationProfile.linkedinUrl, "profile", "high");
  }

  if (normalizedKey.includes("github")) {
    return directStringValue(applicationProfile.githubUrl, "profile", "high");
  }

  if (
    normalizedKey.includes("portfolio") ||
    normalizedKey.includes("website") ||
    normalizedKey.includes("personal_site")
  ) {
    return directStringValue(
      applicationProfile.portfolioUrl || applicationProfile.githubUrl,
      "profile",
      "medium",
    );
  }

  if (fieldGroup === "basic" && (normalizedKey.includes("address_line1") || normalizedKey.includes("address 1"))) {
    return directStringValue(applicationProfile.addressLine1, "profile", "high");
  }

  if (fieldGroup === "basic" && (normalizedKey.includes("address_line2") || normalizedKey.includes("address 2"))) {
    return directStringValue(applicationProfile.addressLine2, "profile", "high");
  }

  if (fieldGroup === "basic" && (normalizedKey.includes("postal") || normalizedKey.includes("zip"))) {
    return directStringValue(applicationProfile.postalCode, "profile", "high");
  }

  if (fieldGroup === "basic" && normalizedKey.includes("city")) {
    return directStringValue(applicationProfile.city || applicationProfile.preferredCity, "profile", "high");
  }

  if (fieldGroup === "basic" && normalizedKey.includes("state")) {
    return directStringValue(applicationProfile.state || applicationProfile.preferredState, "profile", "high");
  }

  if (fieldGroup === "basic" && normalizedKey.includes("country")) {
    return directStringValue(applicationProfile.countryRegion, "profile", "high");
  }

  if (fieldGroup === "basic" && normalizedKey.includes("location")) {
    return directStringValue(location, location ? "preferences" : "unfilled", location ? "medium" : "low");
  }

  if (
    fieldGroup === "education" &&
    (normalizedKey.includes("school") || normalizedKey.includes("university") || normalizedKey.includes("college"))
  ) {
    return directStringValue(applicationProfile.school, "profile", "high");
  }

  if (fieldGroup === "education" && normalizedKey.includes("degree")) {
    return directStringValue(applicationProfile.degreeLevel, "profile", "high");
  }

  if (fieldGroup === "education" && normalizedKey.includes("major")) {
    return directStringValue(context.profile?.major, "profile", "high");
  }

  if (fieldGroup === "education" && normalizedKey.includes("minor")) {
    return directStringValue(applicationProfile.minor, "profile", "high");
  }

  if (fieldGroup === "education" && normalizedKey.includes("gpa")) {
    return directStringValue(applicationProfile.gpa, "profile", "high");
  }

  if (fieldGroup === "education" && (normalizedKey.includes("graduation") || normalizedKey.includes("graduate"))) {
    return directStringValue(graduation, "profile", "high");
  }

  if (normalizedKey.includes("resume")) {
    return directStringValue(resumeReference, "resume", "high");
  }

  if (normalizedKey.includes("cover_letter") || normalizedKey.includes("cover letter")) {
    return directStringValue(coverLetterDraft, "ai", "medium");
  }

  if (
    fieldGroup === "eligibility" &&
    (normalizedKey.includes("authorization") ||
      normalizedKey.includes("authorized") ||
      normalizedKey.includes("work_auth"))
  ) {
    const rawValue =
      applicationProfile.authorizedToWorkInUs ||
      applicationProfile.workAuthorization ||
      context.profile?.visa_sponsorship_preference ||
      "";
    const optionValue = matchOptionValue(options, rawValue);
    return directStringValue(optionValue || rawValue, "profile", rawValue ? "high" : "low");
  }

  if (fieldGroup === "eligibility" && (normalizedKey.includes("sponsorship") || normalizedKey.includes("visa"))) {
    const rawValue = applicationProfile.requiresSponsorship || context.profile?.visa_sponsorship_preference || "";
    const optionValue = matchOptionValue(options, rawValue);
    return directStringValue(optionValue || rawValue, "profile", rawValue ? "high" : "low");
  }

  if (fieldGroup === "eligibility" && normalizedKey.includes("relocate")) {
    const rawValue = applicationProfile.willingToRelocate || "";
    const optionValue = matchOptionValue(options, rawValue);
    return directStringValue(optionValue || rawValue, "profile", rawValue ? "medium" : "low");
  }

  if (fieldGroup === "eligibility" && normalizedKey.includes("travel")) {
    const rawValue = applicationProfile.willingToTravel || "";
    const optionValue = matchOptionValue(options, rawValue);
    return directStringValue(optionValue || rawValue, "profile", rawValue ? "medium" : "low");
  }

  if (normalizedKey.includes("start")) {
    return directStringValue(applicationProfile.earliestStartDate, "profile", "medium");
  }

  if (normalizedKey.includes("compensation") || normalizedKey.includes("salary") || normalizedKey.includes("pay")) {
    const compensation = [applicationProfile.targetCompensationStart, applicationProfile.targetCompensationTop]
      .filter(Boolean)
      .join(" - ");
    return directStringValue(compensation, "profile", compensation ? "medium" : "low");
  }

  if (normalizedKey.includes("why") || normalizedKey.includes("interest") || normalizedKey.includes("fit")) {
    return {
      prefilledValue: buildMotivationDraft(context) || null,
      answerSource: resolveGeneratedAnswerSource("ai"),
      confidence: "medium",
    };
  }

  if (fieldType === "textarea" || fieldGroup === "custom") {
    const answer = buildGenericAnswer(question, context).trim();
    return {
      prefilledValue: answer || null,
      answerSource: answer ? resolveGeneratedAnswerSource("ai") : "unfilled",
      confidence: answer ? "low" : "low",
    };
  }

  return {
    prefilledValue: null,
    answerSource: "unfilled",
    confidence: "low",
  };
}

function buildDraftFields(
  context: GreenhouseDraftContext,
  coverLetterDraft: string,
): DraftApplyField[] {
  const allQuestions = [...context.job.locationQuestions, ...context.job.questions];
  const seenIds = new Map<string, number>();

  return allQuestions.flatMap((question) =>
    question.fields.map((field) => {
      const baseId =
        field.name.trim() ||
        question.label
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "") ||
        "application-field";
      const nextIndex = (seenIds.get(baseId) ?? 0) + 1;
      seenIds.set(baseId, nextIndex);
      const id = nextIndex === 1 ? baseId : `${baseId}-${nextIndex}`;
      const prefill = getPrefilledFieldValue(question, field, context, coverLetterDraft);

      return {
        id,
        label: getFieldLabel(question, field),
        type: inferDraftFieldType(question, field),
        required: question.required,
        options: field.values,
        rawQuestion: question.label,
        group: inferDraftFieldGroup(question, field),
        prefilledValue: prefill.prefilledValue,
        answerSource: prefill.answerSource,
        confidence: prefill.confidence,
        needsReview: question.required || prefill.answerSource === "ai" || prefill.confidence !== "high",
      };
    }),
  );
}

function buildDraftSummary(fields: DraftApplyField[]): DraftApplySummary {
  const requiredFields = fields.filter((field) => field.required);
  const missingRequiredFields = requiredFields
    .filter((field) => !field.prefilledValue?.trim())
    .map((field) => field.label);

  return {
    totalFields: fields.length,
    prefilledFields: fields.filter((field) => Boolean(field.prefilledValue?.trim())).length,
    requiredFields: requiredFields.length,
    missingRequiredFields,
    missingRequiredCount: missingRequiredFields.length,
    usedRealQuestions: fields.length > 0,
    fallbackReason: fields.length > 0 ? null : "The real application form could not be loaded for this job.",
  };
}

function buildGenericAnswer(question: GreenhouseJobQuestion, context: GreenhouseDraftContext) {
  const fieldNames = question.fields.map((field) => field.name.toLowerCase());
  const firstField = question.fields[0];
  const applicationProfile = context.profile?.application_profile ?? {};

  if (fieldNames.some((fieldName) => fieldName.includes("linkedin")) && applicationProfile.linkedinUrl) {
    return applicationProfile.linkedinUrl;
  }

  if (
    fieldNames.some(
      (fieldName) =>
        fieldName.includes("portfolio") || fieldName.includes("website") || fieldName.includes("personal_site"),
    )
  ) {
    return applicationProfile.portfolioUrl || applicationProfile.githubUrl || "";
  }

  if (fieldNames.some((fieldName) => fieldName.includes("github")) && applicationProfile.githubUrl) {
    return applicationProfile.githubUrl;
  }

  if (fieldNames.some((fieldName) => fieldName.includes("school")) && applicationProfile.school) {
    return applicationProfile.school;
  }

  if (
    fieldNames.some(
      (fieldName) =>
        fieldName.includes("authorization") ||
        fieldName.includes("authorized") ||
        fieldName.includes("work_auth"),
    ) &&
    applicationProfile.authorizedToWorkInUs
  ) {
    return applicationProfile.authorizedToWorkInUs;
  }

  if (
    fieldNames.some((fieldName) => fieldName.includes("sponsorship")) &&
    applicationProfile.requiresSponsorship
  ) {
    return applicationProfile.requiresSponsorship;
  }

  if (fieldNames.some((fieldName) => fieldName.includes("location"))) {
    return (
      applicationProfile.currentLocation ||
      [applicationProfile.preferredCity, applicationProfile.preferredState].filter(Boolean).join(", ")
    );
  }

  if (fieldNames.some((fieldName) => fieldName.includes("salary") || fieldName.includes("compensation"))) {
    const compensation = [applicationProfile.targetCompensationStart, applicationProfile.targetCompensationTop]
      .filter(Boolean)
      .join(" - ");
    return compensation || "Review compensation expectations before submission.";
  }

  if (fieldNames.some((fieldName) => fieldName.includes("start")) && applicationProfile.earliestStartDate) {
    return applicationProfile.earliestStartDate;
  }

  if (firstField?.type === "multi_value_single_select" || firstField?.type === "multi_value_multi_select") {
    return "Review and choose the correct Greenhouse option before submission.";
  }

  const profileHighlights = buildProfileHighlights(context.profile);
  const targetDepartment = context.job.departmentNames[0] ?? "this team";
  const fallbackAnswer = `I am interested in the ${context.job.title} role and believe my background aligns well with ${targetDepartment}.`;

  return profileHighlights || fallbackAnswer;
}

function buildAnswersDraft(context: GreenhouseDraftContext): GreenhouseDraftAnswer[] {
  const allQuestions = [...context.job.locationQuestions, ...context.job.questions];

  return allQuestions
    .map((question) => {
      const fieldName = question.fields[0]?.name ?? question.label;
      const normalizedFieldName = fieldName.toLowerCase();

      if (
        [
          "first_name",
          "last_name",
          "email",
          "phone",
          "resume",
          "resume_text",
          "cover_letter",
          "cover_letter_text",
        ].includes(normalizedFieldName)
      ) {
        return null;
      }

      const answer = buildGenericAnswer(question, context).trim();

      return {
        question: question.label,
        fieldName,
        answer: answer || "Review this answer before submission.",
        required: question.required,
      };
    })
    .filter((answer): answer is GreenhouseDraftAnswer => Boolean(answer));
}

export async function fetchGreenhouseJobs(boardToken?: string): Promise<GreenhouseJobsResult> {
  const resolvedBoardToken = getBoardToken(boardToken);

  if (!resolvedBoardToken) {
    return {
      status: "not-configured",
      boardName: null,
      jobs: [],
      message: "Greenhouse board token is not configured yet.",
    };
  }

  try {
    const [board, jobsResponse] = await Promise.all([
      fetchGreenhouseJson<GreenhouseBoardResponse>("", resolvedBoardToken),
      fetchGreenhouseJson<GreenhouseJobsResponse>("/jobs", resolvedBoardToken, { content: "true" }),
    ]);

    return {
      status: "ready",
      boardName: board.name?.trim() || null,
      jobs: (jobsResponse.jobs ?? []).map(mapJobSummary),
      message: null,
    };
  } catch (error) {
    return {
      status: "error",
      boardName: null,
      jobs: [],
      message: error instanceof Error ? error.message : "Failed to load Greenhouse jobs.",
    };
  }
}

export async function fetchGreenhouseJobDetail(
  jobId: number,
  boardToken?: string,
): Promise<GreenhouseJobDetailResult> {
  const resolvedBoardToken = getBoardToken(boardToken);

  if (!resolvedBoardToken) {
    return {
      status: "not-configured",
      boardName: null,
      job: null,
      message: "Greenhouse board token is not configured yet.",
    };
  }

  try {
    const [board, job] = await Promise.all([
      fetchGreenhouseJson<GreenhouseBoardResponse>("", resolvedBoardToken),
      fetchGreenhouseJson<GreenhouseJobResponse>(`/jobs/${jobId}`, resolvedBoardToken, {
        questions: "true",
      }),
    ]);

    return {
      status: "ready",
      boardName: board.name?.trim() || null,
      job: mapJobDetail(job),
      message: null,
    };
  } catch (error) {
    return {
      status: "error",
      boardName: null,
      job: null,
      message: error instanceof Error ? error.message : "Failed to load Greenhouse job detail.",
    };
  }
}

export function generateGreenhouseApplicationDraft(
  context: GreenhouseDraftContext,
): GreenhouseApplicationDraft {
  const { firstName, lastName } = splitFullName(context.profile, context.email);
  const phone = buildPhone(context.profile);
  const profileHighlights = buildProfileHighlights(context.profile);
  const boardName = context.boardName || "the hiring team";
  const department = context.job.departmentNames[0] ?? "the team";
  const descriptionSummary = stripHtml(context.job.content).slice(0, 280);
  const resumeReference = buildResumeReference(context.resume);
  const coverLetterDraft = [
    `Dear ${boardName} team,`,
    `I am excited to apply for the ${context.job.title} role.`,
    profileHighlights ||
      `My background aligns with ${department}, and I am eager to contribute to the team.`,
    descriptionSummary
      ? `I am especially interested in the role's focus on ${descriptionSummary}.`
      : `I would welcome the chance to contribute to ${department}.`,
    "Thank you for your consideration.",
  ]
    .filter(Boolean)
    .join("\n\n");
  const fields = buildDraftFields(context, coverLetterDraft);
  const summary = buildDraftSummary(fields);

  return {
    provider: "greenhouse",
    firstName,
    lastName,
    email: context.email,
    phone,
    resumeReference,
    coverLetterDraft,
    answersDraft: buildAnswersDraft(context),
    fields,
    documents: {
      resume: {
        available: Boolean(resumeReference),
        fileName: context.resume?.file_name ?? null,
        reference: resumeReference,
      },
      coverLetter: {
        available: coverLetterDraft.trim().length > 0,
        content: coverLetterDraft,
      },
    },
    summary,
  };
}

export function buildGreenhouseJobFilterDefaults(
  profile: ProfileRow | null,
  preferences: UserPreferencesRow | null,
): GreenhouseJobFilterDefaults {
  const details = profile?.application_profile ?? {};
  const profileFieldsUsed: string[] = [];

  const major = profile?.major?.trim() || "All";
  if (profile?.major?.trim()) {
    profileFieldsUsed.push("profiles.major");
  }

  const location =
    [details.preferredCity, details.preferredState].filter(Boolean).join(", ") ||
    details.currentLocation?.trim() ||
    preferences?.preferred_locations[0]?.trim() ||
    "All";
  if (details.preferredCity?.trim() || details.preferredState?.trim()) {
    profileFieldsUsed.push("profiles.application_profile.preferredCity");
    profileFieldsUsed.push("profiles.application_profile.preferredState");
  } else if (details.currentLocation?.trim()) {
    profileFieldsUsed.push("profiles.application_profile.currentLocation");
  } else if (preferences?.preferred_locations[0]?.trim()) {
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
    major,
    location,
    workMode,
    jobType,
    profileFieldsUsed: Array.from(new Set(profileFieldsUsed)),
  };
}

export function resolveGreenhouseJobFilters(
  searchParams: Record<string, string | string[] | undefined>,
  defaults: GreenhouseJobFilterDefaults,
): GreenhouseJobFilters {
  const readSearchParamValue = (value: string | string[] | undefined) =>
    Array.isArray(value) ? value[0] : value;

  const major = readSearchParamValue(searchParams.greenhouseMajor);
  const location = readSearchParamValue(searchParams.greenhouseLocation);
  const workMode = readSearchParamValue(searchParams.greenhouseWorkMode);
  const jobType = readSearchParamValue(searchParams.greenhouseJobType);

  return {
    major: normalizeWhitespace(major ?? defaults.major) || "All",
    location: normalizeWhitespace(location ?? defaults.location) || "All",
    workMode: resolveWorkModeFilter(workMode ?? defaults.workMode),
    jobType: resolveJobTypeFilter(jobType ?? defaults.jobType),
  };
}

export function filterGreenhouseJobs(
  jobs: GreenhouseJobSummary[],
  filters: GreenhouseJobFilters,
): GreenhouseFilteredJob[] {
  const scoredJobs: Array<GreenhouseFilteredJob | null> = jobs.map((job) => {
      const majorMatch = matchMajor(job, filters.major);
      const locationMatch = matchLocation(job, filters.location);
      const workMode = inferWorkMode(job);
      const jobType = inferJobType(job);
      const workModeMatch = filters.workMode === "all" ? true : workMode === filters.workMode;
      const jobTypeMatch = filters.jobType === "all" ? true : jobType === filters.jobType;

      if (majorMatch.shouldFilter && !majorMatch.isMatch) {
        return null;
      }

      if (!locationMatch || !workModeMatch || !jobTypeMatch) {
        return null;
      }

      let score = 0;
      if (majorMatch.isMatch && normalizeFilterText(filters.major) !== "all") {
        score += 6;
      }
      if (locationMatch && normalizeFilterText(filters.location) !== "all") {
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
        matches: {
          major: majorMatch.isMatch,
          location: locationMatch,
          workMode: workModeMatch,
          jobType: jobTypeMatch,
        },
      };
    });

  return scoredJobs
    .filter((job): job is GreenhouseFilteredJob => job !== null)
    .sort((left, right) => right.score - left.score || left.job.title.localeCompare(right.job.title));
}

export async function submitGreenhouseApplication(
  _input: GreenhouseSubmitInput,
): Promise<GreenhouseSubmitResult> {
  if (!greenhouseBoardToken || !greenhouseApiKey) {
    return {
      status: "not-configured",
      message: "Greenhouse submission is not configured yet.",
    };
  }

  return {
    status: "not-enabled",
    message: "Greenhouse submission is reserved for a later phase and is not enabled yet.",
  };
}
