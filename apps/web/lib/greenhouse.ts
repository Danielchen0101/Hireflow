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
  SavedApplicationAnswerRow,
  SupportingDocumentEntry,
  GreenhouseSubmitResult,
  ProfileRow,
  ResumeRow,
  UserPreferencesRow,
} from "@/lib/types";
import { generateApplicationQuestionAnswers } from "@/lib/ai/gemini";
import {
  calculateApplicationQuestionSimilarity,
  isProfileBackedApplicationField,
  isSensitiveApplicationAnswerQuestion,
  normalizeApplicationAnswerKey,
} from "@/lib/application-answer-bank";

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

type GreenhouseDemographicAnswerOptionResponse = {
  id?: number | null;
  label?: string | null;
  free_form?: boolean | null;
  decline_to_answer?: boolean | null;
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

type GreenhouseDemographicQuestionResponse = {
  id?: number | null;
  label?: string | null;
  required?: boolean | null;
  type?: string | null;
  answer_options?: GreenhouseDemographicAnswerOptionResponse[] | null;
};

type GreenhouseDemographicQuestionsResponse = {
  header?: string | null;
  description?: string | null;
  questions?: GreenhouseDemographicQuestionResponse[] | null;
};

type GreenhouseComplianceGroupResponse = {
  type?: string | null;
  description?: string | null;
  questions?: GreenhouseQuestionResponse[] | null;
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
  demographic_questions?: GreenhouseDemographicQuestionsResponse | GreenhouseQuestionResponse[] | null;
  compliance?: GreenhouseComplianceGroupResponse[] | null;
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
  learnedAnswers?: SavedApplicationAnswerRow[] | null;
};

type GreenhouseSubmitInput = {
  jobId: number;
  draft: GreenhouseApplicationDraft;
  boardToken?: string | null;
  resumeUrl?: string | null;
  resumeFileName?: string | null;
  coverLetterUrl?: string | null;
  coverLetterFileName?: string | null;
  submittedFieldValues: Record<string, string>;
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

function isInternalLocationCoordinateField(field: GreenhouseFieldResponse) {
  const normalizedName = field.name
    ?.trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

  return normalizedName === "latitude" || normalizedName === "longitude" || normalizedName === "lat" || normalizedName === "lng";
}

function mapFields(fields: GreenhouseFieldResponse[] | null | undefined): GreenhouseJobField[] {
  return (fields ?? [])
    .filter((field) => !isInternalLocationCoordinateField(field))
    .map((field) => ({
      name: field.name?.trim() || "",
      type: field.type?.trim() || "input_text",
      values: mapFieldOptions(field.values),
    }));
}

function mapQuestions(
  questions: GreenhouseQuestionResponse[] | null | undefined,
  kind: GreenhouseJobQuestion["kind"],
): GreenhouseJobQuestion[] {
  return (questions ?? [])
    .map((question) => ({
      label: question.label?.trim() || "Untitled question",
      required: Boolean(question.required),
      kind,
      fields: mapFields(question.fields),
    }))
    .filter((question) => question.fields.length > 0);
}

function mapDemographicQuestions(
  demographicQuestions: GreenhouseDemographicQuestionsResponse | GreenhouseQuestionResponse[] | null | undefined,
): GreenhouseJobQuestion[] {
  if (Array.isArray(demographicQuestions)) {
    return mapQuestions(demographicQuestions, "demographic");
  }

  return (demographicQuestions?.questions ?? [])
    .map((question) => ({
      label: question.label?.trim() || "Untitled question",
      required: Boolean(question.required),
      kind: "demographic" as const,
      questionId: question.id ?? null,
      fields: [
        {
          name:
            question.label
              ?.trim()
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "_")
              .replace(/^_+|_+$/g, "") || "demographic_question",
          type: question.type?.trim() || "input_text",
          values: (question.answer_options ?? []).map((option) => ({
            value: option.label?.trim() || String(option.id ?? ""),
            label: option.label?.trim() || String(option.id ?? ""),
            optionId: option.id ?? null,
            freeForm: Boolean(option.free_form),
          })),
        },
      ],
    }))
    .filter((question) => question.fields.length > 0);
}

function mapComplianceQuestions(
  complianceGroups: GreenhouseComplianceGroupResponse[] | null | undefined,
): GreenhouseJobQuestion[] {
  return (complianceGroups ?? []).flatMap((group) => mapQuestions(group.questions, "compliance"));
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
    questions: mapQuestions(job.questions, "standard"),
    locationQuestions: mapQuestions(job.location_questions, "location"),
    demographicQuestions: mapDemographicQuestions(job.demographic_questions),
    complianceQuestions: mapComplianceQuestions(job.compliance),
  };
}

