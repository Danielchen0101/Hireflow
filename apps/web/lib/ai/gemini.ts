import "server-only";

import { GoogleGenAI, Type } from "@google/genai";
import type {
  AiApplicationDraft,
  AiApplicationDraftAnswer,
  AiJobSummary,
  AiStoredJobDraftInput,
  GreenhouseApplicationDraft,
  GreenhouseJobDetail,
  GreenhouseJobSummary,
  ProfileRow,
  ProjectEntry,
  ResumeRow,
  SavedApplicationAnswerRow,
  UserPreferencesRow,
} from "@/lib/types";
import {
  extractExperienceBlocksFromResumeText,
  mergeExtractedResumeInfo,
  prepareResumeTextForExtraction,
  type ExtractedResumeInfo,
} from "@/lib/resume-extraction";
import { degreeLevelOptions, majorOptions, monthOptions } from "@/lib/profile-options";

const GEMINI_MODEL = "gemini-2.5-flash";

type GeminiContext = {
  profile: ProfileRow | null;
  preferences: UserPreferencesRow | null;
  resume: ResumeRow | null;
  email: string | null;
  learnedAnswers?: SavedApplicationAnswerRow[] | null;
};

type GenerateJobSummaryInput = GeminiContext & {
  job: GreenhouseJobSummary;
  detail: GreenhouseJobDetail | null;
};

type GenerateApplicationDraftInput = GeminiContext & {
  job: GreenhouseJobSummary | AiStoredJobDraftInput;
  detail: GreenhouseJobDetail | null;
  existingDraft: GreenhouseApplicationDraft | null;
};

type GenerateApplicationQuestionAnswersInput = GeminiContext & {
  job: GreenhouseJobSummary;
  detail: GreenhouseJobDetail | null;
  questions: Array<{
    id: string;
    label: string;
    fieldNames: string[];
    required: boolean;
  }>;
};

export type ResumeExtractionResult = {
  extracted: ExtractedResumeInfo;
  fieldSources: Partial<Record<keyof ExtractedResumeInfo, string>>;
  rejectedFields: string[];
};

const jobSummarySchema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    salary: { type: Type.STRING, nullable: true },
    location: { type: Type.STRING, nullable: true },
    topRequirements: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    applicationRequirements: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    writingRequirements: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    documentRequirements: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    responsibilities: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    matchReason: { type: Type.STRING },
    redFlags: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    frictionPoints: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    fitScore: { type: Type.INTEGER },
  },
  required: [
    "summary",
    "salary",
    "location",
    "topRequirements",
    "applicationRequirements",
    "writingRequirements",
    "documentRequirements",
    "responsibilities",
    "matchReason",
    "redFlags",
    "frictionPoints",
    "fitScore",
  ],
  propertyOrdering: [
    "summary",
    "salary",
    "location",
    "topRequirements",
    "applicationRequirements",
    "writingRequirements",
    "documentRequirements",
    "responsibilities",
    "matchReason",
    "redFlags",
    "frictionPoints",
    "fitScore",
  ],
} as const;

const applicationDraftSchema = {
  type: Type.OBJECT,
  properties: {
    headline: { type: Type.STRING },
    whyInterested: { type: Type.STRING },
    whyFit: { type: Type.STRING },
    topMatchingSkills: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    resumeHighlights: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    shortAnswers: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          questionType: { type: Type.STRING },
          question: { type: Type.STRING },
          answer: { type: Type.STRING },
        },
        required: ["questionType", "question", "answer"],
        propertyOrdering: ["questionType", "question", "answer"],
      },
    },
    coverLetter: { type: Type.STRING, nullable: true },
  },
  required: [
    "headline",
    "whyInterested",
    "whyFit",
    "topMatchingSkills",
    "resumeHighlights",
    "shortAnswers",
    "coverLetter",
  ],
  propertyOrdering: [
    "headline",
    "whyInterested",
    "whyFit",
    "topMatchingSkills",
    "resumeHighlights",
    "shortAnswers",
    "coverLetter",
  ],
} as const;

const applicationQuestionAnswersSchema = {
  type: Type.OBJECT,
  properties: {
    answers: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          answer: { type: Type.STRING, nullable: true },
        },
        required: ["id", "answer"],
        propertyOrdering: ["id", "answer"],
      },
    },
  },
  required: ["answers"],
  propertyOrdering: ["answers"],
} as const;

const resumeProfileExtractionSchema = {
  type: Type.OBJECT,
  properties: {
    fullName: { type: Type.STRING, nullable: true },
    email: { type: Type.STRING, nullable: true },
    phone: { type: Type.STRING, nullable: true },
    location: { type: Type.STRING, nullable: true },
    linkedinUrl: { type: Type.STRING, nullable: true },
    githubUrl: { type: Type.STRING, nullable: true },
    portfolioUrl: { type: Type.STRING, nullable: true },
    summary: { type: Type.STRING, nullable: true },
    education: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          school: { type: Type.STRING, nullable: true },
          degree: { type: Type.STRING, nullable: true },
          major: { type: Type.STRING, nullable: true },
          minor: { type: Type.STRING, nullable: true },
          gpa: { type: Type.STRING, nullable: true },
          startDate: { type: Type.STRING, nullable: true },
          endDate: { type: Type.STRING, nullable: true },
          current: { type: Type.BOOLEAN, nullable: true },
          transcriptAvailable: { type: Type.STRING, nullable: true },
          relevantCoursework: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          "school",
          "degree",
          "major",
          "minor",
          "gpa",
          "startDate",
          "endDate",
          "current",
          "transcriptAvailable",
          "relevantCoursework",
        ],
      },
    },
    experience: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          company: { type: Type.STRING, nullable: true },
          title: { type: Type.STRING, nullable: true },
          location: { type: Type.STRING, nullable: true },
          startDate: { type: Type.STRING, nullable: true },
          endDate: { type: Type.STRING, nullable: true },
          current: { type: Type.BOOLEAN, nullable: true },
          description: { type: Type.STRING, nullable: true },
        },
        required: ["company", "title", "location", "startDate", "endDate", "current", "description"],
      },
    },
    projects: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, nullable: true },
          role: { type: Type.STRING, nullable: true },
          description: { type: Type.STRING, nullable: true },
          technologies: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          githubUrl: { type: Type.STRING, nullable: true },
          demoUrl: { type: Type.STRING, nullable: true },
          startDate: { type: Type.STRING, nullable: true },
          endDate: { type: Type.STRING, nullable: true },
          current: { type: Type.BOOLEAN, nullable: true },
        },
        required: [
          "name",
          "role",
          "description",
          "technologies",
          "githubUrl",
          "demoUrl",
          "startDate",
          "endDate",
          "current",
        ],
      },
    },
    skills: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    certifications: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, nullable: true },
          certificateNumber: { type: Type.STRING, nullable: true },
          issueDate: { type: Type.STRING, nullable: true },
          expireDate: { type: Type.STRING, nullable: true },
        },
        required: ["name", "certificateNumber", "issueDate", "expireDate"],
      },
    },
    languages: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          language: { type: Type.STRING, nullable: true },
          proficiency: { type: Type.STRING, nullable: true },
        },
        required: ["language", "proficiency"],
      },
    },
  },
  required: [
    "fullName",
    "email",
    "phone",
    "location",
    "linkedinUrl",
    "githubUrl",
    "portfolioUrl",
    "summary",
    "education",
    "experience",
    "projects",
    "skills",
    "certifications",
    "languages",
  ],
} as const;

const resumeContactExtractionSchema = {
  type: Type.OBJECT,
  properties: {
    fullName: { type: Type.STRING, nullable: true },
    email: { type: Type.STRING, nullable: true },
    phone: { type: Type.STRING, nullable: true },
    location: { type: Type.STRING, nullable: true },
    linkedinUrl: { type: Type.STRING, nullable: true },
    githubUrl: { type: Type.STRING, nullable: true },
    portfolioUrl: { type: Type.STRING, nullable: true },
    summary: { type: Type.STRING, nullable: true },
  },
  required: [
    "fullName",
    "email",
    "phone",
    "location",
    "linkedinUrl",
    "githubUrl",
    "portfolioUrl",
    "summary",
  ],
} as const;

const resumeBasicInfoExtractionSchema = {
  type: Type.OBJECT,
  properties: {
    firstName: { type: Type.STRING, nullable: true },
    middleName: { type: Type.STRING, nullable: true },
    lastName: { type: Type.STRING, nullable: true },
    preferredName: { type: Type.STRING, nullable: true },
    email: { type: Type.STRING, nullable: true },
    callingCode: { type: Type.STRING, nullable: true },
    phoneNumber: { type: Type.STRING, nullable: true },
    phoneType: { type: Type.STRING, nullable: true },
    addressLine1: { type: Type.STRING, nullable: true },
    addressLine2: { type: Type.STRING, nullable: true },
    city: { type: Type.STRING, nullable: true },
    state: { type: Type.STRING, nullable: true },
    county: { type: Type.STRING, nullable: true },
    postalCode: { type: Type.STRING, nullable: true },
    countryRegion: { type: Type.STRING, nullable: true },
  },
  required: [
    "firstName",
    "middleName",
    "lastName",
    "preferredName",
    "email",
    "callingCode",
    "phoneNumber",
    "phoneType",
    "addressLine1",
    "addressLine2",
    "city",
    "state",
    "county",
    "postalCode",
    "countryRegion",
  ],
} as const;

const resumeEducationExtractionSchema = {
  type: Type.OBJECT,
  properties: {
    education: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          school: { type: Type.STRING, nullable: true },
          degree: { type: Type.STRING, nullable: true },
          major: { type: Type.STRING, nullable: true },
          minor: { type: Type.STRING, nullable: true },
          gpa: { type: Type.STRING, nullable: true },
          startDate: { type: Type.STRING, nullable: true },
          endDate: { type: Type.STRING, nullable: true },
          current: { type: Type.BOOLEAN, nullable: true },
          relevantCoursework: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          "school",
          "degree",
          "major",
          "minor",
          "gpa",
          "startDate",
          "endDate",
          "current",
          "relevantCoursework",
        ],
      },
    },
  },
  required: ["education"],
} as const;

