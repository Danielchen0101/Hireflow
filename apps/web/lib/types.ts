export type ExperienceEntry = {
  id: string;
  jobTitle: string;
  company: string;
  location: string;
  employmentType: string;
  startMonth: string;
  startYear: string;
  endMonth: string;
  endYear: string;
  isCurrent: boolean;
  canContactEmployer?: string;
  reasonForLeaving?: string;
  bulletPoints: string;
};

export type CertificationEntry = {
  id: string;
  certificationName: string;
  certificateNumber: string;
  issueDate: string;
  expireDate: string;
};

export type ProjectEntry = {
  id: string;
  projectName: string;
  role: string;
  techStack: string;
  startMonth: string;
  startYear: string;
  endMonth: string;
  endYear: string;
  isCurrent: boolean;
  githubUrl: string;
  demoUrl: string;
  bulletPoints: string;
};

export type LanguageEntry = {
  language: string;
  proficiency: string;
};

export type SupportingDocumentEntry = {
  id: string;
  documentType: "Resume" | "Cover letter" | "Transcript" | "Other";
  fileName: string;
  storagePath: string;
  fileSizeBytes: number | null;
  mimeType: string;
  createdAt: string;
  note?: string;
  resumeId?: string;
};

export type AiAutofillFieldMeta = {
  provider: "ai" | "heuristic";
  source: "resume";
  extractedAt: string;
};

export type AiAutofillMeta = {
  fields?: Partial<Record<string, AiAutofillFieldMeta>>;
  extractionSource?: "resume";
  extractionTimestamp?: string;
};

export type SavedProfileVersion = {
  id: string;
  name: string;
  savedAt: string;
  kind: "progress" | "complete";
  snapshot: Record<string, unknown>;
};

export type ApplicationProfileDetails = {
  legalFirstName?: string;
  middleName?: string;
  legalLastName?: string;
  preferredName?: string;
  phoneCountryCode?: string;
  phoneType?: string;
  phoneNumber?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  county?: string;
  postalCode?: string;
  currentLocation?: string;
  countryRegion?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
  githubUrl?: string;
  school?: string;
  degreeLevel?: string;
  minor?: string;
  gpa?: string;
  educationStartMonth?: string;
  educationStartYear?: string;
  graduationMonth?: string;
  graduationYear?: string;
  relevantCoursework?: string;
  transcriptAvailable?: string;
  workAuthorization?: string;
  authorizedToWorkInUs?: string;
  requiresSponsorship?: string;
  applicationGoal?: string;
  opportunityType?: string;
  workStyle?: string;
  earliestStartDate?: string;
  targetCompensationStart?: string;
  targetCompensationUnit?: string;
  targetCompensationTop?: string;
  availabilityType?: string;
  availableSeasons?: string[];
  availableHoursPerWeek?: string;
  willingToRelocate?: string;
  willingToTravel?: string;
  noticePeriod?: string;
  noticePeriodCustom?: string;
  preferredState?: string;
  preferredCity?: string;
  preferredJobMarkets?: string[];
  gender?: string;
  ethnicityRace?: string;
  veteranStatus?: string;
  disabilityStatus?: string;
  automaticallyGenerateAnswers?: string;
  automaticallyGenerateCoverLetter?: string;
  languages?: string[];
  languageEntries?: LanguageEntry[];
  roleAreas?: string[];
  projectEntries?: ProjectEntry[];
  experienceEntries?: ExperienceEntry[];
  certificationEntries?: CertificationEntry[];
  documentEntries?: SupportingDocumentEntry[];
  certifications?: string;
  referencesNote?: string;
  professionalSummary?: string;
  savedVersions?: SavedProfileVersion[];
  aiAutofillMeta?: AiAutofillMeta;
};

export type ProfileRow = {
  id: string;
  email: string;
  full_name: string | null;
  major: string | null;
  graduation_date: string | null;
  visa_sponsorship_preference: string | null;
  onboarding_completed: boolean;
  application_profile?: ApplicationProfileDetails | null;
};

export type UserPreferencesRow = {
  user_id: string;
  skills: string[];
  preferred_roles: string[];
  preferred_locations: string[];
};

export type ResumeRow = {
  id: string;
  file_name: string;
  storage_path: string;
  file_size_bytes: number | null;
  mime_type: string;
  is_default: boolean;
  created_at: string;
};