function getVisibleApplicationQuestions(job: GreenhouseJobDetail) {
  return [
    ...job.questions,
    ...job.locationQuestions,
    ...job.demographicQuestions,
    ...job.complianceQuestions,
  ];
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

function normalizePhoneParts(phoneNumber: string | undefined, phoneCountryCode: string | undefined) {
  const trimmedPhoneNumber = phoneNumber?.trim() ?? "";
  const storedCallingCode = phoneCountryCode?.trim() ?? "";
  const validStoredCallingCode = /^\+\d{1,3}$/.test(storedCallingCode) ? storedCallingCode : "";

  if (!trimmedPhoneNumber) {
    return {
      phoneCountryCode: validStoredCallingCode,
      phoneNumber: "",
    };
  }

  if (validStoredCallingCode) {
    const withoutStoredCode = trimmedPhoneNumber.startsWith(validStoredCallingCode)
      ? trimmedPhoneNumber.slice(validStoredCallingCode.length).trim()
      : trimmedPhoneNumber;

    return {
      phoneCountryCode: validStoredCallingCode,
      phoneNumber: withoutStoredCode,
    };
  }

  const detectedCallingCode = trimmedPhoneNumber.match(/^\+\d{1,3}/)?.[0] ?? "";

  if (detectedCallingCode) {
    return {
      phoneCountryCode: detectedCallingCode,
      phoneNumber: trimmedPhoneNumber.slice(detectedCallingCode.length).trim(),
    };
  }

  return {
    phoneCountryCode: "",
    phoneNumber: trimmedPhoneNumber,
  };
}

function buildPhone(profile: ProfileRow | null) {
  const applicationProfile = profile?.application_profile ?? {};
  const normalizedPhone = normalizePhoneParts(
    applicationProfile.phoneNumber,
    applicationProfile.phoneCountryCode,
  );

  return normalizeWhitespace(
    [normalizedPhone.phoneCountryCode, normalizedPhone.phoneNumber].filter(Boolean).join(" "),
  );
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

function buildSupportingDocumentReference(document: SupportingDocumentEntry | null) {
  return document ? `${document.fileName} (${document.storagePath})` : null;
}

type ExactProfileFieldKey =
  | "first_name"
  | "last_name"
  | "full_name"
  | "email"
  | "phone"
  | "linkedin"
  | "github"
  | "portfolio"
  | "address_line1"
  | "address_line2"
  | "postal_code"
  | "city"
  | "state"
  | "country"
  | "location"
  | "school"
  | "degree"
  | "major"
  | "minor"
  | "gpa"
  | "graduation"
  | "resume"
  | "cover_letter"
  | "work_authorization"
  | "sponsorship"
  | "relocate"
  | "travel"
  | "start"
  | "compensation";

function normalizeQuestionLabel(question: GreenhouseJobQuestion) {
  return normalizeApplicationAnswerKey(question.label);
}

function normalizeFieldName(field: GreenhouseJobField) {
  return normalizeApplicationAnswerKey("", field.name);
}

function matchesExactFieldOrQuestion(
  normalizedFieldName: string,
  normalizedQuestionLabel: string,
  fieldAliases: string[],
  questionPatterns: RegExp[] = [],
) {
  return fieldAliases.includes(normalizedFieldName) || questionPatterns.some((pattern) => pattern.test(normalizedQuestionLabel));
}

function resolveExactProfileFieldKey(
  question: GreenhouseJobQuestion,
  field: GreenhouseJobField,
): ExactProfileFieldKey | null {
  const normalizedFieldName = normalizeFieldName(field);
  const normalizedQuestionLabel = normalizeQuestionLabel(question);

  if (matchesExactFieldOrQuestion(normalizedFieldName, normalizedQuestionLabel, ["first name"], [/^first name$/])) {
    return "first_name";
  }

  if (matchesExactFieldOrQuestion(normalizedFieldName, normalizedQuestionLabel, ["last name"], [/^last name$/])) {
    return "last_name";
  }

  if (matchesExactFieldOrQuestion(normalizedFieldName, normalizedQuestionLabel, ["full name"], [/^full name$/])) {
    return "full_name";
  }

  if (matchesExactFieldOrQuestion(normalizedFieldName, normalizedQuestionLabel, ["email"], [/^email$/])) {
    return "email";
  }

  if (matchesExactFieldOrQuestion(normalizedFieldName, normalizedQuestionLabel, ["phone", "mobile"], [/^(phone|mobile)$/])) {
    return "phone";
  }

  if (matchesExactFieldOrQuestion(normalizedFieldName, normalizedQuestionLabel, ["linkedin", "linkedin url"], [/^linkedin( profile| url)?$/])) {
    return "linkedin";
  }

  if (matchesExactFieldOrQuestion(normalizedFieldName, normalizedQuestionLabel, ["github", "github url"], [/^github( profile| url)?$/])) {
    return "github";
  }

  if (
    matchesExactFieldOrQuestion(
      normalizedFieldName,
      normalizedQuestionLabel,
      ["portfolio", "portfolio url", "website", "personal site"],
      [/^(portfolio|portfolio url|website|personal website|personal site)$/],
    )
  ) {
    return "portfolio";
  }

  if (
    matchesExactFieldOrQuestion(
      normalizedFieldName,
      normalizedQuestionLabel,
      ["address line1", "address 1"],
      [/^(address line 1|address 1|street address)$/],
    )
  ) {
    return "address_line1";
  }

  if (
    matchesExactFieldOrQuestion(
      normalizedFieldName,
      normalizedQuestionLabel,
      ["address line2", "address 2"],
      [/^(address line 2|address 2|apartment suite)$/],
    )
  ) {
    return "address_line2";
  }

  if (
    matchesExactFieldOrQuestion(
      normalizedFieldName,
      normalizedQuestionLabel,
      ["postal", "postal code", "zip", "zip code"],
      [/^(postal code|zip|zip code)$/],
    )
  ) {
    return "postal_code";
  }

  if (
    matchesExactFieldOrQuestion(
      normalizedFieldName,
      normalizedQuestionLabel,
      ["city", "current city"],
      [/^(city|current city|what city do you live in|which city do you live in)$/],
    )
  ) {
    return "city";
  }

  if (
    matchesExactFieldOrQuestion(
      normalizedFieldName,
      normalizedQuestionLabel,
      ["state", "province", "state province"],
      [/^(state|province|state province|what state do you live in|which state do you live in)$/],
    )
  ) {
    return "state";
  }

  if (
    matchesExactFieldOrQuestion(
      normalizedFieldName,
      normalizedQuestionLabel,
      ["country", "country region"],
      [/^(country|country region)$/],
    )
  ) {
    return "country";
  }

  if (
    matchesExactFieldOrQuestion(
      normalizedFieldName,
      normalizedQuestionLabel,
      ["location", "current location"],
      [/^(location|current location|where are you located|where do you live)$/],
    )
  ) {
    return "location";
  }

  if (
    matchesExactFieldOrQuestion(
      normalizedFieldName,
      normalizedQuestionLabel,
      ["school", "university", "college"],
      [/^(school|university|college)$/],
    )
  ) {
    return "school";
  }

  if (matchesExactFieldOrQuestion(normalizedFieldName, normalizedQuestionLabel, ["degree"], [/^degree$/])) {
    return "degree";
  }

  if (matchesExactFieldOrQuestion(normalizedFieldName, normalizedQuestionLabel, ["major"], [/^major$/])) {
    return "major";
  }

  if (matchesExactFieldOrQuestion(normalizedFieldName, normalizedQuestionLabel, ["minor"], [/^minor$/])) {
    return "minor";
  }

  if (matchesExactFieldOrQuestion(normalizedFieldName, normalizedQuestionLabel, ["gpa"], [/^gpa$/])) {
    return "gpa";
  }

  if (
    matchesExactFieldOrQuestion(
      normalizedFieldName,
      normalizedQuestionLabel,
      ["graduation", "graduation date"],
      [/^(graduation|graduation date|expected graduation|expected graduation date)$/],
    )
  ) {
    return "graduation";
  }

  if (matchesExactFieldOrQuestion(normalizedFieldName, normalizedQuestionLabel, ["resume", "resume text", "cv"], [/^(resume|cv)$/])) {
    return "resume";
  }

  if (
    matchesExactFieldOrQuestion(
      normalizedFieldName,
      normalizedQuestionLabel,
      ["cover letter", "cover letter text"],
      [/^cover letter$/],
    )
  ) {
    return "cover_letter";
  }

  if (
    matchesExactFieldOrQuestion(
      normalizedFieldName,
      normalizedQuestionLabel,
      ["work authorization", "work auth", "authorized to work", "authorized to work in us"],
      [/^(work authorization|us work authorization|are you authorized to work in (the )?(us|united states))$/],
    )
  ) {
    return "work_authorization";
  }

  if (
    matchesExactFieldOrQuestion(
      normalizedFieldName,
      normalizedQuestionLabel,
      ["requires sponsorship", "sponsorship", "visa sponsorship"],
      [
        /^(visa sponsorship question|do you require sponsorship|will you require sponsorship)$/,
        /^(do|will) you now or in the future require sponsorship( for employment visa status)?$/,
      ],
    )
  ) {
    return "sponsorship";
  }

  if (
    matchesExactFieldOrQuestion(
      normalizedFieldName,
      normalizedQuestionLabel,
      ["relocate", "willing to relocate"],
      [/^(relocate|willing to relocate|are you willing to relocate)$/],
    )
  ) {
    return "relocate";
  }

  if (
    matchesExactFieldOrQuestion(
      normalizedFieldName,
      normalizedQuestionLabel,
      ["travel", "willing to travel"],
      [/^(travel|willing to travel|are you willing to travel)$/],
    )
  ) {
    return "travel";
  }

  if (
    matchesExactFieldOrQuestion(
      normalizedFieldName,
      normalizedQuestionLabel,
      ["start date", "earliest start date"],
      [/^(start date|earliest start date|when can you start)$/],
    )
  ) {
    return "start";
  }

  if (
    matchesExactFieldOrQuestion(
      normalizedFieldName,
      normalizedQuestionLabel,
      ["salary", "salary expectations", "compensation", "compensation expectations"],
      [/^(salary|salary expectations|compensation|compensation expectations)$/],
    )
  ) {
    return "compensation";
  }

  return null;
}

function getLegacyWorkEligibilityAnswers(
  applicationProfile: ProfileRow["application_profile"],
  profile: ProfileRow | null,
) {
  const legacyValue = applicationProfile?.workAuthorization || profile?.visa_sponsorship_preference || "";

  return {
    authorizedToWorkInUs:
      applicationProfile?.authorizedToWorkInUs ||
      (legacyValue === "Authorized to work" ? "Yes" : ""),
    requiresSponsorship:
      applicationProfile?.requiresSponsorship ||
      (legacyValue === "Authorized to work" ? "No" : legacyValue === "Requires sponsorship" ? "Yes" : ""),
  };
}

function sortDocumentsByCreatedAt(a: SupportingDocumentEntry, b: SupportingDocumentEntry) {
  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
}

function getProfileResumeDocument(profile: ProfileRow | null, resume: ResumeRow | null) {
  const documents = [...(profile?.application_profile?.documentEntries ?? [])]
    .filter((entry) => entry.documentType === "Resume")
    .sort(sortDocumentsByCreatedAt);

  if (documents.length === 0) {
    return null;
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

function getProfileCoverLetterDocument(profile: ProfileRow | null) {
  return (
    [...(profile?.application_profile?.documentEntries ?? [])]
      .filter((entry) => entry.documentType === "Cover letter")
      .sort(sortDocumentsByCreatedAt)[0] ?? null
  );
}

function normalizeFieldKey(question: GreenhouseJobQuestion, field: GreenhouseJobField) {
  return normalizeApplicationAnswerKey(question.label, field.name);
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
    resume: "Resume/CV",
    resume_text: "Resume/CV",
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

function getDocumentFieldKey(question: GreenhouseJobQuestion, field: GreenhouseJobField) {
  const normalizedKey = normalizeFieldKey(question, field);

  if (normalizedKey.includes("resume") || normalizedKey.includes("cv")) {
    return "resume";
  }

  if (normalizedKey.includes("cover_letter") || normalizedKey.includes("cover letter")) {
    return "cover_letter";
  }

  return null;
}

type VisibleApplicationFieldEntry = {
  question: GreenhouseJobQuestion;
  field: GreenhouseJobField;
  documentKey: string | null;
};

function buildVisibleApplicationFieldEntries(job: GreenhouseJobDetail): VisibleApplicationFieldEntry[] {
  const allFieldEntries = getVisibleApplicationQuestions(job).flatMap((question) =>
    question.fields.map((field) => ({
      question,
      field,
      documentKey: getDocumentFieldKey(question, field),
    })),
  );
  const preferredDocumentFields = new Map<
    string,
    {
      question: GreenhouseJobQuestion;
      field: GreenhouseJobField;
    }
  >();

  for (const entry of allFieldEntries) {
    if (!entry.documentKey) {
      continue;
    }

    const currentType = inferDraftFieldType(entry.question, entry.field);
    const existing = preferredDocumentFields.get(entry.documentKey);

    if (!existing) {
      preferredDocumentFields.set(entry.documentKey, {
        question: entry.question,
        field: entry.field,
      });
      continue;
    }

    const existingType = inferDraftFieldType(existing.question, existing.field);
    if (currentType === "file" && existingType !== "file") {
      preferredDocumentFields.set(entry.documentKey, {
        question: entry.question,
        field: entry.field,
      });
    }
  }

  return allFieldEntries.filter(({ question, field, documentKey }) => {
    if (!documentKey) {
      return true;
    }

    const preferredField = preferredDocumentFields.get(documentKey);
    return Boolean(preferredField && preferredField.question === question && preferredField.field === field);
  });
}

export function buildGreenhouseApplicationFieldMirror(job: GreenhouseJobDetail) {
  return buildVisibleApplicationFieldEntries(job).map(({ question, field }) => ({
    label: getFieldLabel(question, field),
    rawQuestion: question.label,
    fieldName: field.name,
    type: inferDraftFieldType(question, field),
    normalizedQuestionKey: normalizeFieldKey(question, field),
    questionKind: question.kind,
  }));
}

export function compareGreenhouseDraftAgainstApplication(
  job: GreenhouseJobDetail,
  draft: GreenhouseApplicationDraft,
) {
  const applicationFields = buildGreenhouseApplicationFieldMirror(job);
  const draftFields = draft.fields.map((field) => ({
    label: field.label,
    rawQuestion: field.rawQuestion,
    fieldName: field.fieldName,
    type: field.type,
    normalizedQuestionKey: field.normalizedQuestionKey,
    questionKind: field.questionKind,
  }));

  const countMatches = applicationFields.length === draftFields.length;
  const mismatches: Array<{
    index: number;
    application: (typeof applicationFields)[number] | null;
    draft: (typeof draftFields)[number] | null;
  }> = [];
  const maxLength = Math.max(applicationFields.length, draftFields.length);

  for (let index = 0; index < maxLength; index += 1) {
    const applicationField = applicationFields[index] ?? null;
    const draftField = draftFields[index] ?? null;

    if (
      applicationField?.fieldName !== draftField?.fieldName ||
      applicationField?.label !== draftField?.label ||
      applicationField?.normalizedQuestionKey !== draftField?.normalizedQuestionKey
    ) {
      mismatches.push({
        index,
        application: applicationField,
        draft: draftField,
      });
    }
  }

  return {
    applicationFields,
    draftFields,
    countMatches,
    orderMatches: mismatches.length === 0,
    mismatches,
    missingFields: applicationFields.filter(
      (applicationField) =>
        !draftFields.some(
          (draftField) =>
            draftField.fieldName === applicationField.fieldName &&
            draftField.normalizedQuestionKey === applicationField.normalizedQuestionKey,
        ),
    ),
    extraFields: draftFields.filter(
      (draftField) =>
        !applicationFields.some(
          (applicationField) =>
            applicationField.fieldName === draftField.fieldName &&
            applicationField.normalizedQuestionKey === draftField.normalizedQuestionKey,
        ),
    ),
  };
}

function getApplicationFieldLookupKey(question: GreenhouseJobQuestion, field: GreenhouseJobField) {
  const normalizedFieldName = normalizeFilterText(field.name);
  const normalizedQuestionLabel = normalizeFilterText(question.label);
  return normalizedFieldName
    ? `${normalizedFieldName}::${normalizedQuestionLabel}`
    : normalizedQuestionLabel || "application-field";
}

function isSensitiveQuestion(question: GreenhouseJobQuestion, field: GreenhouseJobField) {
  const normalizedText = normalizeFieldKey(question, field);

  return /(gender|race|ethnicity|veteran|disability|sexual orientation|self[- ]?identify|pronouns|demographic)/i.test(
    normalizedText,
  );
}

function isVoluntarySelfIdentificationQuestion(question: GreenhouseJobQuestion, field: GreenhouseJobField) {
  return /(\bgender\b|gender identity|race|ethnicity|veteran|disability|sexual orientation|transgender|self[- ]?identify|demographic)/i.test(
    normalizeFieldKey(question, field),
  );
}

function matchSensitiveOptionValue(options: GreenhouseJobFieldOption[], candidate: string) {
  const normalizedCandidate = normalizeFilterText(candidate);
  if (!normalizedCandidate) {
    return null;
  }

  const matchedOption =
    options.find((option) => normalizeFilterText(option.value) === normalizedCandidate) ??
    options.find((option) => normalizeFilterText(option.label) === normalizedCandidate);

  return matchedOption?.label || matchedOption?.value || null;
}

function matchVoluntaryProfileOptionValue(
  normalizedKey: string,
  options: GreenhouseJobFieldOption[],
  candidate: string | null | undefined,
) {
  const normalizedCandidate = normalizeFilterText(candidate);
  if (!normalizedCandidate) {
    return null;
  }

  const explicitAliases =
    /(disability)/i.test(normalizedKey)
      ? normalizedCandidate === "yes"
        ? ["yes, i have a disability, or have had one in the past"]
        : normalizedCandidate === "no"
          ? ["no, i do not have a disability and have not had one in the past"]
          : []
      : /(veteran)/i.test(normalizedKey)
        ? normalizedCandidate === "i am not a veteran"
          ? ["i am not a protected veteran"]
          : []
        : /(gender identity|how would you describe your gender|gender)/i.test(normalizedKey)
          ? normalizedCandidate === "man"
            ? ["male"]
            : normalizedCandidate === "woman"
              ? ["female"]
              : []
          : [];

  for (const alias of explicitAliases) {
    const matchedAlias = matchSensitiveOptionValue(options, alias);
    if (matchedAlias) {
      return matchedAlias;
    }
  }

  return matchSensitiveOptionValue(options, normalizedCandidate);
}

function getVoluntarySelfIdentificationPrefill(
  question: GreenhouseJobQuestion,
  field: GreenhouseJobField,
  applicationProfile: ProfileRow["application_profile"],
  options: GreenhouseJobFieldOption[],
) {
  const normalizedKey = normalizeFieldKey(question, field);

  const candidateValue =
    (/(disability)/i.test(normalizedKey) ? applicationProfile?.disabilityStatus : null) ||
    (/(veteran)/i.test(normalizedKey) ? applicationProfile?.veteranStatus : null) ||
    (/(ethnicity|race)/i.test(normalizedKey) ? applicationProfile?.ethnicityRace : null) ||
    (/(gender identity|how would you describe your gender|\bgender\b)/i.test(normalizedKey)
      ? applicationProfile?.gender
      : null) ||
    "";

  const matchedValue = candidateValue
    ? matchVoluntaryProfileOptionValue(normalizedKey, options, candidateValue)
    : null;

  return {
    prefilledValue: matchedValue || null,
    answerSource: matchedValue ? ("exact_profile_match" as const) : ("blank" as const),
    confidence: matchedValue ? ("high" as const) : ("low" as const),
  };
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

function normalizeBooleanOptionCandidate(value: string | null | undefined) {
  const normalizedValue = normalizeFilterText(value);

  if (!normalizedValue) {
    return null;
  }

  if (["yes", "true", "y"].includes(normalizedValue) || normalizedValue.startsWith("yes ")) {
    return "Yes";
  }

  if (["no", "false", "n"].includes(normalizedValue) || normalizedValue.startsWith("no ")) {
    return "No";
  }

  return null;
}

function isRelocationStyleBooleanQuestion(normalizedKey: string) {
  return (
    /(relocat|move|based in|based out of|commut|come into|in office|in-office|on-site|onsite|hybrid)/i.test(
      normalizedKey,
    ) &&
    /(yes|no|true|false|willing|office|based|relocat|move)/i.test(normalizedKey)
  );
}

function isDirectBooleanProfileField(normalizedKey: string) {
  return /(authorization|authorized|work_auth|sponsorship|visa|relocate|travel)/i.test(normalizedKey);
}

function getBooleanQuestionPrefill(
  normalizedKey: string,
  options: GreenhouseJobFieldOption[],
  applicationProfile: ProfileRow["application_profile"],
) {
  if (!isRelocationStyleBooleanQuestion(normalizedKey)) {
    return null;
  }

  const relocateCandidate = normalizeBooleanOptionCandidate(applicationProfile?.willingToRelocate);
  const matchedRelocateOption = relocateCandidate ? matchOptionValue(options, relocateCandidate) : null;

  if (matchedRelocateOption) {
    return {
      prefilledValue: matchedRelocateOption,
      answerSource: "similar_profile_match" as const,
      confidence: "medium" as const,
    };
  }

  return {
    prefilledValue: null,
    answerSource: "blank" as const,
    confidence: "low" as const,
  };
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

function shouldReviewPrefilledAnswer(source: DraftApplyAnswerSource) {
  return ["similar_profile_match", "similar_submitted_application_match", "ai_generated"].includes(source);
}

function shouldForceReviewForField(question: GreenhouseJobQuestion, field: GreenhouseJobField, source: DraftApplyAnswerSource) {
  return (
    (inferDraftFieldType(question, field) === "boolean" && source !== "exact_profile_match") ||
    isVoluntarySelfIdentificationQuestion(question, field)
  );
}

function shouldUseAiGeneratedAnswer(question: GreenhouseJobQuestion, field: GreenhouseJobField) {
  const fieldType = inferDraftFieldType(question, field);
  const fieldGroup = inferDraftFieldGroup(question, field);
  const normalizedKey = normalizeFieldKey(question, field);

  if (fieldType === "textarea" || fieldGroup === "custom") {
    return true;
  }

  return /(why|interest|fit|motivation|describe|tell us|explain)/i.test(normalizedKey);
}

async function buildAiGeneratedAnswers(context: GreenhouseDraftContext) {
  if (!context.profile && !context.resume && !context.preferences && !context.email.trim()) {
    return {};
  }

  const questions = getVisibleApplicationQuestions(context.job)
    .flatMap((question) =>
      question.fields.map((field) => ({
        id: getApplicationFieldLookupKey(question, field),
        label: question.label,
        fieldNames: question.fields.map((item) => item.name).filter(Boolean),
        required: question.required,
        shouldGenerate: shouldUseAiGeneratedAnswer(question, field) && !isSensitiveQuestion(question, field),
      })),
    )
    .filter((item) => item.shouldGenerate)
    .map(({ shouldGenerate: _shouldGenerate, ...item }) => item);

  if (questions.length === 0) {
    return {};
  }

  try {
    return await generateApplicationQuestionAnswers({
      job: context.job,
      detail: context.job,
      profile: context.profile,
      preferences: context.preferences ?? null,
      resume: context.resume,
      email: context.email || null,
      questions,
    });
  } catch (error) {
    console.error("[greenhouse] AI question answer generation failed.", error);
    return {};
  }
}

function isSelectLikeFieldType(fieldType: DraftApplyFieldType) {
  return fieldType === "select" || fieldType === "radio" || fieldType === "boolean" || fieldType === "checkbox";
}

function isSavedAnswerFieldCompatible(field: GreenhouseJobField, savedAnswer: SavedApplicationAnswerRow) {
  const currentFieldType = inferDraftFieldType(
    {
      label: "",
      required: false,
      kind: "standard",
      fields: [field],
    },
    field,
  );

  return (
    savedAnswer.field_type === currentFieldType ||
    (isSelectLikeFieldType(currentFieldType) && isSelectLikeFieldType(savedAnswer.field_type as DraftApplyFieldType)) ||
    (!isSelectLikeFieldType(currentFieldType) && !isSelectLikeFieldType(savedAnswer.field_type as DraftApplyFieldType))
  );
}

function normalizeSavedAnswerValueForField(field: GreenhouseJobField, savedAnswer: SavedApplicationAnswerRow) {
  const fieldType = inferDraftFieldType(
    {
      label: "",
      required: false,
      kind: "standard",
      fields: [field],
    },
    field,
  );

  if (fieldType === "checkbox") {
    const selectedValues = savedAnswer.answer_value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .map((item) => matchOptionValue(field.values, item) || item)
      .filter(Boolean);

    return selectedValues.length > 0 ? selectedValues.join(", ") : null;
  }

  if (isSelectLikeFieldType(fieldType)) {
    return matchOptionValue(field.values, savedAnswer.answer_value) || savedAnswer.answer_value;
  }

  return savedAnswer.answer_value.trim() || null;
}

function getSavedAnswerPrefill(
  question: GreenhouseJobQuestion,
  field: GreenhouseJobField,
  learnedAnswers: SavedApplicationAnswerRow[] | null | undefined,
) {
  if (!learnedAnswers || learnedAnswers.length === 0) {
    return null;
  }

  const normalizedKey = normalizeFieldKey(question, field);

  const exactMatch = learnedAnswers.find(
    (answer) =>
      answer.normalized_question_key === normalizedKey && isSavedAnswerFieldCompatible(field, answer),
  );

  if (exactMatch) {
    return {
      prefilledValue: normalizeSavedAnswerValueForField(field, exactMatch),
      answerSource: "exact_submitted_application_match" as const,
      confidence: "high" as const,
    };
  }

  let bestMatch: SavedApplicationAnswerRow | null = null;
  let bestScore = 0;

  for (const answer of learnedAnswers) {
    if (!isSavedAnswerFieldCompatible(field, answer)) {
      continue;
    }

    const similarity = calculateApplicationQuestionSimilarity(normalizedKey, answer.normalized_question_key);
    if (similarity > bestScore) {
      bestScore = similarity;
      bestMatch = answer;
    }
  }

  if (!bestMatch || bestScore < 0.7) {
    return null;
  }

  return {
    prefilledValue: normalizeSavedAnswerValueForField(field, bestMatch),
    answerSource: "similar_submitted_application_match" as const,
    confidence: "medium" as const,
  };
}

function getPrefilledFieldValue(
  question: GreenhouseJobQuestion,
  field: GreenhouseJobField,
  context: GreenhouseDraftContext,
  aiGeneratedAnswers: Record<string, string>,
): {
  prefilledValue: string | null;
  answerSource: DraftApplyAnswerSource;
  confidence: DraftApplyConfidence;
} {
  const applicationProfile = context.profile?.application_profile ?? {};

  if (isVoluntarySelfIdentificationQuestion(question, field)) {
    return getVoluntarySelfIdentificationPrefill(question, field, applicationProfile, field.values);
  }

  if (isSensitiveQuestion(question, field)) {
    return {
      prefilledValue: null,
      answerSource: "blank",
      confidence: "low",
    };
  }
  const normalizedKey = normalizeFieldKey(question, field);
  const fieldType = inferDraftFieldType(question, field);
  const fullName = buildFullName(context.profile, context.email);
  const location = buildLocation(context.profile, context.preferences);
  const graduation = buildGraduationLabel(context.profile);
  const resumeReference =
    buildSupportingDocumentReference(getProfileResumeDocument(context.profile, context.resume)) ||
    buildResumeReference(context.resume);
  const coverLetterReference = buildSupportingDocumentReference(getProfileCoverLetterDocument(context.profile));
  const options = field.values;
  const fieldLookupKey = getApplicationFieldLookupKey(question, field);
  const exactProfileFieldKey = resolveExactProfileFieldKey(question, field);
  const legacyWorkEligibility = getLegacyWorkEligibilityAnswers(applicationProfile, context.profile);

  const directStringValue = (
    value: string | null | undefined,
    source: DraftApplyAnswerSource,
    confidence: DraftApplyConfidence,
  ) => ({
    prefilledValue: value?.trim() || null,
    answerSource: value?.trim() ? source : "blank",
    confidence: value?.trim() ? confidence : "low",
  });

  if (fieldType === "boolean" && !isDirectBooleanProfileField(normalizedKey)) {
    const booleanQuestionPrefill = getBooleanQuestionPrefill(normalizedKey, options, applicationProfile);

    if (booleanQuestionPrefill) {
      return booleanQuestionPrefill;
    }

    return {
      prefilledValue: null,
      answerSource: "blank",
      confidence: "low",
    };
  }

  switch (exactProfileFieldKey) {
    case "first_name":
      return directStringValue(splitFullName(context.profile, context.email).firstName, "exact_profile_match", "high");
    case "last_name":
      return directStringValue(splitFullName(context.profile, context.email).lastName, "exact_profile_match", "high");
    case "full_name":
      return directStringValue(fullName, "exact_profile_match", "high");
    case "email":
      return directStringValue(context.email, "exact_profile_match", "high");
    case "phone":
      return directStringValue(buildPhone(context.profile), "exact_profile_match", "high");
    case "linkedin":
      return directStringValue(applicationProfile.linkedinUrl, "exact_profile_match", "high");
    case "github":
      return directStringValue(applicationProfile.githubUrl, "exact_profile_match", "high");
    case "portfolio": {
      const portfolioValue = applicationProfile.portfolioUrl || applicationProfile.githubUrl;
      return directStringValue(
        portfolioValue,
        applicationProfile.portfolioUrl ? "exact_profile_match" : "similar_profile_match",
        applicationProfile.portfolioUrl ? "high" : "medium",
      );
    }
    case "address_line1":
      return directStringValue(applicationProfile.addressLine1, "exact_profile_match", "high");
    case "address_line2":
      return directStringValue(applicationProfile.addressLine2, "exact_profile_match", "high");
    case "postal_code":
      return directStringValue(applicationProfile.postalCode, "exact_profile_match", "high");
    case "city":
      return directStringValue(
        applicationProfile.city || applicationProfile.preferredCity,
        applicationProfile.city ? "exact_profile_match" : "similar_profile_match",
        applicationProfile.city ? "high" : "medium",
      );
    case "state":
      return directStringValue(
        applicationProfile.state || applicationProfile.preferredState,
        applicationProfile.state ? "exact_profile_match" : "similar_profile_match",
        applicationProfile.state ? "high" : "medium",
      );
    case "country":
      return directStringValue(applicationProfile.countryRegion, "exact_profile_match", "high");
    case "location":
      return directStringValue(
        location,
        applicationProfile.currentLocation ? "exact_profile_match" : "similar_profile_match",
        applicationProfile.currentLocation ? "high" : "medium",
      );
    case "school":
      return directStringValue(applicationProfile.school, "exact_profile_match", "high");
    case "degree":
      return directStringValue(applicationProfile.degreeLevel, "exact_profile_match", "high");
    case "major":
      return directStringValue(context.profile?.major, "exact_profile_match", "high");
    case "minor":
      return directStringValue(applicationProfile.minor, "exact_profile_match", "high");
    case "gpa":
      return directStringValue(applicationProfile.gpa, "exact_profile_match", "high");
    case "graduation":
      return directStringValue(graduation, "exact_profile_match", "high");
    case "resume":
      return directStringValue(resumeReference, "exact_profile_match", "high");
    case "cover_letter":
      return directStringValue(coverLetterReference, "exact_profile_match", "high");
    case "work_authorization": {
      const rawValue = legacyWorkEligibility.authorizedToWorkInUs;
      const optionValue = matchOptionValue(options, rawValue);
      return directStringValue(optionValue || rawValue, "exact_profile_match", rawValue ? "high" : "low");
    }
    case "sponsorship": {
      const rawValue = legacyWorkEligibility.requiresSponsorship;
      const optionValue = matchOptionValue(options, rawValue);
      return directStringValue(optionValue || rawValue, "exact_profile_match", rawValue ? "high" : "low");
    }
    case "relocate": {
      const rawValue = applicationProfile.willingToRelocate || "";
      const optionValue = matchOptionValue(options, rawValue);
      return directStringValue(optionValue || rawValue, "similar_profile_match", rawValue ? "medium" : "low");
    }
    case "travel": {
      const rawValue = applicationProfile.willingToTravel || "";
      const optionValue = matchOptionValue(options, rawValue);
      return directStringValue(optionValue || rawValue, "similar_profile_match", rawValue ? "medium" : "low");
    }
    case "start":
      return directStringValue(applicationProfile.earliestStartDate, "similar_profile_match", "medium");
    case "compensation": {
      const compensation = [applicationProfile.targetCompensationStart, applicationProfile.targetCompensationTop]
        .filter(Boolean)
        .join(" - ");
      return directStringValue(compensation, "similar_profile_match", compensation ? "medium" : "low");
    }
    default:
      break;
  }

  const savedAnswerPrefill = getSavedAnswerPrefill(question, field, context.learnedAnswers);

  if (savedAnswerPrefill?.prefilledValue) {
    return savedAnswerPrefill;
  }

  if (shouldUseAiGeneratedAnswer(question, field)) {
    const aiAnswer = aiGeneratedAnswers[fieldLookupKey]?.trim();

    return {
      prefilledValue: aiAnswer || null,
      answerSource: aiAnswer ? "ai_generated" : "blank",
      confidence: aiAnswer ? "medium" : "low",
    };
  }

  return {
    prefilledValue: null,
    answerSource: "blank",
    confidence: "low",
  };
}

async function buildDraftFields(
  context: GreenhouseDraftContext,
): Promise<DraftApplyField[]> {
  const aiGeneratedAnswers = await buildAiGeneratedAnswers(context);
  const seenIds = new Map<string, number>();
  return buildVisibleApplicationFieldEntries(context.job).map(({ question, field }) => {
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
      const prefill = getPrefilledFieldValue(question, field, context, aiGeneratedAnswers);

      return {
        id,
        label: getFieldLabel(question, field),
        fieldName: field.name,
        type: inferDraftFieldType(question, field),
        required: question.required,
        options: field.values,
        rawQuestion: question.label,
        normalizedQuestionKey: normalizeFieldKey(question, field),
        questionKind: question.kind,
        questionId: question.questionId ?? null,
        group: inferDraftFieldGroup(question, field),
        prefilledValue: prefill.prefilledValue,
        answerSource: prefill.answerSource,
        confidence: prefill.confidence,
        needsReview:
          shouldReviewPrefilledAnswer(prefill.answerSource) ||
          shouldForceReviewForField(question, field, prefill.answerSource),
      };
  });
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
  const allQuestions = getVisibleApplicationQuestions(context.job);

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
        demographic_questions: "true",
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

export async function generateGreenhouseApplicationDraft(
  context: GreenhouseDraftContext,
): Promise<GreenhouseApplicationDraft> {
  const { firstName, lastName } = splitFullName(context.profile, context.email);
  const phone = buildPhone(context.profile);
  const resumeDocument = getProfileResumeDocument(context.profile, context.resume);
  const coverLetterDocument = getProfileCoverLetterDocument(context.profile);
  const resumeReference =
    buildSupportingDocumentReference(resumeDocument) || buildResumeReference(context.resume);
  const coverLetterReference = buildSupportingDocumentReference(coverLetterDocument);
  const fields = await buildDraftFields(context);
  const summary = buildDraftSummary(fields);

  return {
    provider: "greenhouse",
    firstName,
    lastName,
    email: context.email,
    phone,
    resumeReference,
    coverLetterDraft: "",
    answersDraft: buildAnswersDraft(context),
    fields,
    documents: {
      resume: {
        available: Boolean(resumeReference),
        fileName: resumeDocument?.fileName ?? context.resume?.file_name ?? null,
        reference: resumeReference,
      },
      coverLetter: {
        available: Boolean(coverLetterReference),
        fileName: coverLetterDocument?.fileName ?? null,
        reference: coverLetterReference,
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

function getInitialDraftFieldValue(field: DraftApplyField, draft: GreenhouseApplicationDraft) {
  if (field.group === "documents" || field.type === "file") {
    if (/resume/i.test(field.label)) {
      return draft.documents.resume.fileName || draft.documents.resume.reference || "";
    }

    if (/cover letter/i.test(field.label)) {
      return draft.documents.coverLetter.fileName || draft.documents.coverLetter.reference || "";
    }

    return "";
  }

  return field.prefilledValue ?? "";
}

export function buildFinalSubmittedDraftValues(
  draft: GreenhouseApplicationDraft,
  submittedFieldValues: Record<string, string>,
) {
  return draft.fields.map((field) => ({
    field,
    value: (submittedFieldValues[field.id] ?? getInitialDraftFieldValue(field, draft) ?? "").trim(),
  }));
}

function normalizeSubmittedOptionValue(field: DraftApplyField, value: string) {
  const matchedOption =
    field.options.find((option) => option.value === value) ??
    field.options.find((option) => option.label === value) ??
    field.options.find((option) => normalizeFilterText(option.label) === normalizeFilterText(value)) ??
    field.options.find((option) => normalizeFilterText(option.value) === normalizeFilterText(value));

  const rawValue = matchedOption?.value ?? value;

  if (/^\d+$/.test(rawValue)) {
    return Number(rawValue);
  }

  return rawValue;
}

function parseCheckboxValue(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseBooleanValue(value: string) {
  const normalized = normalizeFilterText(value);

  if (["true", "yes", "1"].includes(normalized)) {
    return true;
  }

  if (["false", "no", "0"].includes(normalized)) {
    return false;
  }

  return value;
}

function buildGreenhouseSubmissionPayload(input: GreenhouseSubmitInput) {
  const payload: Record<string, unknown> = {};
  const demographicAnswers = new Map<number, Array<{ answer_option_id: number; text?: string }>>();
  const finalFields = buildFinalSubmittedDraftValues(input.draft, input.submittedFieldValues);

  payload.first_name =
    finalFields.find((entry) => entry.field.fieldName === "first_name")?.value || input.draft.firstName;
  payload.last_name =
    finalFields.find((entry) => entry.field.fieldName === "last_name")?.value || input.draft.lastName;
  payload.email = finalFields.find((entry) => entry.field.fieldName === "email")?.value || input.draft.email;

  const submittedPhone = finalFields.find((entry) => entry.field.fieldName === "phone")?.value || input.draft.phone;
  if (submittedPhone) {
    payload.phone = submittedPhone;
  }

  if (input.resumeUrl && input.resumeFileName) {
    payload.resume_url = input.resumeUrl;
    payload.resume_url_filename = input.resumeFileName;
  }

  if (input.coverLetterUrl && input.coverLetterFileName) {
    payload.cover_letter_url = input.coverLetterUrl;
    payload.cover_letter_url_filename = input.coverLetterFileName;
  }

  for (const { field, value } of finalFields) {
    if (!value || field.group === "documents") {
      continue;
    }

    if (["first_name", "last_name", "email", "phone"].includes(field.fieldName)) {
      continue;
    }

    if (field.questionKind === "compliance") {
      const dataCompliance = (payload.data_compliance as Record<string, unknown> | undefined) ?? {};
      dataCompliance[field.fieldName] = parseBooleanValue(value);
      payload.data_compliance = dataCompliance;
      continue;
    }

    if (field.questionKind === "demographic") {
      if (!field.questionId) {
        continue;
      }

      const selectedValues = field.type === "checkbox" ? parseCheckboxValue(value) : [value];
      const answerOptions = selectedValues
        .map((selectedValue) => {
          const matchedOption =
            field.options.find((option) => option.label === selectedValue) ??
            field.options.find((option) => option.value === selectedValue) ??
            field.options.find(
              (option) => normalizeFilterText(option.label) === normalizeFilterText(selectedValue),
            ) ??
            null;

          if (!matchedOption?.optionId) {
            return null;
          }

          return matchedOption.freeForm
            ? {
                answer_option_id: matchedOption.optionId,
                text: selectedValue,
              }
            : {
                answer_option_id: matchedOption.optionId,
              };
        })
        .filter((item): item is { answer_option_id: number; text?: string } => Boolean(item));

      if (answerOptions.length > 0) {
        demographicAnswers.set(field.questionId, answerOptions);
      }

      continue;
    }

    if (field.type === "checkbox") {
      payload[field.fieldName] = parseCheckboxValue(value).map((item) => normalizeSubmittedOptionValue(field, item));
      continue;
    }

    if (field.type === "select" || field.type === "radio" || field.type === "boolean") {
      payload[field.fieldName] =
        field.type === "boolean"
          ? parseBooleanValue(String(normalizeSubmittedOptionValue(field, value)))
          : normalizeSubmittedOptionValue(field, value);
      continue;
    }

    payload[field.fieldName] = value;
  }

  if (demographicAnswers.size > 0) {
    payload.demographic_answers = Array.from(demographicAnswers.entries()).map(([questionId, answerOptions]) => ({
      question_id: questionId,
      answer_options: answerOptions,
    }));
  }

  return payload;
}

export function buildLearnedApplicationAnswerRows(
  userId: string,
  boardName: string | null,
  job: GreenhouseJobDetail,
  draft: GreenhouseApplicationDraft,
  submittedFieldValues: Record<string, string>,
) {
  return buildFinalSubmittedDraftValues(draft, submittedFieldValues)
    .filter(({ field, value }) => {
      if (!value) {
        return false;
      }

      if (field.questionKind === "demographic") {
        return false;
      }

      if (isSensitiveApplicationAnswerQuestion(field.normalizedQuestionKey)) {
        return false;
      }

      if (isProfileBackedApplicationField(field)) {
        return false;
      }

      return true;
    })
    .map(({ field, value }) => ({
      user_id: userId,
      provider: "greenhouse",
      source_type: "submitted_application" as const,
      question_text: field.rawQuestion || field.label,
      normalized_question_key: field.normalizedQuestionKey,
      field_name: field.fieldName || null,
      field_type: field.type,
      field_group: field.group,
      answer_value: value,
      option_labels: field.options.map((option) => option.label || option.value),
      provider_job_id: String(job.id),
      company_name: boardName,
      job_title: job.title,
    }));
}

export async function submitGreenhouseApplication(
  input: GreenhouseSubmitInput,
): Promise<GreenhouseSubmitResult> {
  const resolvedBoardToken = input.boardToken?.trim() || greenhouseBoardToken;

  if (!resolvedBoardToken || !greenhouseApiKey) {
    return {
      status: "not-configured",
      message: "Greenhouse submission is not configured yet.",
    };
  }

  try {
    const response = await fetch(
      `${GREENHOUSE_API_BASE_URL}/boards/${encodeURIComponent(resolvedBoardToken)}/jobs/${input.jobId}`,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Basic ${Buffer.from(`${greenhouseApiKey}:`).toString("base64")}`,
        },
        body: JSON.stringify(buildGreenhouseSubmissionPayload(input)),
      },
    );

    if (!response.ok) {
      const responseText = await response.text();
      console.error("[greenhouse] Submission failed.", response.status, responseText);

      return {
        status: "failed",
        message: "Greenhouse could not accept this application. Review the required answers and try again.",
      };
    }

    return {
      status: "submitted",
      message: "Application submitted successfully. Future drafts will reuse these final answers when they match.",
    };
  } catch (error) {
    console.error("[greenhouse] Submission failed.", error);

    return {
      status: "failed",
      message: "Greenhouse submission failed right now. Your answers were not learned because the application was not submitted.",
    };
  };
}