const resumeExperienceExtractionSchema = {
  type: Type.OBJECT,
  properties: {
    experience: resumeProfileExtractionSchema.properties.experience,
    projects: resumeProfileExtractionSchema.properties.projects,
  },
  required: ["experience", "projects"],
} as const;

const resumeSingleExperienceExtractionSchema = {
  type: Type.OBJECT,
  properties: {
    company: { type: Type.STRING, nullable: true },
    jobTitle: { type: Type.STRING, nullable: true },
    startMonth: { type: Type.STRING, nullable: true },
    startYear: { type: Type.STRING, nullable: true },
    endMonth: { type: Type.STRING, nullable: true },
    endYear: { type: Type.STRING, nullable: true },
    isCurrent: { type: Type.BOOLEAN, nullable: true },
    location: { type: Type.STRING, nullable: true },
    bulletPoints: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    "company",
    "jobTitle",
    "startMonth",
    "startYear",
    "endMonth",
    "endYear",
    "isCurrent",
    "location",
    "bulletPoints",
  ],
} as const;

const resumeSkillsExtractionSchema = {
  type: Type.OBJECT,
  properties: {
    skills: resumeProfileExtractionSchema.properties.skills,
    certifications: resumeProfileExtractionSchema.properties.certifications,
    languages: resumeProfileExtractionSchema.properties.languages,
  },
  required: ["skills", "certifications", "languages"],
} as const;

function getGeminiApiKey() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY on the server.");
  }

  return apiKey;
}

function hasGeminiApiKey() {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

function getGeminiClient() {
  return new GoogleGenAI({
    apiKey: getGeminiApiKey(),
  });
}

function stripHtml(value: string | null | undefined) {
  if (!value) {
    return "";
  }

  return value
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|section|article|li|ul|ol|h1|h2|h3|h4|h5|h6)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function truncate(value: string, length: number) {
  if (value.length <= length) {
    return value;
  }

  return `${value.slice(0, Math.max(0, length - 1)).trimEnd()}...`;
}

function compactList(values: Array<string | null | undefined>, limit = 8) {
  return Array.from(
    new Set(
      values
        .map((value) => value?.trim())
        .filter((value): value is string => Boolean(value)),
    ),
  ).slice(0, limit);
}

function extractResumeSummary(profile: ProfileRow | null) {
  const details = profile?.application_profile ?? {};

  return compactList(
    [
      details.professionalSummary,
      details.experienceEntries?.[0]?.bulletPoints?.split("\n")[0],
      details.projectEntries?.[0]?.bulletPoints?.split("\n")[0],
      details.projectEntries?.[1]?.bulletPoints?.split("\n")[0],
    ],
    3,
  ).join(" ");
}

function buildApplicantName(profile: ProfileRow | null) {
  const details = profile?.application_profile ?? {};
  const legalName = [details.legalFirstName, details.legalLastName].filter(Boolean).join(" ").trim();

  return (
    details.preferredName?.trim() ||
    legalName ||
    profile?.full_name?.trim() ||
    null
  );
}

function buildEducationSummary(profile: ProfileRow | null) {
  const details = profile?.application_profile ?? {};
  const graduation = [details.graduationMonth, details.graduationYear].filter(Boolean).join(" ").trim();
  const schoolLine = [details.school, details.degreeLevel, profile?.major || "", graduation]
    .filter(Boolean)
    .join(", ")
    .trim();

  return schoolLine || null;
}

function buildExperienceHighlights(profile: ProfileRow | null) {
  const details = profile?.application_profile ?? {};

  return compactList(
    (details.experienceEntries ?? []).map((entry) =>
      [entry.jobTitle, entry.company, entry.bulletPoints?.split("\n")[0]?.trim()].filter(Boolean).join(" - "),
    ),
    4,
  );
}

function buildProjectHighlights(profile: ProfileRow | null) {
  const details = profile?.application_profile ?? {};

  return compactList(
    (details.projectEntries ?? []).map((entry) =>
      [
        entry.projectName,
        entry.role,
        entry.techStack,
        entry.bulletPoints?.split("\n")[0]?.trim(),
      ]
        .filter(Boolean)
        .join(" - "),
    ),
    4,
  );
}

function isTechnicalOrProjectRelevant(value: string) {
  return /(software|engineer|developer|frontend|backend|full stack|full-stack|web|platform|data|analytics|machine learning|\bml\b|\bai\b|automation|debug|testing|api|react|typescript|javascript|python|java|sql|fastapi|project|research|algorithm|backtest|trading|dashboard|github|coursework)/i.test(
    value,
  );
}

function formatProjectEvidence(entry: ProjectEntry) {
  return [
    entry.projectName,
    entry.role,
    entry.techStack,
    entry.bulletPoints?.split("\n")[0]?.trim(),
  ]
    .filter(Boolean)
    .join(" - ");
}

function scoreProjectEvidenceForQuestions(entry: ProjectEntry, questionText: string) {
  const projectText = formatProjectEvidence(entry);
  let score = 0;

  if (/(quantitative trading platform|trading platform)/i.test(projectText)) {
    score += 10;
  }

  if (/(platform|infrastructure|backend|system|api|service|distributed|cloud|devops|trading|pipeline|architecture)/i.test(projectText)) {
    score += 8;
  }

  if (/(python|typescript|javascript|react|node|sql|fastapi|docker|kubernetes|aws|gcp|backend|api|database)/i.test(projectText)) {
    score += 4;
  }

  if (/(infrastructure|platform|backend|system)/i.test(questionText) && /(infrastructure|platform|backend|system|api|service|trading)/i.test(projectText)) {
    score += 8;
  }

  if (/(project|worked on|built|recent)/i.test(questionText) && /(project|built|developed|implemented|designed)/i.test(projectText)) {
    score += 4;
  }

  return score;
}

function buildRelevantProjectEvidence(profile: ProfileRow | null, questions: Array<{ label: string }>) {
  const details = profile?.application_profile ?? {};
  const questionText = questions.map((question) => question.label).join(" ");

  return [...(details.projectEntries ?? [])]
    .sort((left, right) => scoreProjectEvidenceForQuestions(right, questionText) - scoreProjectEvidenceForQuestions(left, questionText))
    .map(formatProjectEvidence)
    .filter(Boolean)
    .slice(0, 3);
}

function buildQuestionAnswerApplicantSnapshot(
  context: GeminiContext,
  questions: Array<{ label: string }>,
) {
  const baseSnapshot = buildApplicantSnapshot(context);
  const technicalExperience = buildExperienceHighlights(context.profile).filter(isTechnicalOrProjectRelevant);
  const relevantProjectEvidence = buildRelevantProjectEvidence(context.profile, questions);
  const fallbackProjectHighlights = buildProjectHighlights(context.profile);

  return {
    name: baseSnapshot.name,
    major: baseSnapshot.major,
    education: baseSnapshot.education,
    skills: baseSnapshot.skills,
    preferredRoles: baseSnapshot.preferredRoles,
    relevantSummary: baseSnapshot.resumeSummary,
    strongestProjectEvidence:
      relevantProjectEvidence.length > 0 ? relevantProjectEvidence : fallbackProjectHighlights.slice(0, 3),
    relevantTechnicalExperience: technicalExperience.slice(0, 2),
    aiAndCodingContext: compactList(
      [
        ...relevantProjectEvidence.filter(isTechnicalOrProjectRelevant),
        ...fallbackProjectHighlights.filter(isTechnicalOrProjectRelevant),
        ...baseSnapshot.skills.filter(isTechnicalOrProjectRelevant),
      ],
      6,
    ),
    workEligibility: baseSnapshot.workEligibility,
    sponsorshipNeed: baseSnapshot.sponsorshipNeed,
    locationPreference: baseSnapshot.locationPreference,
    priorApplicationAnswers: baseSnapshot.priorApplicationAnswers,
  };
}

function buildStoredJobRequirements(job: AiStoredJobDraftInput) {
  return compactList([...job.skillKeywords, ...job.majorKeywords], 10);
}

function summarizeApplicationForm(detail: GreenhouseJobDetail | null) {
  const questions = [
    ...(detail?.questions ?? []),
    ...(detail?.demographicQuestions ?? []),
    ...(detail?.complianceQuestions ?? []),
  ];
  const fields = questions.flatMap((question) =>
    question.fields.map((field) => ({
      question: question.label,
      required: question.required,
      kind: question.kind,
      fieldName: field.name,
      fieldType: field.type,
      optionCount: field.values.length,
    })),
  );
  const normalizedText = fields.map((field) => `${field.question} ${field.fieldName} ${field.fieldType}`).join(" ").toLowerCase();

  return {
    totalQuestions: questions.length,
    totalFields: fields.length,
    requiredQuestions: questions.filter((question) => question.required).length,
    optionalQuestions: questions.filter((question) => !question.required).length,
    documentFields: fields.filter((field) => /(file|resume|cover|attachment|upload|document|transcript|portfolio|sample|cv)/i.test(`${field.question} ${field.fieldName} ${field.fieldType}`)),
    writingFields: fields.filter((field) => /(textarea|describe|tell us|why|how|what|project|worked on|essay|short answer|ai experiment)/i.test(`${field.question} ${field.fieldName} ${field.fieldType}`)),
    hasWorkEligibility: /(work authorization|authorized to work|sponsorship|visa)/i.test(normalizedText),
    hasLocationOrRelocation: /(location|relocat|hybrid|remote|office|based in|travel)/i.test(normalizedText),
    hasSelfIdentification: /(gender|race|ethnicity|veteran|disability|self identify|demographic)/i.test(normalizedText),
    hasExperienceQuestion: /(years of experience|experience with|worked on|team preference|ai experience|ai experiment|using ai)/i.test(normalizedText),
    questionSamples: fields.slice(0, 12),
  };
}

function buildApplicantSnapshot(context: GeminiContext) {
  const details = context.profile?.application_profile ?? {};
  const preferredLocation =
    [details.preferredCity, details.preferredState].filter(Boolean).join(", ") ||
    details.currentLocation?.trim() ||
    context.preferences?.preferred_locations[0]?.trim() ||
    null;

  return {
    name: buildApplicantName(context.profile),
    email: context.email?.trim() || context.profile?.email || null,
    major: context.profile?.major?.trim() || null,
    education: buildEducationSummary(context.profile),
    skills: compactList(
      [
        ...(context.preferences?.skills ?? []),
        ...(details.roleAreas ?? []),
        ...(details.languages ?? []),
        ...((details.projectEntries ?? []).flatMap((entry) => entry.techStack.split(",")).map((item) => item.trim())),
      ],
      14,
    ),
    preferredRoles: compactList(context.preferences?.preferred_roles ?? [], 6),
    resumeSummary: details.professionalSummary?.trim() || extractResumeSummary(context.profile) || null,
    experience: buildExperienceHighlights(context.profile),
    projects: buildProjectHighlights(context.profile),
    workEligibility: details.authorizedToWorkInUs?.trim() || null,
    sponsorshipNeed: details.requiresSponsorship?.trim() || null,
    preferredJobType: details.opportunityType?.trim() || details.applicationGoal?.trim() || null,
    workStyle: details.workStyle?.trim() || null,
    locationPreference: preferredLocation,
    resumeReference: context.resume
      ? `${context.resume.file_name} (${context.resume.storage_path})`
      : null,
    priorApplicationAnswers: (context.learnedAnswers ?? []).slice(0, 6).map((answer) => ({
      question: truncate(answer.question_text, 180),
      answer: truncate(answer.answer_value, 500),
    })),
  };
}

function buildJobSnapshot(job: GreenhouseJobSummary | AiStoredJobDraftInput, detail: GreenhouseJobDetail | null) {
  const applicationForm = summarizeApplicationForm(detail);

  if ("companyName" in job) {
    return {
      id: job.id,
      title: job.title,
      company: job.companyName,
      location: job.location,
      departments: [],
      offices: [],
      employmentType: job.employmentType,
      structuredRequirements: buildStoredJobRequirements(job),
      structuredResponsibilities: [],
      metadata: [],
      description: truncate(stripHtml(job.description), 6000),
      applicationQuestions: [],
      applicationForm,
    };
  }

  return {
    id: job.id,
    title: job.title,
    company: null,
    location: job.location || detail?.location || job.officeNames[0] || null,
    departments: compactList(job.departmentNames, 4),
    offices: compactList(job.officeNames, 4),
    employmentType: null,
    structuredRequirements: [],
    structuredResponsibilities: [],
    metadata: (detail?.metadata ?? []).slice(0, 12).map((item) => ({
      name: item.name,
      value: item.value,
    })),
    description: truncate(stripHtml(detail?.content ?? job.content), 6000),
    applicationQuestions: [
      ...(detail?.questions ?? []),
      ...(detail?.demographicQuestions ?? []),
      ...(detail?.complianceQuestions ?? []),
    ]
      .slice(0, 8)
      .map((question) => ({
        label: question.label,
        required: question.required,
        fieldNames: question.fields.map((field) => field.name).filter(Boolean),
      })),
    applicationForm,
  };
}

function extractJsonText(value: string) {
  const trimmed = value.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = fencedMatch?.[1]?.trim() || trimmed;
  const firstBrace = raw.indexOf("{");
  const lastBrace = raw.lastIndexOf("}");

  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return raw.slice(firstBrace, lastBrace + 1);
  }

  return raw;
}