export type JobPostRow = {
  id: string;
  company_name: string;
  title: string;
  location: string | null;
  employment_type: string | null;
  apply_url: string;
  description: string | null;
  major_keywords: string[];
  skill_keywords: string[];
};

export type JobMatchRow = {
  job_post_id: string;
  score: number;
  matched_major: boolean;
  matched_skills: string[];
  matched_keywords: string[];
  explanation: string | null;
};

export type ApplicationRow = {
  id: string;
  job_post_id: string;
  status: "pending" | "running" | "submitted" | "failed" | "needs_review" | "updated";
  created_at: string;
  applied_at: string | null;
  last_error: string | null;
};

export type ApplicationWithJobRow = ApplicationRow & {
  job_posts: {
    company_name: string;
    title: string;
    location: string | null;
  } | null;
};

export type GreenhouseJobFieldOption = {
  value: string;
  label: string;
  optionId?: number | null;
  freeForm?: boolean;
};

export type GreenhouseJobField = {
  name: string;
  type: string;
  values: GreenhouseJobFieldOption[];
};

export type GreenhouseJobQuestion = {
  label: string;
  required: boolean;
  kind: "standard" | "location" | "demographic" | "compliance";
  questionId?: number | null;
  fields: GreenhouseJobField[];
};

export type GreenhouseJobSummary = {
  id: number;
  internalJobId: number | null;
  title: string;
  location: string | null;
  absoluteUrl: string;
  updatedAt: string;
  content: string | null;
  departmentNames: string[];
  officeNames: string[];
};

export type GreenhouseJobDetail = GreenhouseJobSummary & {
  metadata: Array<{
    id: number;
    name: string;
    value: string;
    valueType: string;
  }>;
  questions: GreenhouseJobQuestion[];
  locationQuestions: GreenhouseJobQuestion[];
  demographicQuestions: GreenhouseJobQuestion[];
  complianceQuestions: GreenhouseJobQuestion[];
};

export type GreenhouseJobsResult = {
  status: "ready" | "not-configured" | "error";
  boardName: string | null;
  jobs: GreenhouseJobSummary[];
  message: string | null;
};

export type GreenhouseJobDetailResult = {
  status: "ready" | "not-configured" | "error";
  boardName: string | null;
  job: GreenhouseJobDetail | null;
  message: string | null;
};

export type GreenhouseDraftAnswer = {
  question: string;
  fieldName: string;
  answer: string;
  required: boolean;
};

export type DraftApplyProvider = "greenhouse" | "stored" | "unknown";

export type DraftApplyFieldType =
  | "text"
  | "email"
  | "phone"
  | "textarea"
  | "select"
  | "radio"
  | "checkbox"
  | "boolean"
  | "date"
  | "file"
  | "url"
  | "unknown";

export type DraftApplyFieldGroup =
  | "basic"
  | "documents"
  | "education"
  | "experience"
  | "eligibility"
  | "custom";

export type DraftApplyAnswerSource =
  | "exact_profile_match"
  | "similar_profile_match"
  | "exact_submitted_application_match"
  | "similar_submitted_application_match"
  | "ai_generated"
  | "blank";

export type DraftApplyConfidence = "high" | "medium" | "low";

export type DraftApplyField = {
  id: string;
  label: string;
  fieldName: string;
  type: DraftApplyFieldType;
  required: boolean;
  options: GreenhouseJobFieldOption[];
  rawQuestion: string;
  normalizedQuestionKey: string;
  questionKind: GreenhouseJobQuestion["kind"];
  questionId?: number | null;
  group: DraftApplyFieldGroup;
  prefilledValue: string | null;
  answerSource: DraftApplyAnswerSource;
  confidence: DraftApplyConfidence;
  needsReview: boolean;
};

export type DraftApplyDocuments = {
  resume: {
    available: boolean;
    fileName: string | null;
    reference: string | null;
  };
  coverLetter: {
    available: boolean;
    fileName: string | null;
    reference: string | null;
  };
};

export type DraftApplySummary = {
  totalFields: number;
  prefilledFields: number;
  requiredFields: number;
  missingRequiredFields: string[];
  missingRequiredCount: number;
  usedRealQuestions: boolean;
  fallbackReason: string | null;
};

export type GreenhouseApplicationDraft = {
  provider: DraftApplyProvider;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  resumeReference: string | null;
  coverLetterDraft: string;
  answersDraft: GreenhouseDraftAnswer[];
  fields: DraftApplyField[];
  documents: DraftApplyDocuments;
  summary: DraftApplySummary;
};