function sanitizeJsonText(value: string) {
  let result = "";
  let inString = false;
  let isEscaped = false;

  for (const character of value) {
    if (character === '"' && !isEscaped) {
      inString = !inString;
      result += character;
      isEscaped = false;
      continue;
    }

    if (inString && (character === "\n" || character === "\r")) {
      result += "\\n";
      isEscaped = false;
      continue;
    }

    if (inString && character === "\t") {
      result += "\\t";
      isEscaped = false;
      continue;
    }

    result += character;
    isEscaped = character === "\\" && !isEscaped;
    if (character !== "\\") {
      isEscaped = false;
    }
  }

  return result;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(value: unknown, fallback = "") {
  return typeof value === "string" ? value.trim() : fallback;
}

function readNullableString(value: unknown) {
  const normalized = readString(value);
  return normalized || null;
}

function readStringArray(value: unknown, limit = 5) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => readString(item))
    .filter(Boolean)
    .slice(0, limit);
}

function normalizeFitScore(value: unknown) {
  const parsed = typeof value === "number" ? value : Number(value);

  if (!Number.isFinite(parsed)) {
    return 0;
  }

  return Math.max(0, Math.min(100, Math.round(parsed)));
}

function normalizeShortAnswers(value: unknown): AiApplicationDraftAnswer[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => {
      if (!isRecord(item)) {
        return null;
      }

      const answer = readString(item.answer);
      if (!answer) {
        return null;
      }

      return {
        questionType: readString(item.questionType, "general"),
        question: readString(item.question, "Short answer"),
        answer,
      };
    })
    .filter((item): item is AiApplicationDraftAnswer => Boolean(item))
    .slice(0, 5);
}

function normalizeJobSummaryPayload(value: unknown): AiJobSummary {
  if (!isRecord(value)) {
    throw new Error("Invalid job summary payload.");
  }

  return {
    summary: readString(value.summary),
    salary: readNullableString(value.salary),
    location: readNullableString(value.location),
    topRequirements: readStringArray(value.topRequirements, 5),
    applicationRequirements: readStringArray(value.applicationRequirements, 6),
    writingRequirements: readStringArray(value.writingRequirements, 4),
    documentRequirements: readStringArray(value.documentRequirements, 4),
    responsibilities: readStringArray(value.responsibilities, 5),
    matchReason: readString(value.matchReason),
    redFlags: readStringArray(value.redFlags, 4),
    frictionPoints: readStringArray(value.frictionPoints, 4),
    fitScore: normalizeFitScore(value.fitScore),
  };
}

function normalizeApplicationDraftPayload(value: unknown): AiApplicationDraft {
  if (!isRecord(value)) {
    throw new Error("Invalid application draft payload.");
  }

  return {
    headline: readString(value.headline),
    whyInterested: readString(value.whyInterested),
    whyFit: readString(value.whyFit),
    topMatchingSkills: readStringArray(value.topMatchingSkills, 6),
    resumeHighlights: readStringArray(value.resumeHighlights, 6),
    shortAnswers: normalizeShortAnswers(value.shortAnswers),
    coverLetter: readNullableString(value.coverLetter),
  };
}

function normalizeApplicationQuestionAnswersPayload(value: unknown) {
  if (!isRecord(value) || !Array.isArray(value.answers)) {
    throw new Error("Invalid application question answers payload.");
  }

  return value.answers
    .map((item) => {
      if (!isRecord(item)) {
        return null;
      }

      const id = readString(item.id);
      if (!id) {
        return null;
      }

      return {
        id,
        answer: readNullableString(item.answer),
      };
    })
    .filter((item): item is { id: string; answer: string | null } => Boolean(item));
}

function normalizeMonthValue(label: string) {
  const trimmed = label.trim();

  if (!trimmed) {
    return "";
  }

  return (
    monthOptions.find((month) =>
      month.label.toLowerCase().startsWith(trimmed.slice(0, 3).toLowerCase()),
    )?.value ?? ""
  );
}

function findMatchingOption(text: string, options: string[]) {
  const normalized = text.toLowerCase();
  return options.find((option) => normalized.includes(option.toLowerCase())) ?? "";
}

function normalizeDegree(text: string) {
  if (/mba|master of business/i.test(text)) {
    return "MBA";
  }
  if (/ph\.?d|doctor/i.test(text)) {
    return "PhD / Doctorate";
  }
  if (/master|m\.?s\.?|m\.?a\./i.test(text)) {
    return "Master's";
  }
  if (/bachelor|b\.?s\.?|b\.?a\./i.test(text)) {
    return "Bachelor's";
  }
  if (/associate/i.test(text)) {
    return "Associate";
  }
  if (/high school/i.test(text)) {
    return "High school";
  }

  return findMatchingOption(text, degreeLevelOptions);
}

function normalizeEmail(value: string) {
  const trimmed = value.trim();
  return /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(trimmed) ? trimmed : "";
}

function normalizePhone(value: string) {
  const trimmed = value.trim();
  const digits = trimmed.replace(/[^\d+]/g, "");

  if (digits.replace(/\D/g, "").length < 7 || digits.replace(/\D/g, "").length > 15) {
    return {
      phoneNumber: "",
      phoneCountryCode: "",
    };
  }

  const countryCode = digits.match(/^\+\d{1,3}/)?.[0] ?? "";
  const localValue = countryCode ? trimmed.replace(countryCode, "").trim() : trimmed;

  return {
    phoneNumber: localValue || trimmed,
    phoneCountryCode: countryCode,
  };
}