export type GreenhouseSubmitResult = {
  status: "submitted" | "failed" | "not-configured";
  message: string;
};

export type SavedApplicationAnswerSourceType =
  | "profile"
  | "submitted_application"
  | "ai_generated";

export type SavedApplicationAnswerRow = {
  id: string;
  user_id: string;
  provider: string;
  source_type: SavedApplicationAnswerSourceType;
  question_text: string;
  normalized_question_key: string;
  field_name: string | null;
  field_type: string;
  field_group: string | null;
  answer_value: string;
  option_labels: string[];
  provider_job_id: string | null;
  company_name: string | null;
  job_title: string | null;
  learned_at: string;
  created_at: string;
  updated_at: string;
};

export type JobMajorSlug =
  | "computer-science"
  | "software-engineering"
  | "data-science"
  | "information-technology"
  | "electrical-engineering"
  | "computer-engineering"
  | "mechanical-engineering"
  | "civil-engineering"
  | "industrial-engineering"
  | "mathematics"
  | "statistics"
  | "physics"
  | "chemistry"
  | "biology"
  | "finance"
  | "accounting"
  | "economics"
  | "business-administration"
  | "marketing"
  | "operations"
  | "psychology"
  | "design"
  | "other";

export type JobMajorClassification = {
  primaryMajor: JobMajorSlug;
  matchedMajors: JobMajorSlug[];
  classificationReasons: string[];
  confidence: number;
};

export type AiJobSummary = {
  summary: string;
  salary: string | null;
  location: string | null;
  topRequirements: string[];
  applicationRequirements: string[];
  writingRequirements: string[];
  documentRequirements: string[];
  responsibilities: string[];
  matchReason: string;
  redFlags: string[];
  frictionPoints: string[];
  fitScore: number;
};

export type AiApplicationDraftAnswer = {
  questionType: string;
  question: string;
  answer: string;
};

export type AiApplicationDraft = {
  headline: string;
  whyInterested: string;
  whyFit: string;
  topMatchingSkills: string[];
  resumeHighlights: string[];
  shortAnswers: AiApplicationDraftAnswer[];
  coverLetter: string | null;
};

export type AiStoredJobDraftInput = {
  id: string;
  title: string;
  companyName: string;
  location: string | null;
  employmentType: string | null;
  applyUrl: string;
  description: string | null;
  majorKeywords: string[];
  skillKeywords: string[];
};

export type JobsWorkModeFilter = "all" | "remote" | "in-person" | "hybrid";

export type JobsJobTypeFilter =
  | "all"
  | "internship"
  | "new-grad"
  | "full-time"
  | "part-time"
  | "contract"
  | "temporary"
  | "co-op"
  | "apprenticeship";

export type JobsFilterStateValue = "all" | "remote" | string;

export type JobsFilters = {
  majors: JobMajorSlug[];
  state: JobsFilterStateValue;
  workMode: JobsWorkModeFilter;
  jobType: JobsJobTypeFilter;
};

export type JobsFilterDefaults = JobsFilters & {
  profileFieldsUsed: string[];
};

export type JobsFilterStage = "major" | "state" | "workMode" | "jobType";

export type JobsFilterDiagnostics = {
  rawFetchedCount: number;
  afterMajorCount: number;
  afterStateCount: number;
  afterWorkModeCount: number;
  afterJobTypeCount: number;
  firstZeroStage: JobsFilterStage | null;
};

export type RankedJob<TJob> = {
  job: TJob;
  score: number;
  classification: JobMajorClassification;
  matches: {
    major: boolean;
    state: boolean;
    workMode: boolean;
    jobType: boolean;
  };
};

export type GreenhouseWorkModeFilter = "all" | "remote" | "in-person" | "hybrid";

export type GreenhouseJobTypeFilter = "all" | "intern" | "full-time";

export type GreenhouseJobFilters = {
  major: string;
  location: string;
  workMode: GreenhouseWorkModeFilter;
  jobType: GreenhouseJobTypeFilter;
};

export type GreenhouseJobFilterDefaults = GreenhouseJobFilters & {
  profileFieldsUsed: string[];
};

export type GreenhouseFilteredJob = {
  job: GreenhouseJobSummary;
  score: number;
  matches: {
    major: boolean;
    location: boolean;
    workMode: boolean;
    jobType: boolean;
  };
};