function normalizeUrl(value: string, hostPattern?: RegExp) {
  const trimmed = value.trim();

  if (!trimmed) {
    return "";
  }

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed.replace(/^\/+/, "")}`;

  try {
    const parsed = new URL(withProtocol);
    const normalized = parsed.toString();

    if (hostPattern && !hostPattern.test(parsed.hostname)) {
      return "";
    }

    return normalized;
  } catch {
    return "";
  }
}

function normalizeSchoolName(value: string) {
  const trimmed = value
    .trim()
    .replace(/\s+[—-]\s+.+$/u, "")
    .replace(/,\s*The State University of New York.*$/i, "");

  if (!trimmed || trimmed.length > 90) {
    return "";
  }

  if (
    /\b(student|full[- ]time|experience|seeking|internship|skills|projects|developer|engineer)\b/i.test(
      trimmed,
    ) ||
    /[.!?]/.test(trimmed)
  ) {
    return "";
  }

  const primarySegment = trimmed.split(",")[0]?.trim() ?? "";
  const normalized = /university|college|institute|school/i.test(primarySegment)
    ? primarySegment
    : trimmed;

  return /university|college|institute|school/i.test(normalized) ? normalized : "";
}

function normalizeGpa(value: string) {
  const trimmed = value.trim();

  if (!trimmed) {
    return "";
  }

  const match = trimmed.match(/[0-4](?:\.\d{1,2})?/);

  if (!match) {
    return "";
  }

  const parsed = Number(match[0]);
  return parsed >= 0 && parsed <= 4.33 ? match[0] : "";
}

function normalizeSummary(value: string) {
  const trimmed = value.trim();

  if (!trimmed || trimmed.length < 40 || trimmed.length > 500) {
    return "";
  }

  return trimmed;
}

function sanitizeNamePart(value: string) {
  const trimmed = value.trim();
  return /^[A-Za-z'.-]+(?:\s+[A-Za-z'.-]+)*$/.test(trimmed) ? trimmed : "";
}

function sanitizeAddressLine(value: string) {
  const trimmed = value.trim();

  if (!trimmed || trimmed.length > 120) {
    return "";
  }

  if (/https?:\/\//i.test(trimmed) || /@/.test(trimmed)) {
    return "";
  }

  return /^[A-Za-z0-9#.,'/-]+(?:\s+[A-Za-z0-9#.,'/-]+)*$/.test(trimmed) ? trimmed : "";
}

function sanitizeBasicLocationName(value: string) {
  const trimmed = value.trim();
  return /^[A-Za-z'. -]+$/.test(trimmed) ? trimmed : "";
}

function sanitizeBasicPostalCode(value: string) {
  const trimmed = value.trim();
  return /^[A-Za-z0-9][A-Za-z0-9 -]{2,11}$/.test(trimmed) ? trimmed : "";
}

function normalizePhoneType(value: string) {
  return ["Mobile", "Home", "Work", "Other"].includes(value.trim()) ? value.trim() : "";
}

function composeFullNameFromParts(firstName: string, middleName: string, lastName: string) {
  return [firstName, middleName, lastName].filter(Boolean).join(" ").trim();
}

function normalizeResumeTextList(value: unknown, limit = 20) {
  return normalizeResumeStringArray(value, limit).filter((item) => item.length <= 80);
}

function normalizeLanguageProficiency(value: string) {
  if (/native|bilingual/i.test(value)) {
    return "Native / Bilingual";
  }
  if (/professional|fluent/i.test(value)) {
    return "Professional";
  }
  if (/conversational|intermediate/i.test(value)) {
    return "Conversational";
  }
  if (/basic|elementary/i.test(value)) {
    return "Basic";
  }

  return "";
}

function sanitizeExperienceText(value: string) {
  const trimmed = value.trim();

  if (!trimmed || trimmed.length > 160) {
    return "";
  }

  if (/[.!?]/.test(trimmed) || /\b(?:responsible for|developed|built|managed|led)\b/i.test(trimmed)) {
    return "";
  }

  return trimmed;
}

function sanitizeLocation(value: string) {
  const trimmed = value.trim();

  if (!trimmed || trimmed.length > 80) {
    return "";
  }

  if (/https?:\/\//i.test(trimmed) || /@/.test(trimmed)) {
    return "";
  }

  return trimmed;
}

function sanitizeCompanyName(value: string) {
  const trimmed = value.trim();

  if (!trimmed || trimmed.length > 100) {
    return "";
  }

  if (/\b(?:responsible for|developed|built|managed|led)\b/i.test(trimmed)) {
    return "";
  }

  return trimmed;
}

function sanitizeJobTitle(value: string) {
  const trimmed = value.trim();

  if (!trimmed || trimmed.length > 100) {
    return "";
  }

  if (/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/i.test(trimmed) || /\b20\d{2}|19\d{2}\b/.test(trimmed)) {
    return "";
  }

  return trimmed;
}

function looksLikeStructuredLocation(value: string) {
  const trimmed = value.trim();

  if (!trimmed) {
    return false;
  }

  return /remote|hybrid|on-site|[A-Za-z .'-]+,\s*[A-Z]{2}|[A-Za-z .'-]+,\s*[A-Za-z .'-]+$/i.test(
    trimmed,
  );
}

function containsLikelyRoleWords(value: string) {
  return /\b(engineer|developer|analyst|scientist|intern|manager|research|assistant|consultant|designer|specialist)\b/i.test(
    value,
  );
}

function containsLikelyEmployerWords(value: string) {
  return /\b(inc|llc|corp|corporation|company|university|college|institute|laboratory|labs)\b/i.test(
    value,
  );
}

function compareMonthYear(
  left: { year: string; month: string },
  right: { year: string; month: string },
) {
  const leftValue = Number(left.year || "0") * 100 + Number(left.month || "0");
  const rightValue = Number(right.year || "0") * 100 + Number(right.month || "0");
  return leftValue - rightValue;
}

function normalizeExperienceDescription(value: string) {
  const trimmed = value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 5)
    .join("\n")
    .trim();

  if (!trimmed || trimmed.length > 900) {
    return "";
  }

  return trimmed;
}

function normalizeExperienceBulletPoints(value: unknown) {
  if (!Array.isArray(value)) {
    return "";
  }

  const lines = value
    .map((item) => readString(item))
    .map((line) => line.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean)
    .slice(0, 5);

  return normalizeExperienceDescription(lines.join("\n"));
}

function looksLikeBulletLine(value: string) {
  return /^[•*-]/.test(value.trim()) || /^\s*[A-Z][a-z]+:/.test(value.trim());
}

function formatExperienceBlockForPrompt(block: { blockId: string; lines: string[]; text: string }) {
  const headerLines = block.lines.filter((line) => !looksLikeBulletLine(line)).slice(0, 3);
  const bulletLines = block.lines.filter((line) => looksLikeBulletLine(line)).slice(0, 5);

  return [
    `Block ID: ${block.blockId}`,
    "Raw block lines:",
    ...block.lines.map((line, index) => `${index + 1}. ${line}`),
    headerLines.length > 0 ? "" : null,
    headerLines.length > 0 ? "Likely header lines:" : null,
    ...headerLines.map((line, index) => `H${index + 1}. ${line}`),
    bulletLines.length > 0 ? "" : null,
    bulletLines.length > 0 ? "Likely bullet lines:" : null,
    ...bulletLines.map((line, index) => `B${index + 1}. ${line}`),
    "",
    "Original block text:",
    truncate(block.text, 2500),
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}

function parseMonthYear(value: string | null) {
  if (!value) {
    return { month: "", year: "" };
  }

  const normalized = value.trim();
  const isoMatch = normalized.match(/^(20\d{2}|19\d{2})-(\d{2})/);

  if (isoMatch) {
    return {
      year: isoMatch[1] ?? "",
      month: isoMatch[2] ?? "",
    };
  }

  const monthYearMatch = normalized.match(
    /(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)?\s*(20\d{2}|19\d{2})/i,
  );

  if (!monthYearMatch) {
    return { month: "", year: "" };
  }

  return {
    month: normalizeMonthValue(monthYearMatch[1] ?? ""),
    year: monthYearMatch[2] ?? "",
  };
}

function normalizeResumeStringArray(value: unknown, limit = 20) {
  return Array.from(new Set(readStringArray(value, limit))).slice(0, limit);
}

function normalizeContactExtractionPayload(
  value: unknown,
): { extracted: ExtractedResumeInfo; rejectedFields: string[] } {
  if (!isRecord(value)) {
    throw new Error("Invalid resume contact extraction payload.");
  }

  const phone = normalizePhone(readString(value.phone));
  const email = normalizeEmail(readString(value.email));
  const linkedinUrl = normalizeUrl(readString(value.linkedinUrl), /linkedin\.com/i);
  const githubUrl = normalizeUrl(readString(value.githubUrl), /github\.com/i);
  const portfolioUrl = normalizeUrl(readString(value.portfolioUrl));
  const rejectedFields: string[] = [];

  if (readString(value.email) && !email) {
    rejectedFields.push("email");
  }
  if (readString(value.linkedinUrl) && !linkedinUrl) {
    rejectedFields.push("linkedinUrl");
  }
  if (readString(value.githubUrl) && !githubUrl) {
    rejectedFields.push("githubUrl");
  }
  if (readString(value.portfolioUrl) && !portfolioUrl) {
    rejectedFields.push("portfolioUrl");
  }

  return {
    extracted: {
      fullName: readString(value.fullName),
      preferredName: "",
      email,
      phoneNumber: phone.phoneNumber,
      phoneCountryCode: phone.phoneCountryCode,
      location: sanitizeLocation(readString(value.location)),
      linkedinUrl,
      githubUrl,
      portfolioUrl,
      professionalSummary: normalizeSummary(readString(value.summary)),
    } satisfies ExtractedResumeInfo,
    rejectedFields,
  };
}

function normalizeBasicInfoExtractionPayload(
  value: unknown,
): { extracted: ExtractedResumeInfo; rejectedFields: string[] } {
  if (!isRecord(value)) {
    throw new Error("Invalid resume basic info extraction payload.");
  }

  const rejectedFields: string[] = [];
  const firstName = sanitizeNamePart(readString(value.firstName));
  const middleName = sanitizeNamePart(readString(value.middleName));
  const lastName = sanitizeNamePart(readString(value.lastName));
  const preferredName = sanitizeNamePart(readString(value.preferredName));
  const fullName = composeFullNameFromParts(firstName, middleName, lastName);
  const email = normalizeEmail(readString(value.email));
  const normalizedPhone = normalizePhone(
    [readString(value.callingCode), readString(value.phoneNumber)].filter(Boolean).join(" "),
  );
  const callingCode = normalizedPhone.phoneCountryCode;
  const phoneNumber = normalizedPhone.phoneNumber;
  const phoneType = normalizePhoneType(readString(value.phoneType));
  const addressLine1 = sanitizeAddressLine(readString(value.addressLine1));
  const addressLine2 = sanitizeAddressLine(readString(value.addressLine2));
  const city = sanitizeBasicLocationName(readString(value.city));
  const state = sanitizeBasicLocationName(readString(value.state));
  const county = sanitizeBasicLocationName(readString(value.county));
  const postalCode = sanitizeBasicPostalCode(readString(value.postalCode));
  const countryRegion = sanitizeBasicLocationName(readString(value.countryRegion));

  if (readString(value.firstName) && !firstName) {
    rejectedFields.push("legalFirstName");
  }
  if (readString(value.lastName) && !lastName) {
    rejectedFields.push("legalLastName");
  }
  if (readString(value.preferredName) && !preferredName) {
    rejectedFields.push("preferredName");
  }
  if (readString(value.email) && !email) {
    rejectedFields.push("email");
  }
  if ((readString(value.callingCode) || readString(value.phoneNumber)) && !phoneNumber) {
    rejectedFields.push("phoneNumber");
  }
  if (readString(value.addressLine1) && !addressLine1) {
    rejectedFields.push("addressLine1");
  }
  if (readString(value.city) && !city) {
    rejectedFields.push("city");
  }
  if (readString(value.state) && !state) {
    rejectedFields.push("state");
  }
  if (readString(value.postalCode) && !postalCode) {
    rejectedFields.push("postalCode");
  }

  return {
    extracted: {
      fullName,
      preferredName,
      email,
      phoneCountryCode: callingCode,
      phoneType,
      phoneNumber,
      addressLine1,
      addressLine2,
      city,
      state,
      county,
      postalCode,
      countryRegion,
      location: [city, state].filter(Boolean).join(", "),
    } satisfies ExtractedResumeInfo,
    rejectedFields,
  };
}

function normalizeEducationExtractionPayload(
  value: unknown,
): { extracted: ExtractedResumeInfo; rejectedFields: string[] } {
  if (!isRecord(value)) {
    throw new Error("Invalid resume education extraction payload.");
  }

  const education = Array.isArray(value.education) ? value.education.find((item) => isRecord(item)) ?? null : null;

  if (!education) {
    return {
      extracted: {} satisfies ExtractedResumeInfo,
      rejectedFields: [] as string[],
    };
  }

  const educationStart = parseMonthYear(readNullableString(education.startDate));
  const educationEnd = parseMonthYear(readNullableString(education.endDate));
  const school = normalizeSchoolName(readString(education.school));
  const degreeLevel = normalizeDegree(readString(education.degree));
  const major = findMatchingOption(readString(education.major), majorOptions);
  const minor = findMatchingOption(readString(education.minor), majorOptions);
  const gpa = normalizeGpa(readString(education.gpa));
  const rejectedFields: string[] = [];

  if (readString(education.school) && !school) {
    rejectedFields.push("school");
  }
  if (readString(education.degree) && !degreeLevel) {
    rejectedFields.push("degreeLevel");
  }
  if (readString(education.major) && !major) {
    rejectedFields.push("major");
  }
  if (readString(education.gpa) && !gpa) {
    rejectedFields.push("gpa");
  }

  return {
    extracted: {
      school,
      degreeLevel,
      major,
      minor,
      gpa,
      educationStartMonth: educationStart.month,
      educationStartYear: educationStart.year,
      graduationMonth: educationEnd.month,
      graduationYear: educationEnd.year,
      transcriptAvailable: "",
      relevantCoursework: normalizeResumeTextList(education.relevantCoursework, 8).join(", "),
    } satisfies ExtractedResumeInfo,
    rejectedFields,
  };
}

function normalizeExperienceExtractionPayload(
  value: unknown,
): { extracted: ExtractedResumeInfo; rejectedFields: string[] } {
  if (!isRecord(value)) {
    throw new Error("Invalid resume experience extraction payload.");
  }

  const experience = Array.isArray(value.experience) ? value.experience : [];
  const projects = Array.isArray(value.projects) ? value.projects : [];

  return {
    extracted: {
      projectEntries: projects
        .map((item, index) => {
          if (!isRecord(item)) {
            return null;
          }

          const projectName = sanitizeExperienceText(readString(item.name));

          if (!projectName) {
            return null;
          }

          const startDate = parseMonthYear(readNullableString(item.startDate));
          const endDate = parseMonthYear(readNullableString(item.endDate));

          return {
            id: `ai-project-${index}`,
            projectName,
            role: sanitizeJobTitle(readString(item.role)),
            techStack: normalizeResumeTextList(item.technologies, 10).join(", "),
            startMonth: startDate.month,
            startYear: startDate.year,
            endMonth: endDate.month,
            endYear: endDate.year,
            isCurrent: Boolean(item.current),
            githubUrl: normalizeUrl(readString(item.githubUrl), /github\.com/i),
            demoUrl: normalizeUrl(readString(item.demoUrl)),
            bulletPoints: readString(item.description).trim(),
          };
        })
        .filter((item): item is NonNullable<ExtractedResumeInfo["projectEntries"]>[number] => Boolean(item)),
      experienceEntries: experience
        .map((item, index) => {
          if (!isRecord(item)) {
            return null;
          }

          const company = sanitizeCompanyName(readString(item.company));
          const jobTitle = sanitizeJobTitle(readString(item.title));

          if (!company || !jobTitle || company.toLowerCase() === jobTitle.toLowerCase()) {
            return null;
          }

          const startDate = parseMonthYear(readNullableString(item.startDate));
          const endDate = parseMonthYear(readNullableString(item.endDate));

          return {
            id: `ai-experience-${index}`,
            company,
            jobTitle,
            location: sanitizeLocation(readString(item.location)),
            employmentType: "",
            startMonth: startDate.month,
            startYear: startDate.year,
            endMonth: endDate.month,
            endYear: endDate.year,
            isCurrent: Boolean(item.current),
            bulletPoints: readString(item.description).trim(),
          };
        })
        .filter((item): item is NonNullable<ExtractedResumeInfo["experienceEntries"]>[number] => Boolean(item)),
    } satisfies ExtractedResumeInfo,
    rejectedFields: [] as string[],
  };
}

function normalizeSingleExperienceExtractionPayload(
  value: unknown,
): { experience: NonNullable<ExtractedResumeInfo["experienceEntries"]>[number] | null; rejectedFields: string[] } {
  if (!isRecord(value)) {
    throw new Error("Invalid single resume experience extraction payload.");
  }

  const rejectedFields: string[] = [];
  const company = sanitizeCompanyName(readString(value.company));
  const jobTitle = sanitizeJobTitle(readString(value.jobTitle));
  const location = sanitizeLocation(readString(value.location));
  const startMonth = normalizeMonthValue(readString(value.startMonth));
  const startYear = readString(value.startYear).match(/^(20\d{2}|19\d{2})$/)?.[0] ?? "";
  const endMonth = normalizeMonthValue(readString(value.endMonth));
  const endYear = readString(value.endYear).match(/^(20\d{2}|19\d{2})$/)?.[0] ?? "";
  const isCurrent = Boolean(value.isCurrent);
  const description = normalizeExperienceBulletPoints(value.bulletPoints);

  if (readString(value.company) && !company) {
    rejectedFields.push("company");
  }
  if (readString(value.jobTitle) && !jobTitle) {
    rejectedFields.push("jobTitle");
  }
  if (readString(value.location) && !location) {
    rejectedFields.push("location");
  }

  if (jobTitle && company && jobTitle.toLowerCase().startsWith(company.toLowerCase())) {
    rejectedFields.push("title");
  }

  if (
    location &&
    (!looksLikeStructuredLocation(location) ||
      containsLikelyRoleWords(location) ||
      containsLikelyEmployerWords(location))
  ) {
    rejectedFields.push("location");
  }

  if (!company || !jobTitle || company.toLowerCase() === jobTitle.toLowerCase()) {
    return {
      experience: null,
      rejectedFields: rejectedFields.length > 0 ? rejectedFields : ["experience"],
    };
  }

  if (
    rejectedFields.includes("jobTitle") ||
    rejectedFields.includes("location")
  ) {
    return {
      experience: null,
      rejectedFields,
    };
  }

  if (
    startYear &&
    !isCurrent &&
    endYear &&
    compareMonthYear({ year: startYear, month: startMonth }, { year: endYear, month: endMonth }) > 0
  ) {
    return {
      experience: null,
      rejectedFields: [...rejectedFields, "dates"],
    };
  }

  return {
    experience: {
      id: `ai-experience-${crypto.randomUUID()}`,
      company,
      jobTitle,
      location,
      employmentType: "",
      startMonth,
      startYear,
      endMonth: isCurrent ? "" : endMonth,
      endYear: isCurrent ? "" : endYear,
      isCurrent,
      bulletPoints: description,
    },
    rejectedFields,
  };
}

function normalizeSkillsExtractionPayload(
  value: unknown,
): { extracted: ExtractedResumeInfo; rejectedFields: string[] } {
  if (!isRecord(value)) {
    throw new Error("Invalid resume skills extraction payload.");
  }

  const certifications = Array.isArray(value.certifications) ? value.certifications : [];
  const languages = Array.isArray(value.languages) ? value.languages : [];
  const certificationEntries = certifications
    .map((item, index) => {
      if (!isRecord(item)) {
        return null;
      }

      const issueDate = parseMonthYear(readNullableString(item.issueDate));
      const expireDate = parseMonthYear(readNullableString(item.expireDate));
      const certificationName = readString(item.name).trim();

      if (!certificationName || certificationName.length > 120 || /[.!?]/.test(certificationName)) {
        return null;
      }

      return {
        id: `ai-certification-${index}`,
        certificationName,
        certificateNumber: readString(item.certificateNumber),
        issueDate: issueDate.year && issueDate.month ? `${issueDate.year}-${issueDate.month}` : "",
        expireDate: expireDate.year && expireDate.month ? `${expireDate.year}-${expireDate.month}` : "",
      };
    })
    .filter((item): item is NonNullable<ExtractedResumeInfo["certificationEntries"]>[number] => Boolean(item));
  const languageEntries = languages
    .map((item) => {
      if (!isRecord(item)) {
        return null;
      }

      const language = readString(item.language).trim();

      if (!language || language.length > 40) {
        return null;
      }

      return {
        language,
        proficiency: normalizeLanguageProficiency(readString(item.proficiency)),
      };
    })
    .filter((item): item is NonNullable<ExtractedResumeInfo["languageEntries"]>[number] => Boolean(item));

  return {
    extracted: {
      skills: normalizeResumeTextList(value.skills, 24),
      certifications: certificationEntries.map((entry) => entry.certificationName).join(", "),
      certificationEntries,
      languages: languageEntries.map((entry) => entry.language),
      languageEntries,
    } satisfies ExtractedResumeInfo,
    rejectedFields: [] as string[],
  };
}

async function generateStructuredJson<T>({
  prompt,
  schema,
  normalize,
  maxOutputTokens = 1200,
}: {
  prompt: string;
  schema:
    | typeof jobSummarySchema
    | typeof applicationDraftSchema
    | typeof applicationQuestionAnswersSchema
    | typeof resumeProfileExtractionSchema
    | typeof resumeContactExtractionSchema
    | typeof resumeBasicInfoExtractionSchema
    | typeof resumeEducationExtractionSchema
    | typeof resumeExperienceExtractionSchema
    | typeof resumeSingleExperienceExtractionSchema
    | typeof resumeSkillsExtractionSchema;
  normalize: (value: unknown) => T;
  maxOutputTokens?: number;
}) {
  const generateResponse = (contents: string) =>
    getGeminiClient().models.generateContent({
      model: GEMINI_MODEL,
      contents,
      config: {
        temperature: 0.2,
        maxOutputTokens,
        responseMimeType: "application/json",
        responseSchema: schema,
        systemInstruction: [
          "You are helping an entry-level or internship job applicant.",
          "Return valid JSON only.",
          "Keep answers concise, plain, professional, and specific to the provided data.",
          "Do not invent salary, sponsorship, or missing qualifications.",
          "Prefer evidence from the job description and user profile over generic filler.",
        ].join(" "),
      },
    });

  const parseResponse = (text: string) => {
    let parsed: unknown;
    const extractedText = extractJsonText(text);

    try {
      parsed = JSON.parse(extractedText) as unknown;
    } catch {
      try {
        parsed = JSON.parse(sanitizeJsonText(extractedText)) as unknown;
      } catch {
        throw new Error("Gemini returned malformed JSON.");
      }
    }

    try {
      return normalize(parsed);
    } catch {
      throw new Error("Gemini returned an invalid JSON shape.");
    }
  };

  const response = await generateResponse(prompt);
  const text = response.text?.trim();

  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  try {
    return parseResponse(text);
  } catch (error) {
    if (!(error instanceof Error) || !/invalid json|invalid json shape|malformed json/i.test(error.message)) {
      throw error;
    }

    const repairResponse = await generateResponse(
      [
        prompt,
        "",
        "The previous attempt did not produce valid JSON. Repair it and return valid JSON only.",
        "Previous output:",
        text,
      ].join("\n"),
    );
    const repairedText = repairResponse.text?.trim();

    if (!repairedText) {
      throw error;
    }

    return parseResponse(repairedText);
  }
}

function buildJobSummaryFallback(input: GenerateJobSummaryInput): AiJobSummary {
  const snapshot = buildJobSnapshot(input.job, input.detail);

  return {
    summary: `AI job summary is unavailable right now. Review the role details for ${input.job.title} directly.`,
    salary: null,
    location: snapshot.location || null,
    topRequirements: snapshot.structuredRequirements.slice(0, 5),
    applicationRequirements: [
      `${snapshot.applicationForm.requiredQuestions} required application question${snapshot.applicationForm.requiredQuestions === 1 ? "" : "s"} detected.`,
      snapshot.applicationForm.hasWorkEligibility ? "Includes work authorization or sponsorship screening." : null,
      snapshot.applicationForm.hasLocationOrRelocation ? "Includes location, relocation, travel, or work-mode screening." : null,
      snapshot.applicationForm.hasSelfIdentification ? "Includes demographic or self-identification questions." : null,
    ].filter((item): item is string => Boolean(item)),
    writingRequirements: snapshot.applicationForm.writingFields.length > 0
      ? [`${snapshot.applicationForm.writingFields.length} open-ended writing field${snapshot.applicationForm.writingFields.length === 1 ? "" : "s"} detected.`]
      : [],
    documentRequirements: snapshot.applicationForm.documentFields.length > 0
      ? [`${snapshot.applicationForm.documentFields.length} document upload field${snapshot.applicationForm.documentFields.length === 1 ? "" : "s"} detected.`]
      : [],
    responsibilities: snapshot.structuredResponsibilities.slice(0, 5),
    matchReason: "Profile-backed job details are still available even while AI summarization is unavailable.",
    redFlags: [],
    frictionPoints: snapshot.applicationForm.requiredQuestions > 0
      ? ["Review required application fields before submitting."]
      : [],
    fitScore: 0,
  };
}

function buildApplicationDraftFallback(input: GenerateApplicationDraftInput): AiApplicationDraft {
  const applicant = buildApplicantSnapshot(input);

  return {
    headline: `Draft apply for ${input.job.title}`,
    whyInterested:
      "AI drafting is unavailable right now. Review your profile-backed draft answers and fill any missing fields before submitting.",
    whyFit:
      "Saved profile, resume, and document data are still loaded where exact matches exist. Unanswered or uncertain fields remain editable for review.",
    topMatchingSkills: compactList([...applicant.skills, ...applicant.preferredRoles], 6),
    resumeHighlights: compactList(
      [
        applicant.resumeSummary,
        ...applicant.experience,
        ...applicant.projects,
        applicant.education,
      ],
      4,
    ),
    shortAnswers: [],
    coverLetter: null,
  };
}

export async function generateJobSummary(input: GenerateJobSummaryInput): Promise<AiJobSummary> {
  if (!hasGeminiApiKey()) {
    return buildJobSummaryFallback(input);
  }

  const prompt = [
    "Summarize this job and its full application process for a quick details panel.",
    "Scan the job description, metadata, application questions, required vs optional fields, document upload requirements, and custom screening questions.",
    "Do not copy the full application questions verbatim. Summarize what the application asks for and what the user should expect.",
    "Cover role summary, top role requirements, application requirements, writing requirements, document requirements, responsibilities, match reason, friction points, red flags, and a fit score from 0 to 100.",
    "Call out work eligibility, sponsorship, location, relocation, self-identification, disability, years of experience, team preference, AI experience, or custom questions when present.",
    "Optimize for an entry-level or internship applicant.",
    "If salary is missing, return null.",
    "If location is unclear, use the best normalized location from the provided job data or null.",
    "",
    "Applicant context:",
    JSON.stringify(buildApplicantSnapshot(input), null, 2),
    "",
    "Job context:",
    JSON.stringify(buildJobSnapshot(input.job, input.detail), null, 2),
  ].join("\n");

  return generateStructuredJson({
    prompt,
    schema: jobSummarySchema,
    normalize: normalizeJobSummaryPayload,
    maxOutputTokens: 1200,
  });
}

export async function generateApplicationDraft(
  input: GenerateApplicationDraftInput,
): Promise<AiApplicationDraft> {
  if (!hasGeminiApiKey()) {
    return buildApplicationDraftFallback(input);
  }

  const prompt = [
    "Draft concise job application copy for this role.",
    "Write for an entry-level or internship applicant using plain professional language.",
    "Return JSON only.",
    "Include a short headline, one short paragraph for why interested, one short paragraph for why fit, top matching skills, resume highlights, short answers for likely screening questions, and an optional cover letter.",
    "Each topMatchingSkills item should be a short supported skill phrase.",
    "Each resumeHighlights item should be a short supported highlight from the saved profile or resume-derived profile data.",
    "Do not mention sponsorship support unless it is explicitly present in the applicant context or job context.",
    "Use only information supported by the applicant context. Do not invent certifications, degrees, employers, projects, or years of experience.",
    "Do not include raw job description text or markdown formatting.",
    "Keep the tone concise, tailored, and application-ready.",
    "If a short answer is included, provide questionType, a short question label, and the answer.",
    "",
    "Applicant context:",
    JSON.stringify(
      {
        ...buildApplicantSnapshot(input),
        currentDraft: input.existingDraft
          ? {
              hasCoverLetterDraft: Boolean(input.existingDraft.coverLetterDraft.trim()),
              answerQuestions: input.existingDraft.answersDraft.map((answer) => answer.question).slice(0, 6),
            }
          : null,
      },
      null,
      2,
    ),
    "",
    "Job context:",
    JSON.stringify(buildJobSnapshot(input.job, input.detail), null, 2),
  ].join("\n");

  return generateStructuredJson({
    prompt,
    schema: applicationDraftSchema,
    normalize: normalizeApplicationDraftPayload,
    maxOutputTokens: 4000,
  });
}

export async function generateApplicationQuestionAnswers(
  input: GenerateApplicationQuestionAnswersInput,
): Promise<Record<string, string>> {
  if (input.questions.length === 0) {
    return {};
  }

  if (!hasGeminiApiKey()) {
    return {};
  }

  const questionText = input.questions.map((question) => question.label).join(" ");
  const isProjectAnswerQuestion = /(project|worked on|built|example|infrastructure|platform|backend|system)/i.test(
    questionText,
  );

  const prompt = [
    "Draft concise application answers for specific employer questions.",
    "Use only the saved applicant context and the job context.",
    "If direct matching experience is limited, write an honest answer that connects adjacent saved education, projects, work history, skills, or prior answers to the question.",
    "Do not invent years of experience, certifications, sponsorship, work authorization, relocation, salary expectations, or unavailable facts.",
    "Use prior submitted answers as tone/style guidance when available, but do not copy facts unless they are supported by the applicant context.",
    "Keep each answer concise, natural, professional, specific, tailored, and ready to submit after light review. Avoid robotic templates.",
    "Answer the question directly in the applicant's voice. Never use meta phrasing like \"Based on my saved background\", \"The most relevant context is\", \"I would frame it\", \"I would use that example\", \"I would describe it as\", or \"If I were describing\".",
    "Prefer relevance over coverage. Do not dump the whole profile. Choose only one or two strongest pieces of evidence that directly answer the question and ignore weakly related items.",
    "For AI, coding, experiment, or technical workflow questions, prefer technical projects, coding/debugging workflows, AI-assisted research/planning, coursework, and project experiments. Do not foreground unrelated service, cafeteria, front-desk, or fitness-desk work unless the question clearly asks for it.",
    "For all open-ended answers, use this shape by default: first sentence directly answers the question; next one or two sentences give one concrete relevant example; final sentence explains what the applicant did, learned, checked, or why it mattered.",
    "Apply this same quality bar across project questions, experience questions, tell-us-about-yourself prompts, why-this-role or why-this-team questions, workflow or problem-solving questions, AI-usage questions, and other open-ended application answers.",
    isProjectAnswerQuestion
      ? "For project, platform, infrastructure, backend, or system questions, choose exactly one strongest relevant technical project from strongestProjectEvidence. Do not combine multiple jobs or projects in one answer."
      : null,
    isProjectAnswerQuestion
      ? "For those project-style questions, write 3 to 5 sentences: sentence 1 names the project and what it was, sentence 2 explains the problem it solved, sentence 3 explains what the applicant built or owned, sentence 4 mentions the stack or technical challenge, and sentence 5 gives the result or what the applicant learned."
      : null,
    isProjectAnswerQuestion
      ? "Never mention unrelated service, kitchen, room-monitor, or front-desk work in a technical project answer unless the employer explicitly asks for it."
      : null,
    "Write the final answer only. Do not explain how you selected context.",
    "Return JSON only.",
    "",
    "Applicant context:",
    JSON.stringify(buildQuestionAnswerApplicantSnapshot(input, input.questions), null, 2),
    "",
    "Job context:",
    JSON.stringify(buildJobSnapshot(input.job, input.detail), null, 2),
    "",
    "Questions to answer:",
    JSON.stringify(input.questions, null, 2),
  ].join("\n");

  const normalized = await generateStructuredJson({
    prompt,
    schema: applicationQuestionAnswersSchema,
    normalize: normalizeApplicationQuestionAnswersPayload,
    maxOutputTokens: 2000,
  });

  return Object.fromEntries(
    normalized
      .filter((item) => item.answer?.trim())
      .map((item) => [item.id, item.answer!.trim()]),
  );
}

export async function generateResumeProfileExtraction(
  resumeText: string,
): Promise<ResumeExtractionResult> {
  const prepared = prepareResumeTextForExtraction(resumeText);
  const rejectedFields: string[] = [];
  const fieldSources: Partial<Record<keyof ExtractedResumeInfo, string>> = {};

  const baseInstructions = [
    "Return JSON only.",
    "Extract only information directly supported by the resume text.",
    "Do not hallucinate missing facts.",
    "Do not guess salary expectations.",
    "Do not infer protected or sensitive demographic information.",
    "Do not infer voluntary self-identification answers.",
    "Do not infer work authorization or sponsorship unless explicitly stated in the resume.",
  ].join(" ");

  const runSectionExtraction = async <T,>(
    sectionText: string,
    config: {
      prompt: string;
      schema:
        | typeof resumeContactExtractionSchema
        | typeof resumeEducationExtractionSchema
        | typeof resumeExperienceExtractionSchema
        | typeof resumeSingleExperienceExtractionSchema
        | typeof resumeSkillsExtractionSchema;
      normalize: (value: unknown) => T;
      maxOutputTokens: number;
    },
    fallback: T,
  ) => {
    if (!sectionText.trim()) {
      return fallback;
    }

    return generateStructuredJson(config);
  };

  const contactText = [prepared.sections.contact, prepared.sections.summary].filter(Boolean).join("\n\n");
  const contactResult = await runSectionExtraction(
    contactText,
    {
      prompt: [
        "Extract contact and profile-header details from this resume section.",
        baseInstructions,
        "Only return fields that are clearly supported by the contact/header or summary text.",
        "",
        "Header and summary text:",
        truncate(contactText, 4000),
      ].join("\n"),
      schema: resumeContactExtractionSchema,
      normalize: normalizeContactExtractionPayload,
      maxOutputTokens: 1000,
    },
    { extracted: {} as ExtractedResumeInfo, rejectedFields: [] as string[] },
  );
  rejectedFields.push(...contactResult.rejectedFields);
  Object.keys(contactResult.extracted).forEach((field) => {
    if (contactResult.extracted[field as keyof ExtractedResumeInfo]) {
      fieldSources[field as keyof ExtractedResumeInfo] = "ai-contact";
    }
  });

  const educationResult = await runSectionExtraction(
    prepared.sections.education,
    {
      prompt: [
        "Extract education details from this resume section.",
        baseInstructions,
        "Focus on school, degree, major, minor, GPA, start date, graduation date, and clearly labeled coursework only.",
        "",
        "Education text:",
        truncate(prepared.sections.education, 4500),
      ].join("\n"),
      schema: resumeEducationExtractionSchema,
      normalize: normalizeEducationExtractionPayload,
      maxOutputTokens: 1200,
    },
    { extracted: {} as ExtractedResumeInfo, rejectedFields: [] as string[] },
  );
  rejectedFields.push(...educationResult.rejectedFields);
  Object.keys(educationResult.extracted).forEach((field) => {
    if (educationResult.extracted[field as keyof ExtractedResumeInfo]) {
      fieldSources[field as keyof ExtractedResumeInfo] = "ai-education";
    }
  });

  const experienceBlocks = extractExperienceBlocksFromResumeText(prepared.cleanedText).slice(0, 12);
  const experienceBlockResults = await Promise.all(
    experienceBlocks.map((block) =>
      runSectionExtraction(
        formatExperienceBlockForPrompt(block),
        {
          prompt: [
            "Extract one structured work experience entry from this resume block.",
            baseInstructions,
            "This block should represent exactly one experience entry.",
            "Extract only facts explicitly present in this block.",
            "Do not merge adjacent jobs or infer missing fields.",
            "If company or job title is unclear, leave it empty.",
            "Return JSON only using these fields: company, jobTitle, startMonth, startYear, endMonth, endYear, isCurrent, location, bulletPoints.",
            "Use month names like Jan, Feb, Mar, Apr, May, Jun, Jul, Aug, Sep, Oct, Nov, Dec when a month is explicit; otherwise leave month empty.",
            "Use startYear/endYear as four-digit years only.",
            "Use bulletPoints only for bullet/responsibility lines from this block, as an array of short strings.",
            "Do not output prose outside JSON.",
            "Do not combine multiple experiences.",
            "",
            "Experience block:",
            formatExperienceBlockForPrompt(block),
          ].join("\n"),
          schema: resumeSingleExperienceExtractionSchema,
          normalize: normalizeSingleExperienceExtractionPayload,
          maxOutputTokens: 700,
        },
        {
          experience: null,
          rejectedFields: [] as string[],
        },
      ),
    ),
  );
  const extractedExperienceEntries = experienceBlockResults
    .map((result) => result.experience)
    .filter(
      (
        entry,
      ): entry is NonNullable<ExtractedResumeInfo["experienceEntries"]>[number] => Boolean(entry),
    );
  rejectedFields.push(...experienceBlockResults.flatMap((result) => result.rejectedFields));
  console.info("Resume AI experience block extraction", {
    rawBlockCount: experienceBlocks.length,
    acceptedBlockCount: extractedExperienceEntries.length,
    rejectedBlockCount: experienceBlocks.length - extractedExperienceEntries.length,
    acceptedFields: extractedExperienceEntries.map((entry) => ({
      company: entry.company,
      jobTitle: entry.jobTitle,
      startMonth: entry.startMonth,
      startYear: entry.startYear,
      endMonth: entry.endMonth,
      endYear: entry.endYear,
      isCurrent: entry.isCurrent,
      location: entry.location,
      bulletPointCount: entry.bulletPoints ? entry.bulletPoints.split("\n").filter(Boolean).length : 0,
    })),
    rejectedFields: experienceBlockResults.flatMap((result) => result.rejectedFields),
  });
  if (extractedExperienceEntries.length > 0) {
    fieldSources.experienceEntries = "ai-experience-blocks";
  }

  const projectResult = await runSectionExtraction(
    prepared.sections.projects,
    {
      prompt: [
        "Extract project entries from this resume projects section.",
        baseInstructions,
        "Return project entries only. If this section is empty or unclear, return empty arrays.",
        "",
        "Projects text:",
        truncate(prepared.sections.projects, 5000),
      ].join("\n"),
      schema: resumeExperienceExtractionSchema,
      normalize: normalizeExperienceExtractionPayload,
      maxOutputTokens: 1400,
    },
    { extracted: {} as ExtractedResumeInfo, rejectedFields: [] as string[] },
  );
  rejectedFields.push(...projectResult.rejectedFields);
  if (projectResult.extracted.projectEntries?.length) {
    fieldSources.projectEntries = "ai-projects";
  }

  const skillsSectionText = [
    prepared.sections.skills,
    prepared.sections.certifications,
    prepared.sections.languages,
  ]
    .filter(Boolean)
    .join("\n\n");
  const skillsResult = await runSectionExtraction(
    skillsSectionText,
    {
      prompt: [
        "Extract skills, certifications, and languages from this resume section.",
        baseInstructions,
        "Prefer explicit skills lists over narrative summary text.",
        "Return language proficiency only when it is directly stated.",
        "",
        "Skills text:",
        truncate(prepared.sections.skills, 3500),
        "",
        "Certifications text:",
        truncate(prepared.sections.certifications, 2500),
        "",
        "Languages text:",
        truncate(prepared.sections.languages, 2500),
      ].join("\n"),
      schema: resumeSkillsExtractionSchema,
      normalize: normalizeSkillsExtractionPayload,
      maxOutputTokens: 1400,
    },
    { extracted: {} as ExtractedResumeInfo, rejectedFields: [] as string[] },
  );
  rejectedFields.push(...skillsResult.rejectedFields);
  Object.keys(skillsResult.extracted).forEach((field) => {
    if (
      Array.isArray(skillsResult.extracted[field as keyof ExtractedResumeInfo])
        ? (skillsResult.extracted[field as keyof ExtractedResumeInfo] as unknown[]).length > 0
        : skillsResult.extracted[field as keyof ExtractedResumeInfo]
    ) {
      fieldSources[field as keyof ExtractedResumeInfo] = "ai-skills";
    }
  });

  const extracted = [
    contactResult.extracted,
    educationResult.extracted,
    {
      experienceEntries: extractedExperienceEntries,
      projectEntries: projectResult.extracted.projectEntries,
    } satisfies ExtractedResumeInfo,
    skillsResult.extracted,
  ].reduce<ExtractedResumeInfo>((current, next) => mergeExtractedResumeInfo(current, next), {});

  return {
    extracted,
    fieldSources,
    rejectedFields: Array.from(new Set(rejectedFields)),
  };
}

export async function generateResumeBasicInfoExtraction(
  resumeText: string,
): Promise<ResumeExtractionResult> {
  const prepared = prepareResumeTextForExtraction(resumeText);
  const rejectedFields: string[] = [];
  const fieldSources: Partial<Record<keyof ExtractedResumeInfo, string>> = {};
  const contactText = [prepared.sections.contact, prepared.sections.summary].filter(Boolean).join("\n\n");

  if (!contactText.trim()) {
    return {
      extracted: {},
      fieldSources,
      rejectedFields,
    };
  }

  const result = await generateStructuredJson({
    prompt: [
      "Extract only basic profile information from this resume header/contact text.",
      "Return JSON only.",
      "Extract only facts explicitly written in this text.",
      "Do not infer or guess preferred name, phone type, full address, county, or postal code.",
      "If a field is unclear, return an empty string for that field.",
      "Do not output education, experience, projects, skills, or any other section.",
      "",
      "Header/contact text:",
      truncate(contactText, 3500),
    ].join("\n"),
    schema: resumeBasicInfoExtractionSchema,
    normalize: normalizeBasicInfoExtractionPayload,
    maxOutputTokens: 900,
  });

  rejectedFields.push(...result.rejectedFields);
  Object.keys(result.extracted).forEach((field) => {
    if (result.extracted[field as keyof ExtractedResumeInfo]) {
      fieldSources[field as keyof ExtractedResumeInfo] = "ai-basic-info";
    }
  });

  return {
    extracted: result.extracted,
    fieldSources,
    rejectedFields: Array.from(new Set(rejectedFields)),
  };
}

export async function generateResumeEducationExtraction(
  resumeText: string,
): Promise<ResumeExtractionResult> {
  const prepared = prepareResumeTextForExtraction(resumeText);
  const fieldSources: Partial<Record<keyof ExtractedResumeInfo, string>> = {};

  if (!prepared.sections.education.trim()) {
    return {
      extracted: {},
      fieldSources,
      rejectedFields: [],
    };
  }

  const result = await generateStructuredJson({
    prompt: [
      "Extract only education information from this resume education section.",
      "Return JSON only.",
      "Use only facts explicitly present in this education text.",
      "If multiple schools appear, return only the current or most recent primary education entry.",
      "Do not infer transcript availability.",
      "Do not guess GPA, minor, degree level, or dates when they are not clearly written.",
      "Do not use information from experience, projects, or research.",
      "",
      "Education text:",
      truncate(prepared.sections.education, 3500),
    ].join("\n"),
    schema: resumeEducationExtractionSchema,
    normalize: normalizeEducationExtractionPayload,
    maxOutputTokens: 1000,
  });

  Object.keys(result.extracted).forEach((field) => {
    if (result.extracted[field as keyof ExtractedResumeInfo]) {
      fieldSources[field as keyof ExtractedResumeInfo] = "ai-education";
    }
  });

  return {
    extracted: result.extracted,
    fieldSources,
    rejectedFields: Array.from(new Set(result.rejectedFields)),
  };
}

export async function generateResumeWorkHistoryExtraction(
  resumeText: string,
): Promise<ResumeExtractionResult> {
  const prepared = prepareResumeTextForExtraction(resumeText);
  const fieldSources: Partial<Record<keyof ExtractedResumeInfo, string>> = {};
  const experienceBlocks = extractExperienceBlocksFromResumeText(prepared.cleanedText).slice(0, 12);

  if (experienceBlocks.length === 0) {
    return {
      extracted: {},
      fieldSources,
      rejectedFields: [],
    };
  }

  const experienceBlockResults = await Promise.all(
    experienceBlocks.map((block) =>
      generateStructuredJson({
        prompt: [
          "Extract one structured work-history entry from this resume block.",
          "Return JSON only.",
          "Extract only facts explicitly present in this block.",
          "Do not infer or guess company, title, location, or dates.",
          "Do not merge adjacent jobs.",
          "Do not treat projects, coursework, leadership, or research from other sections as work experience.",
          "Support common one-line resume headers such as 'Company — Title | Location Mon YYYY–Present' and 'Company — Title | Location Mon YYYY–Mon YYYY'.",
          "When the company and title appear on the same line, keep company in company and role title in jobTitle.",
          "When location and dates appear on the same line, keep only the location text in location and map the date range into month/year fields.",
          "If company or job title is unclear, leave it empty.",
          "Use month names like Jan, Feb, Mar, Apr, May, Jun, Jul, Aug, Sep, Oct, Nov, Dec when a month is explicit; otherwise leave month empty.",
          "Use startYear and endYear as four-digit years only.",
          "Use bulletPoints only for bullet/responsibility lines from this block.",
          "",
          "Work-history block:",
          formatExperienceBlockForPrompt(block),
        ].join("\n"),
        schema: resumeSingleExperienceExtractionSchema,
        normalize: normalizeSingleExperienceExtractionPayload,
        maxOutputTokens: 700,
      }).catch(() => ({
        experience: null,
        rejectedFields: ["experience"],
      })),
    ),
  );

  const extractedExperienceEntries = experienceBlockResults
    .map((result) => result.experience)
    .filter(
      (
        entry,
      ): entry is NonNullable<ExtractedResumeInfo["experienceEntries"]>[number] => Boolean(entry),
    );

  console.info("Resume AI work-history extraction", {
    rawBlockCount: experienceBlocks.length,
    acceptedBlockCount: extractedExperienceEntries.length,
    rejectedBlockCount: experienceBlocks.length - extractedExperienceEntries.length,
    acceptedEntries: extractedExperienceEntries.map((entry) => ({
      company: entry.company,
      jobTitle: entry.jobTitle,
      startMonth: entry.startMonth,
      startYear: entry.startYear,
      endMonth: entry.endMonth,
      endYear: entry.endYear,
      isCurrent: entry.isCurrent,
      location: entry.location,
      bulletPointCount: entry.bulletPoints ? entry.bulletPoints.split("\n").filter(Boolean).length : 0,
    })),
    rejectedFields: experienceBlockResults.flatMap((result) => result.rejectedFields),
  });

  if (extractedExperienceEntries.length > 0) {
    fieldSources.experienceEntries = "ai-experience-blocks";
  }

  return {
    extracted: {
      experienceEntries: extractedExperienceEntries,
    },
    fieldSources,
    rejectedFields: Array.from(
      new Set(experienceBlockResults.flatMap((result) => result.rejectedFields)),
    ),
  };
}

export async function generateResumeSkillsTargetingExtraction(
  resumeText: string,
): Promise<ResumeExtractionResult> {
  const prepared = prepareResumeTextForExtraction(resumeText);
  const fieldSources: Partial<Record<keyof ExtractedResumeInfo, string>> = {};
  const rejectedFields: string[] = [];

  const runSectionExtraction = async <T,>(
    sectionText: string,
    config: {
      prompt: string;
      schema: typeof resumeExperienceExtractionSchema | typeof resumeSkillsExtractionSchema;
      normalize: (value: unknown) => T;
      maxOutputTokens: number;
    },
    fallback: T,
  ) => {
    if (!sectionText.trim()) {
      return fallback;
    }

    return generateStructuredJson(config);
  };

  const projectResult = await runSectionExtraction(
    prepared.sections.projects,
    {
      prompt: [
        "Extract only project entries from this resume projects section.",
        "Return JSON only.",
        "Use only facts explicitly present in this projects text.",
        "Do not treat work experience, coursework, or research from other sections as projects.",
        "Keep technologies only when they are clearly stated.",
        "If a project field is unclear, leave it empty.",
        "",
        "Projects text:",
        truncate(prepared.sections.projects, 4000),
      ].join("\n"),
      schema: resumeExperienceExtractionSchema,
      normalize: normalizeExperienceExtractionPayload,
      maxOutputTokens: 1400,
    },
    { extracted: {} as ExtractedResumeInfo, rejectedFields: [] as string[] },
  );
  rejectedFields.push(...projectResult.rejectedFields);

  if (projectResult.extracted.projectEntries?.length) {
    fieldSources.projectEntries = "ai-projects";
  }

  const skillsSectionText = [
    prepared.sections.skills,
    prepared.sections.certifications,
    prepared.sections.languages,
  ]
    .filter(Boolean)
    .join("\n\n");
  const skillsResult = await runSectionExtraction(
    skillsSectionText,
    {
      prompt: [
        "Extract only skills, certifications, and spoken languages from these resume sections.",
        "Return JSON only.",
        "Use only facts explicitly present in the provided text.",
        "Do not invent certifications or licenses.",
        "Do not put programming languages such as Python, Java, C++, SQL, or JavaScript into spoken languages.",
        "Do not treat coursework, projects, or experience bullets as a generic skills dump unless they are clearly listed as skills.",
        "Leave any unclear field empty.",
        "",
        "Skills text:",
        truncate(prepared.sections.skills, 3000),
        "",
        "Certifications text:",
        truncate(prepared.sections.certifications, 2000),
        "",
        "Languages text:",
        truncate(prepared.sections.languages, 2000),
      ].join("\n"),
      schema: resumeSkillsExtractionSchema,
      normalize: normalizeSkillsExtractionPayload,
      maxOutputTokens: 1400,
    },
    { extracted: {} as ExtractedResumeInfo, rejectedFields: [] as string[] },
  );
  rejectedFields.push(...skillsResult.rejectedFields);

  Object.keys(skillsResult.extracted).forEach((field) => {
    const value = skillsResult.extracted[field as keyof ExtractedResumeInfo];
    if (Array.isArray(value) ? value.length > 0 : value) {
      fieldSources[field as keyof ExtractedResumeInfo] = "ai-skills";
    }
  });

  return {
    extracted: mergeExtractedResumeInfo(projectResult.extracted, skillsResult.extracted),
    fieldSources,
    rejectedFields: Array.from(new Set(rejectedFields)),
  };
}
