"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  allRoleAreaOptions,
  contactEmployerOptions,
  degreeLevelOptions,
  employmentTypeOptions,
  getRoleAreaOptionsForMajor,
  jobMarketOptions,
  languageOptions,
  languageProficiencyOptions,
  majorOptions,
  monthOptions,
  noticePeriodOptions,
  opportunityTypeOptions,
  seasonOptions,
  workStyleOptions,
} from "@/lib/profile-options";
import type { ExtractedResumeInfo } from "@/lib/resume-extraction";
import { getResumeUploadErrorMessage, resumeBucketName } from "@/lib/resume-storage";
import { createClient } from "@/lib/supabase/client";
import type {
  ApplicationProfileDetails,
  CertificationEntry,
  ExperienceEntry,
  LanguageEntry,
  ProjectEntry,
  ProfileRow,
  ResumeRow,
  SavedProfileVersion,
  SupportingDocumentEntry,
  UserPreferencesRow,
} from "@/lib/types";

type ProfileFormProps = {
  userId: string;
  email: string;
  profile: ProfileRow | null;
  preferences: UserPreferencesRow | null;
  resumes: ResumeRow[];
};

type ProfileFormData = {
  legalFirstName: string;
  middleName: string;
  legalLastName: string;
  preferredName: string;
  phoneCountryCode: string;
  phoneType: string;
  phoneNumber: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  county: string;
  postalCode: string;
  countryRegion: string;
  linkedinUrl: string;
  portfolioUrl: string;
  githubUrl: string;
  school: string;
  degreeLevel: string;
  major: string;
  minor: string;
  gpa: string;
  educationStartMonth: string;
  educationStartYear: string;
  graduationMonth: string;
  graduationYear: string;
  relevantCoursework: string;
  transcriptAvailable: string;
  authorizedToWorkInUs: string;
  requiresSponsorship: string;
  opportunityType: string;
  workStyle: string;
  earliestStartDate: string;
  targetCompensationStart: string;
  targetCompensationUnit: string;
  targetCompensationTop: string;
  availabilityType: string;
  availableSeasons: string[];
  availableHoursPerWeek: string;
  willingToRelocate: string;
  willingToTravel: string;
  noticePeriod: string;
  noticePeriodCustom: string;
  preferredJobMarkets: string[];
  preferredState: string;
  preferredCity: string;
  gender: string;
  ethnicityRace: string;
  veteranStatus: string;
  disabilityStatus: string;
  automaticallyGenerateAnswers: string;
  automaticallyGenerateCoverLetter: string;
  languages: string[];
  languageEntries: LanguageEntry[];
  roleAreas: string[];
  skills: string;
  projectEntries: ProjectEntry[];
  certificationEntries: CertificationEntry[];
  documentEntries: SupportingDocumentEntry[];
  experienceEntries: ExperienceEntry[];
  certifications: string;
  referencesNote: string;
  professionalSummary: string;
};

type ParseResumeResponse = {
  extracted?: ExtractedResumeInfo;
  error?: string;
  textLength?: number;
  warning?: string;
  savedToBackend?: boolean;
  usedAi?: boolean;
};

type ClearProfileResponse = {
  success?: boolean;
  error?: string;
};

type ProfileVersionSnapshot = ProfileFormData;

type RequiredFieldName =
  | "legalFirstName"
  | "legalLastName"
  | "email"
  | "phoneCountryCode"
  | "phoneType"
  | "phoneNumber"
  | "addressLine1"
  | "city"
  | "state"
  | "postalCode"
  | "school"
  | "degreeLevel"
  | "major"
  | "authorizedToWorkInUs"
  | "requiresSponsorship"
  | "earliestStartDate"
  | "opportunityType"
  | "workStyle"
  | "targetCompensationStart"
  | "targetCompensationUnit"
  | "preferredState"
  | "preferredCity";

type ValidatedFieldName = RequiredFieldName | "gpa" | "preferredName" | "noticePeriodCustom";

const bucket = resumeBucketName;
const inputClass =
  "w-full rounded-2xl border border-line bg-white px-4 py-3 text-sm text-ink outline-none transition placeholder:text-slate-400 focus:border-accent focus:ring-2 focus:ring-accent/15 disabled:bg-slate-50 disabled:text-slate-500";
const sectionClass =
  "rounded-[2rem] border border-line/80 bg-white/95 p-5 shadow-[0_12px_36px_rgba(15,23,42,0.06)] sm:p-6";
const entryCardClass = "rounded-3xl border border-line bg-slate-50/70 p-5";
const emptyStateClass = "rounded-3xl border border-dashed border-line bg-slate-50/80 p-5 text-sm leading-6 text-slate-600";
const secondaryButtonClass =
  "rounded-2xl border border-line bg-white px-4 py-2.5 text-sm font-semibold text-ink transition hover:border-accent/40 hover:bg-slate-50";
const dangerGhostButtonClass =
  "rounded-2xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50";
const subtleTagClass = "rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-600";
const currentYear = new Date().getFullYear();
const yearOptions = Array.from({ length: 65 }, (_, index) => String(currentYear + 6 - index));
const dayOptions = Array.from({ length: 31 }, (_, index) => String(index + 1).padStart(2, "0"));
const phoneCallingCodeOptions = ["+1", "+44", "+61", "+81", "+91", "+86", "+49", "+33"];
const phoneTypeOptions = ["Mobile", "Home", "Work", "Other"];
const yesNoOptions = ["Yes", "No"];
const documentTypeOptions = ["Resume", "Cover letter", "Transcript", "Other"] as const;
const maxDocumentCount = 20;
const genderOptions = [
  "Woman",
  "Man",
  "Non-binary",
  "Another gender identity",
  "Prefer not to say",
];
const ethnicityRaceOptions = [
  "American Indian or Alaska Native",
  "Asian",
  "Black or African American",
  "Hispanic or Latino",
  "Middle Eastern or North African",
  "Native Hawaiian or Other Pacific Islander",
  "White",
  "Two or more races",
  "Prefer not to say",
];
const veteranStatusOptions = [
  "I am a veteran",
  "I am not a veteran",
  "Prefer not to say",
];
const disabilityStatusOptions = ["Yes", "No", "Prefer not to say"];
const compensationUnitOptions = ["Per hour", "Per week", "Per month", "Per year"];
const requiredFieldLabels: Record<RequiredFieldName, string> = {
  legalFirstName: "Legal first name",
  legalLastName: "Legal last name",
  email: "Email",
  phoneCountryCode: "Calling code",
  phoneType: "Phone type",
  phoneNumber: "Phone number",
  addressLine1: "Address line 1",
  city: "City",
  state: "State",
  postalCode: "Postal code",
  school: "School / university",
  degreeLevel: "Degree level",
  major: "Major / field of study",
  authorizedToWorkInUs: "US work authorization",
  requiresSponsorship: "Visa sponsorship question",
  earliestStartDate: "Earliest start date",
  opportunityType: "Opportunity type",
  workStyle: "Work style",
  targetCompensationStart: "Minimum pay expected",
  targetCompensationUnit: "Minimum pay unit",
  preferredState: "Preferred state",
  preferredCity: "Preferred city",
};
const requiredFieldSections: Record<RequiredFieldName, string> = {
  legalFirstName: "Basic information",
  legalLastName: "Basic information",
  email: "Basic information",
  phoneCountryCode: "Basic information",
  phoneType: "Basic information",
  phoneNumber: "Basic information",
  addressLine1: "Basic information",
  city: "Basic information",
  state: "Basic information",
  postalCode: "Basic information",
  school: "Education",
  degreeLevel: "Education",
  major: "Education",
  authorizedToWorkInUs: "Work eligibility and preferences",
  requiresSponsorship: "Work eligibility and preferences",
  earliestStartDate: "Work eligibility and preferences",
  opportunityType: "Work eligibility and preferences",
  workStyle: "Work eligibility and preferences",
  targetCompensationStart: "Work eligibility and preferences",
  targetCompensationUnit: "Work eligibility and preferences",
  preferredState: "Work eligibility and preferences",
  preferredCity: "Work eligibility and preferences",
};
const sectionIdByName: Record<string, string> = {
  "Basic information": "profile-basic-information",
  Education: "profile-education",
  "Work history": "profile-work-history",
  "Skills and job targeting": "profile-skills-targeting",
  "Work eligibility and preferences": "profile-work-eligibility",
  "Voluntary Self-Identification": "profile-self-identification",
  "Voluntary Self-Identification of Disability": "profile-disability-self-identification",
  "Application automation": "profile-application-automation",
  Documents: "profile-documents",
};

function parseList(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function createEmptyProfileFormData(): ProfileFormData {
  return {
    legalFirstName: "",
    middleName: "",
    legalLastName: "",
    preferredName: "",
    phoneCountryCode: "+1",
    phoneType: "Mobile",
    phoneNumber: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "",
    county: "",
    postalCode: "",
    countryRegion: "United States",
    linkedinUrl: "",
    portfolioUrl: "",
    githubUrl: "",
    school: "",
    degreeLevel: "",
    major: "",
    minor: "None",
    gpa: "",
    educationStartMonth: "",
    educationStartYear: "",
    graduationMonth: "",
    graduationYear: "",
    relevantCoursework: "",
    transcriptAvailable: "",
    authorizedToWorkInUs: "",
    requiresSponsorship: "",
    opportunityType: "",
    workStyle: "",
    earliestStartDate: "",
    targetCompensationStart: "",
    targetCompensationUnit: "",
    targetCompensationTop: "",
    availabilityType: "",
    availableSeasons: [],
    availableHoursPerWeek: "",
    willingToRelocate: "",
    willingToTravel: "",
    noticePeriod: "",
    noticePeriodCustom: "",
    preferredJobMarkets: [],
    preferredState: "",
    preferredCity: "",
    gender: "",
    ethnicityRace: "",
    veteranStatus: "",
    disabilityStatus: "",
    automaticallyGenerateAnswers: "",
    automaticallyGenerateCoverLetter: "",
    languages: [],
    languageEntries: [],
    roleAreas: [],
    skills: "",
    projectEntries: [],
    certificationEntries: [],
    documentEntries: [],
    experienceEntries: [],
    certifications: "",
    referencesNote: "",
    professionalSummary: "",
  };
}

function formatFileSize(size: number | null) {
  if (!size) {
    return "Unknown size";
  }

  if (size < 1024 * 1024) {
    return `${Math.round(size / 1024)} KB`;
  }

  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

function getFileExtension(fileName: string) {
  const trimmed = fileName.trim();
  const lastDotIndex = trimmed.lastIndexOf(".");

  if (lastDotIndex <= 0 || lastDotIndex === trimmed.length - 1) {
    return "";
  }

  return trimmed.slice(lastDotIndex);
}

function getFileNameWithoutExtension(fileName: string) {
  const extension = getFileExtension(fileName);
  return extension ? fileName.slice(0, -extension.length) : fileName;
}

function buildRenamedFileName(originalFileName: string, nextBaseName: string) {
  const trimmedBaseName = nextBaseName.trim().replace(/\s+/g, " ");

  if (!trimmedBaseName) {
    return "";
  }

  const extension = getFileExtension(originalFileName);
  const sanitizedBaseName = trimmedBaseName.replace(/[\\/:*?"<>|]+/g, "").trim();

  if (!sanitizedBaseName || sanitizedBaseName.length > 120) {
    return "";
  }

  if (!extension) {
    return sanitizedBaseName;
  }

  if (sanitizedBaseName.toLowerCase().endsWith(extension.toLowerCase())) {
    return sanitizedBaseName;
  }

  return `${sanitizedBaseName}${extension}`;
}

function getDocumentPreviewKind(document: SupportingDocumentEntry) {
  const mimeType = document.mimeType.toLowerCase();
  const fileName = document.fileName.toLowerCase();

  if (mimeType.includes("pdf") || fileName.endsWith(".pdf")) {
    return "pdf";
  }

  if (mimeType.startsWith("image/")) {
    return "image";
  }

  return "other";
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function splitGraduationDate(value: string | null | undefined) {
  const match = value?.match(/^(\d{4})-(\d{2})/);
  return {
    graduationYear: match?.[1] ?? "",
    graduationMonth: match?.[2] ?? "",
  };
}

function toGraduationDate(data: ProfileFormData) {
  if (!data.graduationYear) {
    return null;
  }

  return `${data.graduationYear}-${data.graduationMonth || "05"}-01`;
}

function normalizeApplicationProfile(value: ProfileRow | null): ApplicationProfileDetails {
  return value?.application_profile ?? {};
}

function normalizeSavedProfileVersions(value: ApplicationProfileDetails["savedVersions"]): SavedProfileVersion[] {
  return (value ?? []).filter(
    (version): version is SavedProfileVersion =>
      Boolean(
        version &&
          typeof version.id === "string" &&
          typeof version.name === "string" &&
          typeof version.savedAt === "string" &&
          (version.kind === "progress" || version.kind === "complete") &&
          version.snapshot &&
          typeof version.snapshot === "object",
      ),
  );
}

function createProfileVersionSnapshot(data: ProfileFormData): ProfileVersionSnapshot {
  return {
    ...data,
    availableSeasons: [...data.availableSeasons],
    preferredJobMarkets: [...data.preferredJobMarkets],
    languages: [...data.languages],
    languageEntries: data.languageEntries.map((entry) => ({ ...entry })),
    roleAreas: [...data.roleAreas],
    projectEntries: data.projectEntries.map((entry) => ({ ...entry })),
    certificationEntries: data.certificationEntries.map((entry) => ({ ...entry })),
    documentEntries: data.documentEntries.map((entry) => ({ ...entry })),
    experienceEntries: data.experienceEntries.map((entry) => ({ ...entry })),
  };
}

function restoreProfileVersionSnapshot(
  snapshot: Record<string, unknown>,
  current: ProfileFormData,
): ProfileFormData {
  return {
    ...createEmptyProfileFormData(),
    ...(snapshot as Partial<ProfileVersionSnapshot>),
    documentEntries: current.documentEntries,
  };
}

function getSavedVersionPreviewData(snapshot: Record<string, unknown>) {
  const data = snapshot as Partial<ProfileVersionSnapshot>;
  const fullName = [data.legalFirstName, data.middleName, data.legalLastName].filter(Boolean).join(" ");
  const education = [data.school, data.degreeLevel, data.major].filter(Boolean).join(" • ");
  const roleAreas = Array.isArray(data.roleAreas) ? data.roleAreas.filter(Boolean) : [];
  const projects = Array.isArray(data.projectEntries) ? data.projectEntries : [];
  const experience = Array.isArray(data.experienceEntries) ? data.experienceEntries : [];
  const documents = Array.isArray(data.documentEntries) ? data.documentEntries : [];
  const defaultResumeSnapshot = documents.find((entry) => entry.documentType === "Resume");
  const skills =
    typeof data.skills === "string"
      ? data.skills
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean)
      : [];

  return {
    fullName,
    cityState: [data.city, data.state].filter(Boolean).join(", "),
    education,
    roleAreas,
    skills,
    projects,
    experience,
    documents,
    defaultResumeSnapshot,
    linkedinUrl: typeof data.linkedinUrl === "string" ? data.linkedinUrl : "",
    portfolioUrl: typeof data.portfolioUrl === "string" ? data.portfolioUrl : "",
    githubUrl: typeof data.githubUrl === "string" ? data.githubUrl : "",
  };
}

function getNextProfileVersionName(savedVersions: SavedProfileVersion[]) {
  const maxDefaultNumber = savedVersions.reduce((highest, version) => {
    const match = version.name.match(/^Profile (\d+)$/);
    return match ? Math.max(highest, Number(match[1])) : highest;
  }, 0);

  return `Profile ${maxDefaultNumber + 1}`;
}

function splitFullName(value: string | null | undefined) {
  const parts = value?.trim().split(/\s+/).filter(Boolean) ?? [];

  if (parts.length < 2 || parts.length > 4) {
    return {
      legalFirstName: "",
      middleName: "",
      legalLastName: "",
    };
  }

  if (!parts.every((part) => /^[A-Za-z'.-]+$/.test(part))) {
    return {
      legalFirstName: "",
      middleName: "",
      legalLastName: "",
    };
  }

  return {
    legalFirstName: parts[0] ?? "",
    middleName: parts.length > 2 ? parts.slice(1, -1).join(" ") : "",
    legalLastName: parts[parts.length - 1] ?? "",
  };
}

function composeFullName(data: Pick<ProfileFormData, "legalFirstName" | "middleName" | "legalLastName">) {
  return [data.legalFirstName, data.middleName, data.legalLastName].filter(Boolean).join(" ");
}

function normalizeLoadedNameParts(
  value: Pick<ProfileFormData, "legalFirstName" | "middleName" | "legalLastName">,
  locationCandidates: Array<string | undefined>,
) {
  const normalizedCandidates = new Set(
    locationCandidates
      .flatMap((candidate) => candidate?.split(",") ?? [])
      .map((candidate) => candidate.trim().toLowerCase())
      .filter(Boolean),
  );

  const middleName = value.middleName.trim();
  const legalLastName = value.legalLastName.trim();

  const lastNameLooksLikeLocation = normalizedCandidates.has(legalLastName.toLowerCase());
  const middleNameLooksLikeLocation = normalizedCandidates.has(middleName.toLowerCase());

  if (!lastNameLooksLikeLocation && !middleNameLooksLikeLocation) {
    return value;
  }

  if (lastNameLooksLikeLocation && middleName && !middleNameLooksLikeLocation) {
    return {
      ...value,
      middleName: "",
      legalLastName: middleName,
    };
  }

  return {
    ...value,
    middleName: middleNameLooksLikeLocation ? "" : middleName,
    legalLastName: lastNameLooksLikeLocation ? "" : legalLastName,
  };
}

function parseLegacyLocation(value: string | undefined) {
  const parts = value
    ?.split(",")
    .map((part) => part.trim())
    .filter(Boolean) ?? [];

  if (parts.length === 2) {
    return {
      city: parts[0] ?? "",
      county: "",
      state: parts[1] ?? "",
    };
  }

  if (parts.length === 3) {
    return {
      city: parts[0] ?? "",
      county: parts[1] ?? "",
      state: parts[2] ?? "",
    };
  }

  return {
    city: "",
    county: "",
    state: "",
  };
}

function composeLegacyLocation(data: Pick<ProfileFormData, "city" | "county" | "state">) {
  return [data.city, data.county, data.state].filter(Boolean).join(", ");
}

function parsePreferredLocation(value: string | undefined) {
  const parts = value
    ?.split(",")
    .map((part) => part.trim())
    .filter(Boolean) ?? [];

  if (parts.length >= 2) {
    return {
      preferredCity: parts[0] ?? "",
      preferredState: parts[parts.length - 1] ?? "",
    };
  }

  return {
    preferredCity: "",
    preferredState: "",
  };
}

function composePreferredLocation(data: Pick<ProfileFormData, "preferredCity" | "preferredState">) {
  return [data.preferredCity, data.preferredState].filter(Boolean).join(", ");
}

function parseLegacyWorkEligibility(value: string | null | undefined) {
  switch (value) {
    case "Authorized to work":
      return {
        authorizedToWorkInUs: "Yes",
        requiresSponsorship: "No",
      };
    default:
      return {
        authorizedToWorkInUs: "",
        requiresSponsorship: "",
      };
  }
}

function composeLegacyWorkEligibility(data: Pick<ProfileFormData, "authorizedToWorkInUs" | "requiresSponsorship">) {
  if (data.authorizedToWorkInUs === "Yes" && data.requiresSponsorship === "No") {
    return "Authorized to work";
  }

  if (data.requiresSponsorship === "Yes") {
    return "Requires sponsorship";
  }

  return null;
}

function splitStoredMonthValue(value: string) {
  const match = value.match(/^(\d{4})-(\d{2})$/);

  return {
    year: match?.[1] ?? "",
    month: match?.[2] ?? "",
  };
}

function composeStoredMonthValue(month: string, year: string) {
  if (!month || !year) {
    return "";
  }

  return `${year}-${month}`;
}

function splitStoredDateValue(value: string) {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  return {
    year: match?.[1] ?? "",
    month: match?.[2] ?? "",
    day: match?.[3] ?? "",
  };
}

function composeStoredDateValue(month: string, day: string, year: string) {
  if (!month || !day || !year) {
    return "";
  }

  return `${year}-${month}-${day}`;
}

function parsePhoneParts(phoneNumber: string | undefined, phoneCountryCode: string | undefined) {
  const trimmedPhoneNumber = phoneNumber?.trim() ?? "";
  const storedCallingCode = phoneCallingCodeOptions.includes(phoneCountryCode ?? "") ? phoneCountryCode ?? "" : "";

  if (!trimmedPhoneNumber) {
    return {
      phoneCountryCode: storedCallingCode || "+1",
      phoneNumber: "",
    };
  }

  if (storedCallingCode) {
    const withoutStoredCode = trimmedPhoneNumber.startsWith(storedCallingCode)
      ? trimmedPhoneNumber.slice(storedCallingCode.length).trim()
      : trimmedPhoneNumber;

    return {
      phoneCountryCode: storedCallingCode,
      phoneNumber: withoutStoredCode,
    };
  }

  const detectedCallingCode = [...phoneCallingCodeOptions]
    .sort((left, right) => right.length - left.length)
    .find((code) => trimmedPhoneNumber.startsWith(code));

  if (detectedCallingCode) {
    return {
      phoneCountryCode: detectedCallingCode,
      phoneNumber: trimmedPhoneNumber.slice(detectedCallingCode.length).trim(),
    };
  }

  return {
    phoneCountryCode: "+1",
    phoneNumber: trimmedPhoneNumber.replace(/^\+?1[\s.-]*/, "").trim() || trimmedPhoneNumber,
  };
}

function composePhoneNumber(data: Pick<ProfileFormData, "phoneCountryCode" | "phoneNumber">) {
  return [data.phoneCountryCode, data.phoneNumber].filter(Boolean).join(" ").trim();
}

function normalizeExperienceEntries(value: ExperienceEntry[] | undefined) {
  return value?.map((entry) => ({
    canContactEmployer: "Ask me first",
    reasonForLeaving: "",
    ...entry,
    id: entry.id || crypto.randomUUID(),
  })) ?? [];
}

function hasMeaningfulExperienceEntry(entry: ExperienceEntry) {
  return Boolean(
    entry.jobTitle.trim() ||
      entry.company.trim() ||
      entry.location.trim() ||
      entry.startMonth.trim() ||
      entry.startYear.trim() ||
      entry.endMonth.trim() ||
      entry.endYear.trim() ||
      entry.bulletPoints.trim(),
  );
}

function normalizeExperienceKey(entry: ExperienceEntry) {
  return [
    entry.company.trim().toLowerCase(),
    entry.jobTitle.trim().toLowerCase(),
    entry.startYear.trim(),
    entry.startMonth.trim(),
  ].join("|");
}

function mergeExperienceEntriesLocal(current: ExperienceEntry[], next: ExperienceEntry[] | undefined) {
  const nextEntries = normalizeExperienceEntries(next);

  if (nextEntries.length === 0) {
    return current;
  }

  if (current.length === 0) {
    return nextEntries;
  }

  const merged = [...current];

  nextEntries.forEach((nextEntry) => {
    const exactIndex = merged.findIndex((entry) => normalizeExperienceKey(entry) === normalizeExperienceKey(nextEntry));
    const looseIndex =
      exactIndex !== -1
        ? exactIndex
        : merged.findIndex(
            (entry) =>
              entry.company.trim().toLowerCase() === nextEntry.company.trim().toLowerCase() &&
              entry.jobTitle.trim().toLowerCase() === nextEntry.jobTitle.trim().toLowerCase(),
          );
    const matchIndex = looseIndex;

    if (matchIndex === -1) {
      merged.push(nextEntry);
      return;
    }

    const currentEntry = merged[matchIndex]!;
    merged[matchIndex] = {
      ...currentEntry,
      company: currentEntry.company || nextEntry.company,
      jobTitle: currentEntry.jobTitle || nextEntry.jobTitle,
      location: currentEntry.location || nextEntry.location,
      employmentType: currentEntry.employmentType || nextEntry.employmentType,
      startMonth: currentEntry.startMonth || nextEntry.startMonth,
      startYear: currentEntry.startYear || nextEntry.startYear,
      endMonth: currentEntry.isCurrent ? currentEntry.endMonth : currentEntry.endMonth || nextEntry.endMonth,
      endYear: currentEntry.isCurrent ? currentEntry.endYear : currentEntry.endYear || nextEntry.endYear,
      isCurrent: currentEntry.isCurrent || nextEntry.isCurrent,
      bulletPoints: currentEntry.bulletPoints || nextEntry.bulletPoints,
      canContactEmployer: currentEntry.canContactEmployer ?? nextEntry.canContactEmployer ?? "Ask me first",
      reasonForLeaving: currentEntry.reasonForLeaving ?? nextEntry.reasonForLeaving ?? "",
    };
  });

  return merged;
}

function normalizeCertificationEntries(value: CertificationEntry[] | undefined) {
  return value?.map((entry) => ({ ...entry, id: entry.id || crypto.randomUUID() })) ?? [];
}

function normalizeProjectEntries(value: ProjectEntry[] | undefined) {
  return value?.map((entry) => ({ ...entry, id: entry.id || crypto.randomUUID() })) ?? [];
}

function normalizeLanguageEntries(languages: string[], entries: LanguageEntry[] | undefined) {
  const savedEntries = entries ?? [];
  const nextLanguages = normalizeLanguagesSelection(languages);

  if (nextLanguages.includes("None")) {
    return [];
  }

  return nextLanguages.map((language) => {
    const existing = savedEntries.find((entry) => entry.language === language);
    return {
      language,
      proficiency: existing?.proficiency ?? "",
    };
  });
}

function normalizeDocumentEntries(value: SupportingDocumentEntry[] | undefined) {
  return value?.map((entry) => ({ ...entry, id: entry.id || crypto.randomUUID(), note: entry.note ?? "" })) ?? [];
}

function buildProfileDocumentEntries(resumes: ResumeRow[], entries: SupportingDocumentEntry[]) {
  const normalizedEntries = normalizeDocumentEntries(entries);
  const resumeEntries = resumes.map((resume) => {
    const matchingEntry = normalizedEntries.find(
      (entry) => entry.resumeId === resume.id || entry.storagePath === resume.storage_path,
    );

    return {
      id: matchingEntry?.id ?? crypto.randomUUID(),
      documentType: "Resume" as const,
      fileName: resume.file_name,
      storagePath: resume.storage_path,
      fileSizeBytes: resume.file_size_bytes,
      mimeType: resume.mime_type,
      createdAt: resume.created_at,
      note: matchingEntry?.note ?? "",
      resumeId: resume.id,
    };
  });

  const nonResumeEntries = normalizedEntries.filter((entry) => {
    if (entry.documentType !== "Resume") {
      return true;
    }

    return !resumes.some(
      (resume) => resume.id === entry.resumeId || resume.storage_path === entry.storagePath,
    );
  });

  return [...resumeEntries, ...nonResumeEntries].sort(
    (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
  );
}

function upsertDocumentEntry(entries: SupportingDocumentEntry[], nextEntry: SupportingDocumentEntry) {
  const existingIndex = entries.findIndex(
    (entry) =>
      entry.id === nextEntry.id ||
      (entry.resumeId && nextEntry.resumeId && entry.resumeId === nextEntry.resumeId) ||
      entry.storagePath === nextEntry.storagePath,
  );

  if (existingIndex === -1) {
    return [...entries, nextEntry].sort(
      (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
    );
  }

  return entries.map((entry, index) => (index === existingIndex ? { ...entry, ...nextEntry } : entry));
}

function createCertificationEntry(): CertificationEntry {
  return {
    id: crypto.randomUUID(),
    certificationName: "",
    certificateNumber: "",
    issueDate: "",
    expireDate: "",
  };
}

function createProjectEntry(): ProjectEntry {
  return {
    id: crypto.randomUUID(),
    projectName: "",
    role: "",
    techStack: "",
    startMonth: "",
    startYear: "",
    endMonth: "",
    endYear: "",
    isCurrent: false,
    githubUrl: "",
    demoUrl: "",
    bulletPoints: "",
  };
}

function parseLegacyCertifications(value: string | undefined) {
  return value
    ?.split(/\n|,/)
    .map((item) => item.trim())
    .filter(Boolean)
    .map((certificationName) => ({
      id: crypto.randomUUID(),
      certificationName,
      certificateNumber: "",
      issueDate: "",
      expireDate: "",
    })) ?? [];
}

function composeLegacyCertifications(entries: CertificationEntry[]) {
  return entries
    .map((entry) => entry.certificationName.trim())
    .filter(Boolean)
    .join(", ");
}

function normalizeLanguagesSelection(value: string[]) {
  if (value.includes("None") && value.length > 1) {
    return value.filter((item) => item !== "None");
  }

  if (value.includes("None")) {
    return ["None"];
  }

  return value.filter(Boolean);
}

function createExperienceEntry(): ExperienceEntry {
  return {
    id: crypto.randomUUID(),
    jobTitle: "",
    company: "",
    location: "",
    employmentType: "",
    startMonth: "",
    startYear: "",
    endMonth: "",
    endYear: "",
    isCurrent: false,
    canContactEmployer: "Ask me first",
    reasonForLeaving: "",
    bulletPoints: "",
  };
}

function monthLabel(value: string) {
  return monthOptions.find((month) => month.value === value)?.label.slice(0, 3) ?? "";
}

function durationLabel(
  entry: Pick<ExperienceEntry, "startMonth" | "startYear" | "endMonth" | "endYear" | "isCurrent">,
) {
  if (!entry.startYear) {
    return "Dates not set";
  }

  const start = [monthLabel(entry.startMonth), entry.startYear].filter(Boolean).join(" ");
  const end = entry.isCurrent
    ? "Present"
    : [monthLabel(entry.endMonth), entry.endYear].filter(Boolean).join(" ") || "End not set";

  return `${start} - ${end}`;
}

function countExtractedValues(extracted: ExtractedResumeInfo) {
  return Object.values(extracted).filter((value) => (Array.isArray(value) ? value.length > 0 : Boolean(value))).length;
}

function mergeArray(current: string[], extracted: string[] | undefined) {
  if (current.length > 0) {
    return current;
  }

  return extracted ?? [];
}

function isSafeSchoolValue(value: string) {
  const trimmed = value.trim();

  if (!trimmed || trimmed.length > 80) {
    return false;
  }

  if (/\b(student|full[- ]time|experience|seeking|internship|skills|projects|developer|engineer)\b/i.test(trimmed)) {
    return false;
  }

  if (/[.!?]/.test(trimmed)) {
    return false;
  }

  return true;
}

function isValidExtractedSchoolValue(value: string) {
  if (!isSafeSchoolValue(value)) {
    return false;
  }

  const trimmed = value.trim();
  return /university|college|institute|school/i.test(trimmed);
}

function isValidPhoneNumber(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 12;
}

function isValidPhoneCountryCode(value: string) {
  return phoneCallingCodeOptions.includes(value);
}

function isValidPhoneType(value: string) {
  return phoneTypeOptions.includes(value);
}

function isValidAddressLine(value: string) {
  return /^[A-Za-z0-9#.,'/-]+(?:\s+[A-Za-z0-9#.,'/-]+)*$/.test(value.trim());
}

function isValidLocationName(value: string) {
  return /^[A-Za-z'. -]+$/.test(value.trim());
}

function isValidPostalCode(value: string) {
  return /^[A-Za-z0-9][A-Za-z0-9 -]{2,11}$/.test(value.trim());
}

function isValidCompensationValue(value: string) {
  return /^\d+(?:\.\d{1,2})?$/.test(value.trim());
}

function isValidStoredDateValue(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
}

function isValidAvailableHours(value: string) {
  return /^\d{1,3}$/.test(value.trim());
}

function isValidGpa(value: string) {
  if (!/^\d(?:\.\d{1,2})?$/.test(value.trim())) {
    return false;
  }

  const numericValue = Number(value);
  return numericValue >= 0 && numericValue <= 4;
}

function isValidUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function isValidNamePart(value: string) {
  return /^[A-Za-z'.-]+(?:\s+[A-Za-z'.-]+)*$/.test(value.trim());
}

function hasDateRangeText(value: string) {
  return /(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{4}\s*(?:-|–|—|to)\s*(?:present|current|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{4}|\d{4})/i.test(
    value,
  );
}

function normalizeExtractedArray(values: string[] | undefined) {
  return Array.from(new Set(values?.map((value) => value.trim()).filter(Boolean) ?? []));
}

function normalizeExtractedExperienceEntries(entries: ExperienceEntry[] | undefined) {
  return (
    entries?.filter((entry) => {
      const cleanTitle = entry.jobTitle.trim();
      const cleanCompany = entry.company.trim();

      if (!cleanTitle || !cleanCompany || cleanTitle === cleanCompany) {
        return false;
      }

      if (
        cleanTitle.length > 80 ||
        cleanCompany.length > 90 ||
        hasDateRangeText(cleanTitle) ||
        hasDateRangeText(cleanCompany) ||
        /^(built|developed|created|designed|led|managed|improved|supported|analyzed|implemented|collaborated|worked|researched)\b/i.test(
          cleanCompany,
        ) ||
        /[.!?]/.test(cleanCompany)
      ) {
        return false;
      }

      return /^\d{4}$/.test(entry.startYear);
    }) ?? []
  );
}

function normalizeExtractedProjectEntries(entries: ProjectEntry[] | undefined) {
  return (
    entries?.filter((entry) => {
      const projectName = entry.projectName.trim();

      return Boolean(projectName) && projectName.length <= 90 && !/[.!?]/.test(projectName);
    }) ?? []
  );
}

function normalizeExtractedCertificationEntries(entries: CertificationEntry[] | undefined) {
  return (
    entries?.filter((entry) => {
      const certificationName = entry.certificationName.trim();
      return Boolean(certificationName) && certificationName.length <= 120;
    }) ?? []
  );
}

function normalizeExtractedInfo(extracted: ExtractedResumeInfo): ExtractedResumeInfo {
  return {
    fullName:
      extracted.fullName && splitFullName(extracted.fullName).legalFirstName
        ? extracted.fullName.trim()
        : "",
    preferredName:
      extracted.preferredName && isValidNamePart(extracted.preferredName)
        ? extracted.preferredName.trim()
        : "",
    email: extracted.email?.trim() ?? "",
    phoneNumber:
      extracted.phoneNumber && isValidPhoneNumber(extracted.phoneNumber)
        ? extracted.phoneNumber.trim()
        : "",
    phoneCountryCode:
      extracted.phoneCountryCode && isValidPhoneCountryCode(extracted.phoneCountryCode)
        ? extracted.phoneCountryCode
        : "",
    phoneType:
      extracted.phoneType && isValidPhoneType(extracted.phoneType) ? extracted.phoneType : "",
    addressLine1:
      extracted.addressLine1 && isValidAddressLine(extracted.addressLine1)
        ? extracted.addressLine1.trim()
        : "",
    addressLine2:
      extracted.addressLine2 && isValidAddressLine(extracted.addressLine2)
        ? extracted.addressLine2.trim()
        : "",
    city:
      extracted.city && isValidLocationName(extracted.city) ? extracted.city.trim() : "",
    state:
      extracted.state && isValidLocationName(extracted.state) ? extracted.state.trim() : "",
    county:
      extracted.county && isValidLocationName(extracted.county) ? extracted.county.trim() : "",
    postalCode:
      extracted.postalCode && isValidPostalCode(extracted.postalCode)
        ? extracted.postalCode.trim()
        : "",
    countryRegion:
      extracted.countryRegion && isValidLocationName(extracted.countryRegion)
        ? extracted.countryRegion.trim()
        : "",
    linkedinUrl:
      extracted.linkedinUrl && isValidUrl(extracted.linkedinUrl) ? extracted.linkedinUrl.trim() : "",
    portfolioUrl:
      extracted.portfolioUrl && isValidUrl(extracted.portfolioUrl) ? extracted.portfolioUrl.trim() : "",
    githubUrl: extracted.githubUrl && isValidUrl(extracted.githubUrl) ? extracted.githubUrl.trim() : "",
    school:
      extracted.school && isValidExtractedSchoolValue(extracted.school)
        ? extracted.school.trim()
        : "",
    degreeLevel: degreeLevelOptions.includes(extracted.degreeLevel ?? "") ? extracted.degreeLevel : "",
    major: majorOptions.includes(extracted.major ?? "") ? extracted.major : "",
    minor:
      extracted.minor && (majorOptions.includes(extracted.minor) || extracted.minor === "None")
        ? extracted.minor
        : "None",
    gpa: extracted.gpa && isValidGpa(extracted.gpa) ? extracted.gpa : "",
    educationStartMonth:
      monthOptions.some((month) => month.value === extracted.educationStartMonth)
        ? extracted.educationStartMonth
        : "",
    educationStartYear: /^\d{4}$/.test(extracted.educationStartYear ?? "") ? extracted.educationStartYear : "",
    graduationMonth: monthOptions.some((month) => month.value === extracted.graduationMonth) ? extracted.graduationMonth : "",
    graduationYear: /^\d{4}$/.test(extracted.graduationYear ?? "") ? extracted.graduationYear : "",
    relevantCoursework:
      extracted.relevantCoursework && extracted.relevantCoursework.trim().length <= 240
        ? extracted.relevantCoursework.trim()
        : "",
    authorizedToWorkInUs:
      extracted.authorizedToWorkInUs && yesNoOptions.includes(extracted.authorizedToWorkInUs)
        ? extracted.authorizedToWorkInUs
        : "",
    requiresSponsorship:
      extracted.requiresSponsorship && yesNoOptions.includes(extracted.requiresSponsorship)
        ? extracted.requiresSponsorship
        : "",
    opportunityType:
      extracted.opportunityType && opportunityTypeOptions.includes(extracted.opportunityType)
        ? extracted.opportunityType
        : "",
    workStyle:
      extracted.workStyle && workStyleOptions.includes(extracted.workStyle) ? extracted.workStyle : "",
    earliestStartDate:
      extracted.earliestStartDate && isValidStoredDateValue(extracted.earliestStartDate)
        ? extracted.earliestStartDate
        : "",
    targetCompensationStart:
      extracted.targetCompensationStart && isValidCompensationValue(extracted.targetCompensationStart)
        ? extracted.targetCompensationStart
        : "",
    targetCompensationUnit:
      extracted.targetCompensationUnit && compensationUnitOptions.includes(extracted.targetCompensationUnit)
        ? extracted.targetCompensationUnit
        : "",
    targetCompensationTop:
      extracted.targetCompensationTop && isValidCompensationValue(extracted.targetCompensationTop)
        ? extracted.targetCompensationTop
        : "",
    availableSeasons:
      extracted.availableSeasons?.filter((season) => seasonOptions.includes(season)) ?? [],
    availableHoursPerWeek:
      extracted.availableHoursPerWeek && isValidAvailableHours(extracted.availableHoursPerWeek)
        ? extracted.availableHoursPerWeek
        : "",
    willingToRelocate:
      extracted.willingToRelocate && yesNoOptions.includes(extracted.willingToRelocate)
        ? extracted.willingToRelocate
        : "",
    willingToTravel:
      extracted.willingToTravel && yesNoOptions.includes(extracted.willingToTravel)
        ? extracted.willingToTravel
        : "",
    noticePeriod:
      extracted.noticePeriod && noticePeriodOptions.includes(extracted.noticePeriod)
        ? extracted.noticePeriod
        : "",
    preferredState:
      extracted.preferredState && isValidLocationName(extracted.preferredState)
        ? extracted.preferredState.trim()
        : "",
    preferredCity:
      extracted.preferredCity && isValidLocationName(extracted.preferredCity)
        ? extracted.preferredCity.trim()
        : "",
    skills: normalizeExtractedArray(extracted.skills),
    languages: normalizeExtractedArray(extracted.languages),
    languageEntries:
      extracted.languageEntries?.filter(
        (entry) =>
          Boolean(entry.language.trim()) &&
          normalizeExtractedArray([entry.language]).length > 0,
      ) ?? [],
    roleAreas: extracted.roleAreas?.filter((role) => allRoleAreaOptions.includes(role)),
    certifications:
      extracted.certifications && extracted.certifications.trim().length <= 400
        ? extracted.certifications.trim()
        : "",
    certificationEntries: normalizeExtractedCertificationEntries(extracted.certificationEntries),
    projectEntries: normalizeExtractedProjectEntries(extracted.projectEntries),
    experienceEntries: normalizeExtractedExperienceEntries(extracted.experienceEntries),
  };
}

function validateFieldValue(field: ValidatedFieldName, value: string) {
  switch (field) {
    case "legalFirstName":
      return value.trim()
        ? isValidNamePart(value)
          ? null
          : "Enter a valid legal first name."
        : "Legal first name is required.";
    case "legalLastName":
      return value.trim()
        ? isValidNamePart(value)
          ? null
          : "Enter a valid legal last name."
        : "Legal last name is required.";
    case "preferredName":
      return value.trim()
        ? isValidNamePart(value)
          ? null
          : "Enter a valid preferred name."
        : null;
    case "email":
      return value.trim() ? null : "Email is required.";
    case "phoneCountryCode":
      return value.trim()
        ? isValidPhoneCountryCode(value)
          ? null
          : "Select a valid calling code."
        : "Calling code is required.";
    case "phoneType":
      return value.trim()
        ? isValidPhoneType(value)
          ? null
          : "Select a valid phone type."
        : "Phone type is required.";
    case "phoneNumber":
      return value.trim()
        ? isValidPhoneNumber(value)
          ? null
          : "Enter a valid phone number."
        : "Phone number is required.";
    case "addressLine1":
      return value.trim()
        ? isValidAddressLine(value)
          ? null
          : "Enter a valid address line 1."
        : "Address line 1 is required.";
    case "city":
      return value.trim()
        ? isValidLocationName(value)
          ? null
          : "Enter a valid city."
        : "City is required.";
    case "state":
      return value.trim()
        ? isValidLocationName(value)
          ? null
          : "Enter a valid state."
        : "State is required.";
    case "postalCode":
      return value.trim()
        ? isValidPostalCode(value)
          ? null
          : "Enter a valid postal code."
        : "Postal code is required.";
    case "school":
      return value.trim()
        ? isSafeSchoolValue(value)
          ? null
          : "Enter only the school or university name."
        : "School / university is required.";
    case "degreeLevel":
      return value.trim() ? null : "Degree level is required.";
    case "major":
      return value.trim() ? null : "Major / field of study is required.";
    case "gpa":
      return value.trim()
        ? isValidGpa(value)
          ? null
          : "Enter a valid GPA."
        : null;
    case "authorizedToWorkInUs":
      return value.trim() ? null : "Please select whether you are authorized to work in the US.";
    case "requiresSponsorship":
      return value.trim() ? null : "Please select whether you require sponsorship.";
    case "earliestStartDate":
      return value.trim()
        ? isValidStoredDateValue(value)
          ? null
          : "Select a valid earliest start date."
        : "Earliest start date is required.";
    case "opportunityType":
      return value.trim() ? null : "Opportunity type is required.";
    case "workStyle":
      return value.trim() ? null : "Work style is required.";
    case "targetCompensationStart":
      return value.trim()
        ? isValidCompensationValue(value)
          ? null
          : "Enter a valid numeric compensation amount."
        : "Minimum pay expected is required.";
    case "targetCompensationUnit":
      return value.trim() ? null : "Select how your minimum pay is measured.";
    case "noticePeriodCustom":
      return value.trim() ? null : "Enter your custom notice period.";
    case "preferredState":
      return value.trim() ? null : "Preferred state is required.";
    case "preferredCity":
      return value.trim() ? null : "Preferred city is required.";
  }
}

function getRequiredFieldValues(data: ProfileFormData, email: string): Record<RequiredFieldName, string> {
  return {
    legalFirstName: data.legalFirstName,
    legalLastName: data.legalLastName,
    email,
    phoneCountryCode: data.phoneCountryCode,
    phoneType: data.phoneType,
    phoneNumber: data.phoneNumber,
    addressLine1: data.addressLine1,
    city: data.city,
    state: data.state,
    postalCode: data.postalCode,
    school: data.school,
    degreeLevel: data.degreeLevel,
    major: data.major,
    authorizedToWorkInUs: data.authorizedToWorkInUs,
    requiresSponsorship: data.requiresSponsorship,
    earliestStartDate: data.earliestStartDate,
    opportunityType: data.opportunityType,
    workStyle: data.workStyle,
    targetCompensationStart: data.targetCompensationStart,
    targetCompensationUnit: data.targetCompensationUnit,
    preferredState: data.preferredState,
    preferredCity: data.preferredCity,
  };
}

function mergeExtracted(current: ProfileFormData, extracted: ExtractedResumeInfo): ProfileFormData {
  const normalized = normalizeExtractedInfo(extracted);
  const extractedName = splitFullName(normalized.fullName);
  const extractedPhone = parsePhoneParts(normalized.phoneNumber, normalized.phoneCountryCode);
  const extractedCertificationEntries =
    normalized.certificationEntries && normalized.certificationEntries.length > 0
      ? normalized.certificationEntries
      : parseLegacyCertifications(normalized.certifications);

  const mergedData = {
    ...current,
    legalFirstName: current.legalFirstName || extractedName.legalFirstName || "",
    middleName: current.middleName || extractedName.middleName || "",
    legalLastName: current.legalLastName || extractedName.legalLastName || "",
    preferredName: current.preferredName || normalized.preferredName || "",
    phoneCountryCode:
      current.phoneNumber || current.phoneCountryCode !== "+1"
        ? current.phoneCountryCode
        : extractedPhone.phoneCountryCode || current.phoneCountryCode,
    phoneType: current.phoneType || normalized.phoneType || "",
    phoneNumber: current.phoneNumber || extractedPhone.phoneNumber || "",
    addressLine1: current.addressLine1 || normalized.addressLine1 || "",
    addressLine2: current.addressLine2 || normalized.addressLine2 || "",
    city: current.city || normalized.city || "",
    state: current.state || normalized.state || "",
    county: current.county || normalized.county || "",
    postalCode: current.postalCode || normalized.postalCode || "",
    countryRegion:
      current.countryRegion && current.countryRegion !== "United States"
        ? current.countryRegion
        : normalized.countryRegion || current.countryRegion || "United States",
    linkedinUrl: current.linkedinUrl || normalized.linkedinUrl || "",
    portfolioUrl: current.portfolioUrl || normalized.portfolioUrl || "",
    githubUrl: current.githubUrl || normalized.githubUrl || "",
    school: current.school || normalized.school || "",
    degreeLevel: current.degreeLevel || normalized.degreeLevel || "",
    major: current.major || normalized.major || "",
    minor: current.minor || normalized.minor || "None",
    gpa: current.gpa || normalized.gpa || "",
    educationStartMonth: current.educationStartMonth || normalized.educationStartMonth || "",
    educationStartYear: current.educationStartYear || normalized.educationStartYear || "",
    graduationMonth: current.graduationMonth || normalized.graduationMonth || "",
    graduationYear: current.graduationYear || normalized.graduationYear || "",
    relevantCoursework: current.relevantCoursework || normalized.relevantCoursework || "",
    authorizedToWorkInUs: current.authorizedToWorkInUs || normalized.authorizedToWorkInUs || "",
    requiresSponsorship: current.requiresSponsorship || normalized.requiresSponsorship || "",
    opportunityType: current.opportunityType || normalized.opportunityType || "",
    workStyle: current.workStyle || normalized.workStyle || "",
    earliestStartDate: current.earliestStartDate || normalized.earliestStartDate || "",
    targetCompensationStart:
      current.targetCompensationStart || normalized.targetCompensationStart || "",
    targetCompensationUnit:
      current.targetCompensationUnit || normalized.targetCompensationUnit || "",
    targetCompensationTop: current.targetCompensationTop || normalized.targetCompensationTop || "",
    availableSeasons:
      current.availableSeasons.length > 0 ? current.availableSeasons : normalized.availableSeasons ?? [],
    availableHoursPerWeek: current.availableHoursPerWeek || normalized.availableHoursPerWeek || "",
    willingToRelocate: current.willingToRelocate || normalized.willingToRelocate || "",
    willingToTravel: current.willingToTravel || normalized.willingToTravel || "",
    noticePeriod: current.noticePeriod || normalized.noticePeriod || "",
    noticePeriodCustom: current.noticePeriodCustom || "",
    preferredState: current.preferredState || normalized.preferredState || "",
    preferredCity: current.preferredCity || normalized.preferredCity || "",
    languages: current.languages.length > 0 ? current.languages : normalized.languages ?? [],
    languageEntries:
      current.languageEntries.length > 0 ? current.languageEntries : normalized.languageEntries ?? [],
    roleAreas: mergeArray(current.roleAreas, normalized.roleAreas),
    skills: current.skills || normalized.skills?.join(", ") || "",
    certificationEntries:
      current.certificationEntries.length > 0
        ? current.certificationEntries
        : extractedCertificationEntries,
    projectEntries:
      current.projectEntries.length > 0 ? current.projectEntries : normalizeProjectEntries(normalized.projectEntries),
    experienceEntries: mergeExperienceEntriesLocal(current.experienceEntries, normalized.experienceEntries),
    certifications: current.certifications || normalized.certifications || "",
  };

  return {
    ...mergedData,
    ...normalizeLoadedNameParts(
      {
        legalFirstName: mergedData.legalFirstName,
        middleName: mergedData.middleName,
        legalLastName: mergedData.legalLastName,
      },
      [mergedData.city, mergedData.state, mergedData.county, composeLegacyLocation(mergedData)],
    ),
  };
}

async function parseResume(file: File): Promise<ParseResumeResponse> {
  const formData = new FormData();
  formData.append("resume", file);

  const response = await fetch("/api/profile/parse-resume", {
    method: "POST",
    body: formData,
  });
  const payload = (await response.json()) as ParseResumeResponse;

  if (!response.ok) {
    return { extracted: {}, error: payload.error ?? "Resume parsing failed.", textLength: 0 };
  }

  return payload;
}

function Field({
  label,
  children,
  error,
}: {
  label: string;
  children: React.ReactNode;
  error?: string;
}) {
  return (
    <label className="space-y-2">
      <span className="text-sm font-semibold text-ink">{label}</span>
      {children}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
    </label>
  );
}

function SectionHeader({
  title,
  description,
  eyebrow,
}: {
  title: string;
  description?: string;
  eyebrow?: string;
}) {
  return (
    <div className="space-y-1.5">
      {eyebrow ? (
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">{eyebrow}</p>
      ) : null}
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      {description ? <p className="max-w-3xl text-sm leading-6 text-slate-600">{description}</p> : null}
    </div>
  );
}

function InlineMessage({
  tone,
  children,
}: {
  tone: "neutral" | "success" | "info";
  children: React.ReactNode;
}) {
  const toneClass =
    tone === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : tone === "info"
        ? "border-cyan-200 bg-cyan-50 text-cyan-800"
        : "border-line bg-slate-50 text-slate-700";

  return <div className={`rounded-2xl border px-4 py-3 text-sm leading-6 ${toneClass}`}>{children}</div>;
}

function SelectField({
  label,
  value,
  options,
  placeholder,
  onChange,
  onBlur,
  error,
  inputRef,
}: {
  label: string;
  value: string;
  options: string[];
  placeholder: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  inputRef?: (node: HTMLSelectElement | null) => void;
}) {
  return (
    <Field label={label} error={error}>
      <select
        ref={inputRef}
        className={`${inputClass} ${error ? "border-red-500 focus:border-red-500 focus:ring-red-100" : ""}`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </Field>
  );
}

function MonthField({
  label,
  value,
  onChange,
  onBlur,
  error,
  inputRef,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  inputRef?: (node: HTMLSelectElement | null) => void;
}) {
  return (
    <Field label={label} error={error}>
      <select
        ref={inputRef}
        className={`${inputClass} ${error ? "border-red-500 focus:border-red-500 focus:ring-red-100" : ""}`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
      >
        <option value="">Month</option>
        {monthOptions.map((month) => (
          <option key={month.value} value={month.value}>
            {month.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

function YearField({
  label,
  value,
  onChange,
  onBlur,
  error,
  inputRef,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  inputRef?: (node: HTMLSelectElement | null) => void;
}) {
  return (
    <Field label={label} error={error}>
      <select
        ref={inputRef}
        className={`${inputClass} ${error ? "border-red-500 focus:border-red-500 focus:ring-red-100" : ""}`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
      >
        <option value="">Year</option>
        {yearOptions.map((year) => (
          <option key={year} value={year}>
            {year}
          </option>
        ))}
      </select>
    </Field>
  );
}

function MultiSelectChips({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: string[];
  selected: string[];
  onChange: (value: string[]) => void;
}) {
  function toggle(option: string) {
    onChange(selected.includes(option) ? selected.filter((item) => item !== option) : [...selected, option]);
  }

  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold text-ink">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const isSelected = selected.includes(option);

          return (
            <button
              key={option}
              type="button"
              onClick={() => toggle(option)}
              className={`rounded-full border px-3 py-2 text-xs font-semibold transition ${
                isSelected
                  ? "border-accent bg-accent text-white"
                  : "border-line bg-white text-slate-600 hover:border-accent/40 hover:text-ink"
              }`}
            >
              {option}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function MultiSelectDropdown({
  label,
  options,
  selected,
  onChange,
  helperText,
}: {
  label: string;
  options: string[];
  selected: string[];
  onChange: (value: string[]) => void;
  helperText?: string;
}) {
  function toggle(option: string) {
    onChange(selected.includes(option) ? selected.filter((item) => item !== option) : [...selected, option]);
  }

  const summaryLabel = selected.length > 0 ? selected.join(", ") : `Select ${label.toLowerCase()}`;

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <p className="text-sm font-semibold text-ink">{label}</p>
        {helperText ? <p className="text-sm text-slate-600">{helperText}</p> : null}
      </div>
      <details className="group rounded-2xl border border-line bg-white">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm text-ink">
          <span className="line-clamp-2">{summaryLabel}</span>
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 transition group-open:rotate-180">
            v
          </span>
        </summary>
        <div className="border-t border-line px-4 py-3">
          <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {options.map((option) => {
              const isSelected = selected.includes(option);

              return (
                <label key={option} className="flex items-center gap-3 rounded-xl px-2 py-2 text-sm text-ink hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggle(option)}
                    className="h-4 w-4 rounded border-line text-accent focus:ring-accent/20"
                  />
                  <span>{option}</span>
                </label>
              );
            })}
          </div>
        </div>
      </details>
      {selected.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {selected.map((item) => (
            <span key={item} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
              {item}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function ProfileForm({
  userId,
  email,
  profile,
  preferences,
  resumes: initialResumes,
}: ProfileFormProps) {
  const router = useRouter();
  const supabase = createClient();
  const details = normalizeApplicationProfile(profile);
  const graduation = splitGraduationDate(profile?.graduation_date);
  const parsedFullName = splitFullName(profile?.full_name);
  const legacyLocation = parseLegacyLocation(details.currentLocation);
  const normalizedLoadedName = normalizeLoadedNameParts(
    {
      legalFirstName: details.legalFirstName ?? parsedFullName.legalFirstName,
      middleName: details.middleName ?? parsedFullName.middleName,
      legalLastName: details.legalLastName ?? parsedFullName.legalLastName,
    },
    [details.city, details.state, details.county, details.currentLocation, details.preferredCity],
  );
  const parsedPhone = parsePhoneParts(details.phoneNumber, details.phoneCountryCode);
  const parsedPreferredLocation = parsePreferredLocation(preferences?.preferred_locations.join(", "));
  const legacyWorkEligibility = parseLegacyWorkEligibility(
    details.workAuthorization ?? profile?.visa_sponsorship_preference,
  );
  const savedCertificationEntries = normalizeCertificationEntries(details.certificationEntries);
  const savedLanguageEntries = normalizeLanguageEntries(
    details.languages?.length ? details.languages : details.languageEntries?.map((entry) => entry.language) ?? [],
    details.languageEntries,
  );
  const savedDocumentEntries = buildProfileDocumentEntries(
    initialResumes,
    normalizeDocumentEntries(details.documentEntries),
  );
  const serverSavedVersions = useMemo(
    () => normalizeSavedProfileVersions(details.savedVersions),
    [details.savedVersions],
  );
  const serverSavedVersionsSignature = useMemo(
    () =>
      JSON.stringify(
        serverSavedVersions.map((version) => ({
          id: version.id,
          name: version.name,
          savedAt: version.savedAt,
          kind: version.kind,
        })),
      ),
    [serverSavedVersions],
  );
  const serverExperienceEntries = normalizeExperienceEntries(details.experienceEntries);
  const serverExperienceEntriesSignature = JSON.stringify(
    serverExperienceEntries.map((entry) => ({
      company: entry.company,
      jobTitle: entry.jobTitle,
      location: entry.location,
      employmentType: entry.employmentType,
      startMonth: entry.startMonth,
      startYear: entry.startYear,
      endMonth: entry.endMonth,
      endYear: entry.endYear,
      isCurrent: entry.isCurrent,
      bulletPoints: entry.bulletPoints,
    })),
  );
  const [resumes, setResumes] = useState(initialResumes);
  const [isUploading, setIsUploading] = useState(false);
  const [isUploadingDocument, setIsUploadingDocument] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isClearingProfile, setIsClearingProfile] = useState(false);
  const [isConfirmingClear, setIsConfirmingClear] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [extractionMessage, setExtractionMessage] = useState<string | null>(null);
  const [documentMessage, setDocumentMessage] = useState<string | null>(null);
  const [documentType, setDocumentType] = useState<(typeof documentTypeOptions)[number]>("Resume");
  const [expandedDocumentId, setExpandedDocumentId] = useState<string | null>(null);
  const [documentPreviewUrls, setDocumentPreviewUrls] = useState<Record<string, string>>({});
  const [loadingPreviewDocumentId, setLoadingPreviewDocumentId] = useState<string | null>(null);
  const [renamingDocumentId, setRenamingDocumentId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [savedVersions, setSavedVersions] = useState(serverSavedVersions);
  const [previewingVersionId, setPreviewingVersionId] = useState<string | null>(null);
  const [renamingVersionId, setRenamingVersionId] = useState<string | null>(null);
  const [versionNameDraft, setVersionNameDraft] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<ValidatedFieldName, string>>>({});
  const inputRefs = useRef<Partial<Record<ValidatedFieldName, HTMLElement | null>>>({});
  const [formData, setFormData] = useState<ProfileFormData>({
    legalFirstName: normalizedLoadedName.legalFirstName,
    middleName: normalizedLoadedName.middleName,
    legalLastName: normalizedLoadedName.legalLastName,
    preferredName: details.preferredName ?? "",
    phoneCountryCode: isValidPhoneCountryCode(details.phoneCountryCode ?? "")
      ? details.phoneCountryCode ?? "+1"
      : parsedPhone.phoneCountryCode,
    phoneType: isValidPhoneType(details.phoneType ?? "") ? details.phoneType ?? "Mobile" : "Mobile",
    phoneNumber: parsedPhone.phoneNumber,
    addressLine1: details.addressLine1 ?? "",
    addressLine2: details.addressLine2 ?? "",
    city: details.city ?? legacyLocation.city,
    state: details.state ?? legacyLocation.state,
    county: details.county ?? legacyLocation.county,
    postalCode: details.postalCode ?? "",
    countryRegion: details.countryRegion ?? "United States",
    linkedinUrl: details.linkedinUrl ?? "",
    portfolioUrl: details.portfolioUrl ?? "",
    githubUrl: details.githubUrl ?? "",
    school: details.school ?? "",
    degreeLevel: details.degreeLevel ?? "",
    major: profile?.major ?? "",
    minor: details.minor ?? "None",
    gpa: details.gpa ?? "",
    educationStartMonth: details.educationStartMonth ?? "",
    educationStartYear: details.educationStartYear ?? "",
    graduationMonth: details.graduationMonth ?? graduation.graduationMonth,
    graduationYear: details.graduationYear ?? graduation.graduationYear,
    relevantCoursework: details.relevantCoursework ?? "",
    transcriptAvailable: details.transcriptAvailable ?? "",
    authorizedToWorkInUs: details.authorizedToWorkInUs ?? legacyWorkEligibility.authorizedToWorkInUs,
    requiresSponsorship: details.requiresSponsorship ?? legacyWorkEligibility.requiresSponsorship,
    opportunityType: details.opportunityType ?? details.applicationGoal ?? "",
    workStyle: details.workStyle ?? "",
    earliestStartDate: details.earliestStartDate ?? "",
    targetCompensationStart: details.targetCompensationStart ?? "",
    targetCompensationUnit: details.targetCompensationUnit ?? "",
    targetCompensationTop: details.targetCompensationTop ?? "",
    availabilityType: details.availabilityType ?? "",
    availableSeasons: details.availableSeasons ?? [],
    availableHoursPerWeek: details.availableHoursPerWeek ?? "",
    willingToRelocate: details.willingToRelocate ?? "",
    willingToTravel: details.willingToTravel ?? "",
    noticePeriod: details.noticePeriod ?? "",
    noticePeriodCustom: details.noticePeriodCustom ?? "",
    preferredJobMarkets: details.preferredJobMarkets ?? [],
    preferredState: details.preferredState ?? parsedPreferredLocation.preferredState,
    preferredCity: details.preferredCity ?? parsedPreferredLocation.preferredCity,
    gender: details.gender ?? "",
    ethnicityRace: details.ethnicityRace ?? "",
    veteranStatus: details.veteranStatus ?? "",
    disabilityStatus: details.disabilityStatus ?? "",
    automaticallyGenerateAnswers: details.automaticallyGenerateAnswers ?? "",
    automaticallyGenerateCoverLetter: details.automaticallyGenerateCoverLetter ?? "",
    languages: savedLanguageEntries.map((entry) => entry.language),
    languageEntries: savedLanguageEntries,
    roleAreas: details.roleAreas ?? preferences?.preferred_roles ?? [],
    skills: preferences?.skills.join(", ") ?? "",
    projectEntries: normalizeProjectEntries(details.projectEntries),
    certificationEntries: savedCertificationEntries.length > 0
      ? savedCertificationEntries
      : parseLegacyCertifications(details.certifications),
    documentEntries: savedDocumentEntries,
    experienceEntries: serverExperienceEntries,
    certifications: details.certifications ?? "",
    referencesNote: details.referencesNote ?? "",
    professionalSummary: details.professionalSummary ?? "",
  });
  const [earliestStartDateDraft, setEarliestStartDateDraft] = useState(() =>
    splitStoredDateValue(details.earliestStartDate ?? ""),
  );

  const defaultResume = resumes.find((resume) => resume.is_default) ?? resumes[0];
  const documentCount = formData.documentEntries.length;
  const roleAreaOptions = Array.from(new Set([...getRoleAreaOptionsForMajor(formData.major), ...formData.roleAreas]));
  const completionValues = getRequiredFieldValues(formData, email);
  const missingRequiredItems = (Object.keys(completionValues) as RequiredFieldName[])
    .map((field) => ({
      field,
      label: requiredFieldLabels[field],
      section: requiredFieldSections[field],
      error: validateFieldValue(field, completionValues[field]),
    }))
    .filter((item) => Boolean(item.error));

  const totalRequiredItems = Object.keys(completionValues).length;
  const completedRequiredItems = Math.max(totalRequiredItems - missingRequiredItems.length, 0);
  const completionPercentage = Math.round((completedRequiredItems / totalRequiredItems) * 100);
  const incompleteSections = Array.from(new Set(missingRequiredItems.map((item) => item.section)));
  const profileReadyForApplications = missingRequiredItems.length === 0;

  useEffect(() => {
    if (serverExperienceEntries.length === 0) {
      return;
    }

    setFormData((current) => {
      const currentHasMeaningfulEntries = current.experienceEntries.some((entry) =>
        hasMeaningfulExperienceEntry(entry),
      );

      if (currentHasMeaningfulEntries) {
        return current;
      }

      return {
        ...current,
        experienceEntries: serverExperienceEntries,
      };
    });
  }, [serverExperienceEntriesSignature]);

  useEffect(() => {
    setSavedVersions(serverSavedVersions);
  }, [serverSavedVersionsSignature]);

  useEffect(() => {
    setEarliestStartDateDraft(splitStoredDateValue(formData.earliestStartDate));
  }, [formData.earliestStartDate]);

  function scrollToSection(sectionName: string) {
    const sectionId = sectionIdByName[sectionName];
    if (!sectionId) {
      return;
    }

    const element = document.getElementById(sectionId);
    if (!element) {
      return;
    }

    element.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function updateField(field: keyof ProfileFormData, value: string) {
    setFormData((current) => ({ ...current, [field]: value }));
  }

  function updateEarliestStartDateDraft(patch: Partial<ReturnType<typeof splitStoredDateValue>>) {
    setEarliestStartDateDraft((current) => {
      const nextDraft = { ...current, ...patch };
      const nextValue = composeStoredDateValue(nextDraft.month, nextDraft.day, nextDraft.year);
      updateField("earliestStartDate", nextValue);

      if (nextValue) {
        void validateField("earliestStartDate", nextValue);
      }

      return nextDraft;
    });
  }

  function setFieldRef(field: ValidatedFieldName, node: HTMLElement | null) {
    inputRefs.current[field] = node;
  }

  function validateField(field: ValidatedFieldName, nextValue?: string) {
    const values = getRequiredFieldValues(formData, email);
    const fallbackValue =
      field === "gpa"
        ? formData.gpa
        : field === "preferredName"
          ? formData.preferredName
          : field === "noticePeriodCustom"
            ? formData.noticePeriodCustom
            : values[field];
    const error = validateFieldValue(field, nextValue ?? fallbackValue);

    setFieldErrors((current) => ({
      ...current,
      [field]: error ?? undefined,
    }));

    return error;
  }

  function validateRequiredFields() {
    const values = getRequiredFieldValues(formData, email);
    const nextErrors: Partial<Record<ValidatedFieldName, string>> = {};

    (Object.keys(values) as RequiredFieldName[]).forEach((field) => {
      const error = validateFieldValue(field, values[field]);
      if (error) {
        nextErrors[field] = error;
      }
    });

    if (formData.noticePeriod === "Other") {
      const noticePeriodCustomError = validateFieldValue("noticePeriodCustom", formData.noticePeriodCustom);

      if (noticePeriodCustomError) {
        nextErrors.noticePeriodCustom = noticePeriodCustomError;
      }
    }

    setFieldErrors(nextErrors);
    return nextErrors;
  }

  function focusFirstInvalidField(errors: Partial<Record<ValidatedFieldName, string>>) {
    const firstInvalidField = (Object.keys(errors) as ValidatedFieldName[])[0];
    const node = firstInvalidField ? inputRefs.current[firstInvalidField] : null;

    if (node && "focus" in node) {
      node.focus();
      node.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  function updateExperience(id: string, patch: Partial<ExperienceEntry>) {
    setFormData((current) => ({
      ...current,
      experienceEntries: current.experienceEntries.map((entry) =>
        entry.id === id ? { ...entry, ...patch } : entry,
      ),
    }));
  }

  function addExperience() {
    setFormData((current) => ({
      ...current,
      experienceEntries: [...current.experienceEntries, createExperienceEntry()],
    }));
  }

  function removeExperience(id: string) {
    setFormData((current) => ({
      ...current,
      experienceEntries: current.experienceEntries.filter((entry) => entry.id !== id),
    }));
  }

  function updateLanguageSelection(value: string[]) {
    const normalizedLanguages = normalizeLanguagesSelection(value);
    setFormData((current) => ({
      ...current,
      languages: normalizedLanguages,
      languageEntries: normalizeLanguageEntries(normalizedLanguages, current.languageEntries),
    }));
  }

  function updateLanguageEntry(language: string, proficiency: string) {
    setFormData((current) => ({
      ...current,
      languageEntries: current.languageEntries.map((entry) =>
        entry.language === language ? { ...entry, proficiency } : entry,
      ),
    }));
  }

  function updateCertification(id: string, patch: Partial<CertificationEntry>) {
    setFormData((current) => ({
      ...current,
      certificationEntries: current.certificationEntries.map((entry) =>
        entry.id === id ? { ...entry, ...patch } : entry,
      ),
    }));
  }

  function addCertification() {
    setFormData((current) => ({
      ...current,
      certificationEntries: [...current.certificationEntries, createCertificationEntry()],
    }));
  }

  function removeCertification(id: string) {
    setFormData((current) => ({
      ...current,
      certificationEntries: current.certificationEntries.filter((entry) => entry.id !== id),
    }));
  }

  function updateProject(id: string, patch: Partial<ProjectEntry>) {
    setFormData((current) => ({
      ...current,
      projectEntries: current.projectEntries.map((entry) =>
        entry.id === id ? { ...entry, ...patch } : entry,
      ),
    }));
  }

  function addProject() {
    setFormData((current) => ({
      ...current,
      projectEntries: [...current.projectEntries, createProjectEntry()],
    }));
  }

  function removeProject(id: string) {
    setFormData((current) => ({
      ...current,
      projectEntries: current.projectEntries.filter((entry) => entry.id !== id),
    }));
  }

  async function persistDocumentEntries(nextDocumentEntries: SupportingDocumentEntry[]) {
    setFormData((current) => ({ ...current, documentEntries: nextDocumentEntries }));
    await persistProfile({ ...formData, documentEntries: nextDocumentEntries });
  }

  async function handleDocumentUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);

    if (files.length === 0) {
      return;
    }

    if (documentCount + files.length > maxDocumentCount) {
      setDocumentMessage(`You can keep up to ${maxDocumentCount} uploaded files on Profile.`);
      event.target.value = "";
      return;
    }

    setIsUploadingDocument(true);
    setDocumentMessage(null);
    setExtractionMessage(null);

    let nextResumes = [...resumes];
    let nextDocumentEntries = [...formData.documentEntries];
    let nextProfileData = formData;
    let parsedResumeCount = 0;
    let extractedFieldCount = 0;
    let resumeParseNeedsReview = false;
    let skippedResumeParsingForFileType = false;
    let resumeBackendSaved = false;
    let resumeExtractionWarning: string | null = null;

    for (const file of files) {
      const filePath = `${userId}/documents/${Date.now()}-${crypto.randomUUID()}-${file.name}`;
      const uploadResult = await supabase.storage.from(bucket).upload(filePath, file, {
        contentType: file.type || "application/octet-stream",
        upsert: false,
      });

      if (uploadResult.error) {
        setDocumentMessage(getResumeUploadErrorMessage(uploadResult.error.message, bucket));
        setIsUploadingDocument(false);
        event.target.value = "";
        return;
      }

      const createdAt = new Date().toISOString();

      if (documentType === "Resume") {
        const insertResult = await supabase
          .from("resumes")
          .insert({
            user_id: userId,
            file_name: file.name,
            storage_bucket: bucket,
            storage_path: filePath,
            file_size_bytes: file.size,
            mime_type: file.type || "application/octet-stream",
            is_default: nextResumes.length === 0,
          })
          .select("id, file_name, storage_path, file_size_bytes, mime_type, is_default, created_at")
          .single();

        if (insertResult.error) {
          setDocumentMessage(insertResult.error.message);
          setIsUploadingDocument(false);
          event.target.value = "";
          return;
        }

        const resumeRow = insertResult.data as ResumeRow;
        nextResumes = [resumeRow, ...nextResumes];
        nextDocumentEntries = upsertDocumentEntry(nextDocumentEntries, {
          id: crypto.randomUUID(),
          documentType: "Resume",
          fileName: resumeRow.file_name,
          storagePath: resumeRow.storage_path,
          fileSizeBytes: resumeRow.file_size_bytes,
          mimeType: resumeRow.mime_type,
          createdAt: resumeRow.created_at,
          note: "",
          resumeId: resumeRow.id,
        });

        if (file.type === "application/pdf") {
          const parseResult = await parseResume(file);

          if (parseResult.error) {
            resumeParseNeedsReview = true;
            resumeExtractionWarning = parseResult.warning ?? resumeExtractionWarning;
          } else {
            resumeExtractionWarning = parseResult.warning ?? resumeExtractionWarning;

            if (parseResult.savedToBackend) {
              const extracted = parseResult.extracted ?? {};
              extractedFieldCount += countExtractedValues(extracted);
              nextProfileData = mergeExtracted(nextProfileData, extracted);
              parsedResumeCount += 1;
              resumeBackendSaved = true;
            }
          }
        } else {
          skippedResumeParsingForFileType = true;
        }
      } else {
        nextDocumentEntries = upsertDocumentEntry(nextDocumentEntries, {
          id: crypto.randomUUID(),
          documentType,
          fileName: file.name,
          storagePath: filePath,
          fileSizeBytes: file.size,
          mimeType: file.type || "application/octet-stream",
          createdAt,
          note: "",
        });
      }
    }

    setResumes(nextResumes);
    const mergedDocumentEntries = buildProfileDocumentEntries(nextResumes, nextDocumentEntries);
    const finalProfileData = {
      ...(documentType === "Resume" && !resumeBackendSaved ? formData : nextProfileData),
      documentEntries: mergedDocumentEntries,
    };
    setFormData(finalProfileData);

    try {
      if (documentType !== "Resume" || !resumeBackendSaved) {
        await persistProfile(finalProfileData);
      }
      setDocumentMessage(
        files.length === 1
          ? `${documentType} uploaded to your Profile documents.`
          : `${files.length} files were uploaded to your Profile documents.`,
      );

      if (documentType === "Resume") {
        if (parsedResumeCount > 0) {
          setExtractionMessage(
            resumeExtractionWarning
              ? `Resume uploaded and read successfully. JobPilot filled ${extractedFieldCount} likely profile values, kept existing answers in place, and left uncertain fields blank for manual review. ${resumeExtractionWarning}`
              : `Resume uploaded and read successfully. JobPilot filled ${extractedFieldCount} likely profile values, kept existing answers in place, and left uncertain fields blank for manual review.`,
          );
        } else if (resumeExtractionWarning) {
          setExtractionMessage(resumeExtractionWarning);
        } else if (skippedResumeParsingForFileType) {
          setExtractionMessage(
            "Resume uploaded. Automatic profile extraction currently runs for PDF resumes only, so this file was saved without auto-fill.",
          );
        } else if (resumeParseNeedsReview) {
          setExtractionMessage(
            "Resume uploaded. JobPilot could not confidently structure this resume, so existing profile values were preserved and uncertain fields were left blank.",
          );
        }

        router.refresh();
      }
    } catch (error) {
      setDocumentMessage(error instanceof Error ? error.message : "Document metadata could not be saved.");
    }

    setIsUploadingDocument(false);
    event.target.value = "";
  }

  async function handleDocumentDelete(document: SupportingDocumentEntry) {
    setDocumentMessage(null);

    const storageResult = await supabase.storage.from(bucket).remove([document.storagePath]);

    if (storageResult.error) {
      setDocumentMessage(storageResult.error.message);
      return;
    }

    setDocumentPreviewUrls((current) => {
      const next = { ...current };
      delete next[document.id];
      return next;
    });
    setRenamingDocumentId((current) => (current === document.id ? null : current));

    let nextResumes = resumes;
    let nextDocumentEntries = formData.documentEntries.filter((entry) => entry.id !== document.id);

    if (document.resumeId) {
      const deleteResult = await supabase.from("resumes").delete().eq("id", document.resumeId);

      if (deleteResult.error) {
        setDocumentMessage(deleteResult.error.message);
        return;
      }

      nextResumes = resumes.filter((resume) => resume.id !== document.resumeId);

      if (resumes.find((resume) => resume.id === document.resumeId)?.is_default && nextResumes.length > 0) {
        const [nextDefaultResume, ...remainingResumes] = nextResumes;
        const promoteResult = await supabase
          .from("resumes")
          .update({ is_default: true })
          .eq("id", nextDefaultResume.id);

        if (promoteResult.error) {
          setDocumentMessage(promoteResult.error.message);
          return;
        }

        nextResumes = [{ ...nextDefaultResume, is_default: true }, ...remainingResumes];
      }

      nextDocumentEntries = nextDocumentEntries.filter((entry) => entry.resumeId !== document.resumeId);
      setResumes(nextResumes);
    }

    const mergedDocumentEntries = buildProfileDocumentEntries(nextResumes, nextDocumentEntries);

    try {
      await persistDocumentEntries(mergedDocumentEntries);
      setDocumentMessage(`${document.fileName} was removed from Profile documents.`);
    } catch (error) {
      setDocumentMessage(error instanceof Error ? error.message : "Document changes could not be saved.");
    }
  }

  async function ensureDocumentPreviewUrl(document: SupportingDocumentEntry) {
    if (documentPreviewUrls[document.id]) {
      return documentPreviewUrls[document.id]!;
    }

    setLoadingPreviewDocumentId(document.id);
    const signedUrlResult = await supabase.storage.from(bucket).createSignedUrl(document.storagePath, 60 * 60);
    setLoadingPreviewDocumentId((current) => (current === document.id ? null : current));

    if (signedUrlResult.error || !signedUrlResult.data?.signedUrl) {
      throw new Error(signedUrlResult.error?.message ?? "Preview link could not be created.");
    }

    setDocumentPreviewUrls((current) => ({
      ...current,
      [document.id]: signedUrlResult.data.signedUrl,
    }));

    return signedUrlResult.data.signedUrl;
  }

  async function handleDocumentToggle(document: SupportingDocumentEntry) {
    if (expandedDocumentId === document.id) {
      setExpandedDocumentId(null);
      setRenamingDocumentId((current) => (current === document.id ? null : current));
      return;
    }

    setExpandedDocumentId(document.id);

    try {
      await ensureDocumentPreviewUrl(document);
    } catch (error) {
      setDocumentMessage(error instanceof Error ? error.message : "Preview could not be loaded.");
    }
  }

  function startRenamingDocument(document: SupportingDocumentEntry) {
    setRenamingDocumentId(document.id);
    setRenameDraft(getFileNameWithoutExtension(document.fileName));
    setExpandedDocumentId(document.id);
    void ensureDocumentPreviewUrl(document).catch((error) => {
      setDocumentMessage(error instanceof Error ? error.message : "Preview could not be loaded.");
    });
  }

  function updateDocumentFileName(documentId: string, fileName: string) {
    setFormData((current) => ({
      ...current,
      documentEntries: current.documentEntries.map((entry) =>
        entry.id === documentId ? { ...entry, fileName } : entry,
      ),
    }));
  }

  async function handleDocumentRenameSave(document: SupportingDocumentEntry) {
    const nextFileName = buildRenamedFileName(document.fileName, renameDraft);

    if (!nextFileName) {
      setDocumentMessage("Enter a valid file name with fewer than 120 characters.");
      return;
    }

    setDocumentMessage(null);

    try {
      if (document.resumeId) {
        const updateResult = await supabase.from("resumes").update({ file_name: nextFileName }).eq("id", document.resumeId);

        if (updateResult.error) {
          throw new Error(updateResult.error.message);
        }

        const nextResumes = resumes.map((resume) =>
          resume.id === document.resumeId ? { ...resume, file_name: nextFileName } : resume,
        );
        setResumes(nextResumes);

        const nextDocumentEntries = buildProfileDocumentEntries(
          nextResumes,
          formData.documentEntries.map((entry) =>
            entry.id === document.id ? { ...entry, fileName: nextFileName } : entry,
          ),
        );

        await persistDocumentEntries(nextDocumentEntries);
      } else {
        const nextDocumentEntries = formData.documentEntries.map((entry) =>
          entry.id === document.id ? { ...entry, fileName: nextFileName } : entry,
        );

        await persistDocumentEntries(nextDocumentEntries);
      }

      updateDocumentFileName(document.id, nextFileName);
      setRenamingDocumentId(null);
      setRenameDraft("");
      setDocumentMessage("File name updated.");
    } catch (error) {
      setDocumentMessage(error instanceof Error ? error.message : "File name could not be updated.");
    }
  }

  function updateDocumentNote(documentId: string, note: string) {
    setFormData((current) => ({
      ...current,
      documentEntries: current.documentEntries.map((entry) =>
        entry.id === documentId ? { ...entry, note } : entry,
      ),
    }));
  }

  async function handleDocumentNoteSave(documentId: string) {
    setDocumentMessage(null);

    try {
      await persistDocumentEntries(formData.documentEntries);
      setExpandedDocumentId(documentId);
      setDocumentMessage("Document note saved.");
    } catch (error) {
      setDocumentMessage(error instanceof Error ? error.message : "Document note could not be saved.");
    }
  }

  async function persistProfile(data: ProfileFormData, versionsOverride: SavedProfileVersion[] = savedVersions) {
    const applicationProfile: ApplicationProfileDetails = {
      legalFirstName: data.legalFirstName,
      middleName: data.middleName,
      legalLastName: data.legalLastName,
      preferredName: data.preferredName,
      phoneCountryCode: data.phoneCountryCode,
      phoneType: data.phoneType,
      phoneNumber: composePhoneNumber(data),
      addressLine1: data.addressLine1,
      addressLine2: data.addressLine2,
      city: data.city,
      state: data.state,
      county: data.county,
      postalCode: data.postalCode,
      currentLocation: composeLegacyLocation(data),
      countryRegion: data.countryRegion,
      linkedinUrl: data.linkedinUrl,
      portfolioUrl: data.portfolioUrl,
      githubUrl: data.githubUrl,
      school: data.school,
      degreeLevel: data.degreeLevel,
      minor: data.minor,
      gpa: data.gpa,
      educationStartMonth: data.educationStartMonth,
      educationStartYear: data.educationStartYear,
      graduationMonth: data.graduationMonth,
      graduationYear: data.graduationYear,
      relevantCoursework: data.relevantCoursework,
      transcriptAvailable: data.transcriptAvailable,
      workAuthorization: composeLegacyWorkEligibility(data) ?? "",
      authorizedToWorkInUs: data.authorizedToWorkInUs,
      requiresSponsorship: data.requiresSponsorship,
      applicationGoal: data.opportunityType,
      opportunityType: data.opportunityType,
      workStyle: data.workStyle,
      earliestStartDate: data.earliestStartDate,
      targetCompensationStart: data.targetCompensationStart,
      targetCompensationUnit: data.targetCompensationUnit,
      targetCompensationTop: data.targetCompensationTop,
      availabilityType: data.availabilityType,
      availableSeasons: data.availableSeasons,
      availableHoursPerWeek: data.availableHoursPerWeek,
      willingToRelocate: data.willingToRelocate,
      willingToTravel: data.willingToTravel,
      noticePeriod: data.noticePeriod,
      noticePeriodCustom: data.noticePeriodCustom,
      preferredJobMarkets: data.preferredJobMarkets,
      preferredState: data.preferredState,
      preferredCity: data.preferredCity,
      gender: data.gender,
      ethnicityRace: data.ethnicityRace,
      veteranStatus: data.veteranStatus,
      disabilityStatus: data.disabilityStatus,
      automaticallyGenerateAnswers: data.automaticallyGenerateAnswers,
      automaticallyGenerateCoverLetter: data.automaticallyGenerateCoverLetter,
      languages: normalizeLanguagesSelection(data.languages),
      languageEntries: data.languageEntries,
      roleAreas: data.roleAreas,
      projectEntries: data.projectEntries,
      experienceEntries: data.experienceEntries,
      certificationEntries: data.certificationEntries,
      documentEntries: data.documentEntries,
      certifications: composeLegacyCertifications(data.certificationEntries),
      referencesNote: data.referencesNote,
      professionalSummary: data.professionalSummary,
      savedVersions: versionsOverride,
    };

    const { error: profileError } = await supabase.from("profiles").upsert(
      {
        id: userId,
        email,
        full_name: composeFullName(data),
        major: data.major || null,
        graduation_date: toGraduationDate(data),
        visa_sponsorship_preference: composeLegacyWorkEligibility(data),
        onboarding_completed: true,
        application_profile: applicationProfile,
      },
      { onConflict: "id" },
    );

    if (profileError) {
      throw new Error(
        profileError.message.includes("application_profile")
          ? "Profile could not save the new application fields. Apply the latest database migration, then try again."
          : profileError.message,
      );
    }

    const { error: preferencesError } = await supabase.from("user_preferences").upsert(
      {
        user_id: userId,
        skills: parseList(data.skills),
        preferred_roles: data.roleAreas,
        preferred_locations: composePreferredLocation(data)
          ? [composePreferredLocation(data)]
          : [],
      },
      { onConflict: "user_id" },
    );

    if (preferencesError) {
      throw new Error(preferencesError.message);
    }
  }

  async function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    if (documentCount >= maxDocumentCount) {
      setMessage(`You can keep up to ${maxDocumentCount} uploaded files on Profile.`);
      return;
    }

    if (file.type !== "application/pdf") {
      setMessage("Only PDF resumes are supported for now.");
      return;
    }

    setIsUploading(true);
    setMessage(null);
    setExtractionMessage(null);

    const profileResult = await supabase.from("profiles").upsert(
      {
        id: userId,
        email,
      },
      { onConflict: "id" },
    );

    if (profileResult.error) {
      setMessage(profileResult.error.message);
      setIsUploading(false);
      return;
    }

    const filePath = `${userId}/${Date.now()}-${file.name}`;
    const uploadResult = await supabase.storage.from(bucket).upload(filePath, file, {
      contentType: file.type,
      upsert: false,
    });

    if (uploadResult.error) {
      setMessage(getResumeUploadErrorMessage(uploadResult.error.message, bucket));
      setIsUploading(false);
      return;
    }

    const defaultResult = await supabase.from("resumes").update({ is_default: false }).eq("user_id", userId);

    if (defaultResult.error) {
      setMessage(defaultResult.error.message);
      setIsUploading(false);
      return;
    }

    const insertResult = await supabase
      .from("resumes")
      .insert({
        user_id: userId,
        file_name: file.name,
        storage_bucket: bucket,
        storage_path: filePath,
        file_size_bytes: file.size,
        mime_type: file.type,
        is_default: true,
      })
      .select("id, file_name, storage_path, file_size_bytes, mime_type, is_default, created_at")
      .single();

    if (insertResult.error) {
      setMessage(insertResult.error.message);
      setIsUploading(false);
      return;
    }

    setResumes((current) => [
      insertResult.data as ResumeRow,
      ...current.map((resume) => ({ ...resume, is_default: false })),
    ]);
    const nextResumeRow = insertResult.data as ResumeRow;
    const nextDocumentEntries = buildProfileDocumentEntries(
      [nextResumeRow, ...resumes.map((resume) => ({ ...resume, is_default: false }))],
      upsertDocumentEntry(formData.documentEntries, {
        id: crypto.randomUUID(),
        documentType: "Resume",
        fileName: nextResumeRow.file_name,
        storagePath: nextResumeRow.storage_path,
        fileSizeBytes: nextResumeRow.file_size_bytes,
        mimeType: nextResumeRow.mime_type,
        createdAt: nextResumeRow.created_at,
        note: "",
        resumeId: nextResumeRow.id,
      }),
    );
    setFormData((current) => ({ ...current, documentEntries: nextDocumentEntries }));
    setMessage("Default resume saved to Profile.");

    const parseResult = await parseResume(file);

    if (parseResult.error) {
      try {
        await persistProfile({ ...formData, documentEntries: nextDocumentEntries });
      } catch {
        // Keep the uploaded resume visible in local state even if document metadata save needs later attention.
      }
      setExtractionMessage(
        "Resume saved. JobPilot could not confidently read profile fields from this PDF, so the fields remain editable for manual review.",
      );
      setIsUploading(false);
      event.target.value = "";
      return;
    }

    const extracted = parseResult.extracted ?? {};
    const extractedCount = countExtractedValues(extracted);
    const nextData = mergeExtracted(formData, extracted);
    setFormData(nextData);

    try {
      await persistProfile({ ...nextData, documentEntries: nextDocumentEntries });
      setExtractionMessage(
        extractedCount > 0
          ? `Resume saved. JobPilot filled ${extractedCount} likely values and saved them as editable draft profile data.`
          : "Resume saved. JobPilot did not find confident profile values, so you can fill the remaining fields manually.",
      );
    } catch (error) {
      setExtractionMessage(
        error instanceof Error
          ? `Resume saved and fields were filled on this page, but profile save needs attention: ${error.message}`
          : "Resume saved and fields were filled on this page, but profile save needs attention.",
      );
    }

    setIsUploading(false);
    event.target.value = "";
  }

  async function handleSaveProgress() {
    setIsSaving(true);
    setMessage(null);

    try {
      await persistProfile(formData);
      setMessage("Progress saved. You can keep refining this profile whenever you're ready.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Profile could not be saved.");
    }

    setIsSaving(false);
  }

  async function handleSaveCompleteProfile() {
    if (!profileReadyForApplications) {
      return;
    }

    setIsSaving(true);
    setMessage(null);

    const nextErrors = validateRequiredFields();

    if (Object.keys(nextErrors).length > 0) {
      setMessage("Please fix the required fields highlighted below.");
      focusFirstInvalidField(nextErrors);
      setIsSaving(false);
      return;
    }

    const versionName = getNextProfileVersionName(savedVersions);
    const nextVersions = [
      ...savedVersions,
      {
        id: crypto.randomUUID(),
        name: versionName,
        savedAt: new Date().toISOString(),
        kind: "complete" as const,
        snapshot: createProfileVersionSnapshot(formData),
      },
    ];

    try {
      await persistProfile(formData, nextVersions);
      setSavedVersions(nextVersions);
      setMessage(`${versionName} saved as a complete profile version.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Complete profile version could not be saved.");
    }

    setIsSaving(false);
  }

  async function handleApplySavedVersion(version: SavedProfileVersion) {
    const shouldApply = window.confirm(
      `Apply ${version.name} to your current profile? This will overwrite the fields currently on this page.`,
    );

    if (!shouldApply) {
      return;
    }

    const nextData = restoreProfileVersionSnapshot(version.snapshot, formData);
    setIsSaving(true);
    setMessage(null);

    try {
      await persistProfile(nextData, savedVersions);
      setFormData(nextData);
      setFieldErrors({});
      setPreviewingVersionId(null);
      setMessage(`${version.name} is now applied to your current profile.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Saved profile version could not be applied.");
    }

    setIsSaving(false);
  }

  function startRenamingSavedVersion(version: SavedProfileVersion) {
    setRenamingVersionId(version.id);
    setVersionNameDraft(version.name);
    setMessage(null);
  }

  async function handleSaveSavedVersionName(versionId: string) {
    const nextName = versionNameDraft.trim().replace(/\s+/g, " ");

    if (!nextName) {
      setMessage("Version name cannot be empty.");
      return;
    }

    if (nextName.length > 80) {
      setMessage("Version name is too long.");
      return;
    }

    const nextVersions = savedVersions.map((version) =>
      version.id === versionId ? { ...version, name: nextName } : version,
    );

    setIsSaving(true);
    setMessage(null);

    try {
      await persistProfile(formData, nextVersions);
      setSavedVersions(nextVersions);
      setRenamingVersionId(null);
      setVersionNameDraft("");
      setMessage("Saved profile version renamed.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Saved profile version could not be renamed.");
    }

    setIsSaving(false);
  }

  async function handleDeleteSavedVersion(version: SavedProfileVersion) {
    const shouldDelete = window.confirm(`Delete ${version.name}? This will remove only the saved version snapshot.`);

    if (!shouldDelete) {
      return;
    }

    const nextVersions = savedVersions.filter((savedVersion) => savedVersion.id !== version.id);
    setIsSaving(true);
    setMessage(null);

    try {
      await persistProfile(formData, nextVersions);
      setSavedVersions(nextVersions);
      if (renamingVersionId === version.id) {
        setRenamingVersionId(null);
        setVersionNameDraft("");
      }
      if (previewingVersionId === version.id) {
        setPreviewingVersionId(null);
      }
      setMessage("Saved profile version deleted.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Saved profile version could not be deleted.");
    }

    setIsSaving(false);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await handleSaveProgress();
  }

  async function handleClearProfile() {
    setIsClearingProfile(true);
    setMessage(null);
    setExtractionMessage(null);
    setDocumentMessage(null);

    try {
      const response = await fetch("/api/profile/clear", {
        method: "POST",
      });
      const payload = (await response.json()) as ClearProfileResponse;

      if (!response.ok || !payload.success) {
        throw new Error(payload.error ?? "Profile could not be cleared.");
      }

      setFormData(createEmptyProfileFormData());
      setResumes([]);
      setExpandedDocumentId(null);
      setDocumentPreviewUrls({});
      setRenamingDocumentId(null);
      setRenameDraft("");
      setSavedVersions([]);
      setPreviewingVersionId(null);
      setRenamingVersionId(null);
      setVersionNameDraft("");
      setFieldErrors({});
      setDocumentType("Resume");
      setIsConfirmingClear(false);
      setMessage("Profile cleared. Your account is still active.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Profile could not be cleared.");
    }

    setIsClearingProfile(false);
  }

  return (
    <form className="space-y-6 sm:space-y-7" onSubmit={handleSubmit}>
      <section className="rounded-[2rem] border border-line/80 bg-white/95 p-5 shadow-[0_12px_36px_rgba(15,23,42,0.06)] sm:p-6">
        <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr] xl:items-start">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] ${
                  profileReadyForApplications
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-amber-100 text-amber-700"
                }`}
              >
                {profileReadyForApplications ? "Profile ready" : "Needs attention"}
              </span>
              <span className="text-sm font-semibold text-slate-600">
                {completedRequiredItems} of {totalRequiredItems} required items complete
              </span>
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-semibold text-ink sm:text-2xl">
                {profileReadyForApplications
                  ? "Your profile is ready for applications."
                  : `${missingRequiredItems.length} required item${missingRequiredItems.length === 1 ? "" : "s"} still need review before you apply.`}
              </h2>
              <p className="max-w-2xl text-sm leading-6 text-slate-600">
                Use this summary as your review checkpoint. It mirrors the required answers JobPilot needs before your profile feels application-ready.
              </p>
            </div>
            <div className="rounded-3xl border border-line bg-slate-50/80 p-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Completion progress</p>
                  <p className="mt-2 text-3xl font-semibold text-ink">{completionPercentage}%</p>
                </div>
                <p className="max-w-sm text-sm text-slate-600">
                  {profileReadyForApplications
                    ? "Required contact, education, and application preference fields are in place."
                    : "Finish the highlighted sections below, then save again to mark this profile ready."}
                </p>
              </div>
              <div className="mt-4 h-3 overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full transition-all ${
                    profileReadyForApplications ? "bg-emerald-500" : "bg-amber-500"
                  }`}
                  style={{ width: `${completionPercentage}%` }}
                />
              </div>
            </div>
          </div>
          <div className="grid gap-4">
            <div className="rounded-3xl border border-line bg-slate-50/80 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Section checklist</p>
              <div className="mt-3 space-y-3">
                {profileReadyForApplications ? (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                    All required sections are complete. You can still refine optional details whenever you want.
                  </div>
                ) : (
                  <>
                    <p className="text-sm text-slate-600">
                      Missing sections: {incompleteSections.join(", ")}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {incompleteSections.map((section) => (
                        <button
                          key={section}
                          type="button"
                          onClick={() => scrollToSection(section)}
                          className="rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-slate-700 transition hover:border-accent/40 hover:text-ink"
                        >
                          Go to {section}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {missingRequiredItems.slice(0, 6).map((item) => (
                        <button
                          key={item.field}
                          type="button"
                          onClick={() => scrollToSection(item.section)}
                          className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700"
                        >
                          {item.label}
                        </button>
                      ))}
                      {missingRequiredItems.length > 6 ? (
                        <span className="rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-slate-600">
                          +{missingRequiredItems.length - 6} more
                        </span>
                      ) : null}
                    </div>
                  </>
                )}
              </div>
            </div>
            <div className="rounded-3xl border border-line bg-slate-50/80 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Document readiness</p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-ink">
                  {documentCount} / {maxDocumentCount} files
                </span>
                <span className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-ink">
                  {defaultResume ? "Default resume set" : "No default resume"}
                </span>
              </div>
              <p className="mt-3 text-sm text-slate-600">
                Use the Documents section below to manage your default resume and any supporting files in one place.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className={sectionClass}>
        <SectionHeader
          title="Saved profile versions"
          description="Keep complete profile snapshots here so you can restore a polished version later without rebuilding it from scratch."
        />
        <div className="mt-5 space-y-3">
          {savedVersions.length === 0 ? (
            <div className={emptyStateClass}>
              No saved profile versions yet. Once your profile reaches 100% completion, use <span className="font-semibold text-ink">Save complete profile</span> to store a reusable snapshot here.
            </div>
          ) : (
            savedVersions
              .slice()
              .sort((left, right) => new Date(right.savedAt).getTime() - new Date(left.savedAt).getTime())
              .map((version) => {
                const isRenaming = renamingVersionId === version.id;
                const isPreviewing = previewingVersionId === version.id;
                const preview = getSavedVersionPreviewData(version.snapshot);

                return (
                  <div
                    key={version.id}
                    className="space-y-4 rounded-3xl border border-line bg-slate-50/80 p-4"
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="space-y-1">
                        {isRenaming ? (
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                            <input
                              className={`${inputClass} sm:max-w-sm`}
                              value={versionNameDraft}
                              onChange={(event) => setVersionNameDraft(event.target.value)}
                              placeholder="Enter version name"
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => handleSaveSavedVersionName(version.id)}
                                className={secondaryButtonClass}
                              >
                                Save name
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingVersionId(null);
                                  setVersionNameDraft("");
                                }}
                                className={secondaryButtonClass}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-3">
                            <p className="text-base font-semibold text-ink">{version.name}</p>
                            <span className={subtleTagClass}>
                              Saved {formatDateTime(version.savedAt)}
                            </span>
                          </div>
                        )}
                        <p className="text-sm text-slate-600">
                          Recover this snapshot to overwrite the current profile fields while keeping your account and uploaded documents intact.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2 lg:flex-nowrap lg:justify-end">
                        <button
                          type="button"
                          onClick={() => setPreviewingVersionId((current) => (current === version.id ? null : version.id))}
                          className={secondaryButtonClass}
                        >
                          {isPreviewing ? "Hide preview" : "Preview"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApplySavedVersion(version)}
                          className={secondaryButtonClass}
                        >
                          Recover
                        </button>
                        <button
                          type="button"
                          onClick={() => startRenamingSavedVersion(version)}
                          className={secondaryButtonClass}
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSavedVersion(version)}
                          className={dangerGhostButtonClass}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                    {isPreviewing ? (
                      <div className="rounded-3xl border border-line bg-white/90 p-4">
                        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                          <div className="space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Basic info</p>
                            <p className="text-sm font-semibold text-ink">{preview.fullName || "No saved name"}</p>
                            <p className="text-sm text-slate-600">{preview.cityState || "No saved city or state"}</p>
                          </div>
                          <div className="space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Education</p>
                            <p className="text-sm font-semibold text-ink">{preview.education || "No saved education details"}</p>
                          </div>
                          <div className="space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Completion</p>
                            <p className="text-sm font-semibold text-ink">{version.kind === "complete" ? "Complete snapshot" : "Progress snapshot"}</p>
                            <p className="text-sm text-slate-600">Saved {formatDateTime(version.savedAt)}</p>
                          </div>
                          <div className="space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Work history</p>
                            <p className="text-sm font-semibold text-ink">
                              {preview.experience.length} saved {preview.experience.length === 1 ? "entry" : "entries"}
                            </p>
                            <p className="text-sm text-slate-600">
                              {preview.experience
                                .slice(0, 2)
                                .map((entry) => [entry.jobTitle, entry.company].filter(Boolean).join(" at "))
                                .filter(Boolean)
                                .join(" • ") || "No saved work history"}
                            </p>
                          </div>
                          <div className="space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Projects and targeting</p>
                            <p className="text-sm font-semibold text-ink">
                              {preview.projects.length} saved {preview.projects.length === 1 ? "project" : "projects"}
                            </p>
                            <p className="text-sm text-slate-600">
                              {preview.roleAreas.length > 0 ? preview.roleAreas.join(", ") : "No saved role areas"}
                            </p>
                            <p className="text-sm text-slate-600">
                              {preview.skills.slice(0, 6).join(", ") || "No saved core skills"}
                            </p>
                          </div>
                          <div className="space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Links and documents</p>
                            <p className="text-sm font-semibold text-ink">
                              {[preview.linkedinUrl, preview.portfolioUrl, preview.githubUrl].filter(Boolean).length} saved professional links
                            </p>
                            <p className="text-sm text-slate-600">
                              {preview.defaultResumeSnapshot
                                ? `Default resume: ${preview.defaultResumeSnapshot.fileName}`
                                : preview.documents.length > 0
                                  ? `${preview.documents.length} saved document references`
                                  : "No saved document snapshot"}
                            </p>
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })
          )}
        </div>
      </section>

      <section id="profile-documents" className={sectionClass}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <SectionHeader
            title="Documents"
            description="Manage resumes, cover letters, and transcripts in one place. Add a short note so you can tell tailored files apart later."
          />
          <div className="grid gap-3 sm:grid-cols-[12rem_auto]">
            <SelectField
              label="Document type"
              value={documentType}
              options={[...documentTypeOptions]}
              placeholder="Select type"
              onChange={(value) => setDocumentType(value as (typeof documentTypeOptions)[number])}
            />
            <div className="space-y-2">
              <span className="block text-sm font-semibold text-ink">Upload files</span>
              <label
                className={`inline-flex cursor-pointer items-center justify-center rounded-2xl px-5 py-3 text-sm font-semibold transition ${
                  isUploadingDocument || documentCount >= maxDocumentCount
                    ? "bg-slate-200 text-slate-500"
                    : "bg-slate-950 text-white hover:bg-slate-800"
                }`}
              >
                {isUploadingDocument ? "Uploading..." : `Upload ${documentType}`}
                <input
                  type="file"
                  multiple
                  accept=".pdf,.doc,.docx"
                  className="hidden"
                  onChange={handleDocumentUpload}
                  disabled={isUploadingDocument || documentCount >= maxDocumentCount}
                />
              </label>
            </div>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3 text-sm text-slate-600">
          <span className="rounded-full border border-line bg-slate-50 px-3 py-1 font-semibold text-ink">
            {documentCount} of {maxDocumentCount} files uploaded
          </span>
          <span>Supported categories: Resume, Cover letter, Transcript, Other.</span>
        </div>
        <div className="mt-4 space-y-3">
          {extractionMessage ? <InlineMessage tone="info">{extractionMessage}</InlineMessage> : null}
          {documentMessage ? <InlineMessage tone="neutral">{documentMessage}</InlineMessage> : null}
        </div>
        <div className="mt-5 space-y-4">
          {formData.documentEntries.length === 0 ? (
            <div className={emptyStateClass}>
              No documents uploaded yet. Start with a resume, then add cover letters or transcripts as needed.
            </div>
          ) : (
            formData.documentEntries.map((document) => {
              const isExpanded = expandedDocumentId === document.id;
              const isDefaultResume = document.resumeId
                ? resumes.find((resume) => resume.id === document.resumeId)?.is_default
                : false;

              return (
                <div key={document.id} className="rounded-3xl border border-line bg-slate-50/80 p-5">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="max-w-full truncate text-base font-semibold text-ink lg:max-w-[32rem]">
                          {document.fileName}
                        </h3>
                        <span className={subtleTagClass}>{document.documentType}</span>
                        {isDefaultResume ? (
                          <span className="rounded-full bg-cyan-100 px-3 py-1 text-xs font-semibold text-cyan-700">
                            Default resume
                          </span>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap gap-2 text-xs text-slate-500">
                        <span className={subtleTagClass}>Uploaded {formatDate(document.createdAt)}</span>
                        <span className={subtleTagClass}>{document.mimeType || "Unknown type"}</span>
                        <span className={subtleTagClass}>{formatFileSize(document.fileSizeBytes)}</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 lg:justify-end">
                      <button
                        type="button"
                        onClick={() => handleDocumentToggle(document)}
                        className={secondaryButtonClass}
                      >
                        {isExpanded ? "Hide details" : "View details"}
                      </button>
                      <button
                        type="button"
                        onClick={() => startRenamingDocument(document)}
                        className={secondaryButtonClass}
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDocumentDelete(document)}
                        className={dangerGhostButtonClass}
                      >
                        Delete file
                      </button>
                    </div>
                  </div>
                  {isExpanded ? (
                    <div className="mt-4 space-y-4 border-t border-line pt-4">
                      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
                        <div className="space-y-3 rounded-3xl border border-line bg-white p-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <p className="text-sm font-semibold text-ink">Preview</p>
                              <p className="text-xs text-slate-500">
                                {getDocumentPreviewKind(document) === "pdf"
                                  ? "PDF preview"
                                  : getDocumentPreviewKind(document) === "image"
                                    ? "Image preview"
                                    : "Preview is not supported for this file type."}
                              </p>
                            </div>
                            {documentPreviewUrls[document.id] ? (
                              <a
                                href={documentPreviewUrls[document.id]}
                                target="_blank"
                                rel="noreferrer"
                                className={secondaryButtonClass}
                              >
                                Open file
                              </a>
                            ) : null}
                          </div>
                          {loadingPreviewDocumentId === document.id ? (
                            <div className="rounded-2xl border border-dashed border-line bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
                              Loading preview...
                            </div>
                          ) : getDocumentPreviewKind(document) === "pdf" && documentPreviewUrls[document.id] ? (
                            <iframe
                              src={documentPreviewUrls[document.id]}
                              title={`${document.fileName} preview`}
                              className="h-[24rem] w-full rounded-2xl border border-line bg-slate-50"
                            />
                          ) : getDocumentPreviewKind(document) === "image" && documentPreviewUrls[document.id] ? (
                            <img
                              src={documentPreviewUrls[document.id]}
                              alt={document.fileName}
                              className="max-h-[24rem] w-full rounded-2xl border border-line bg-slate-50 object-contain"
                            />
                          ) : (
                            <div className="space-y-3 rounded-2xl border border-dashed border-line bg-slate-50 p-4 text-sm text-slate-600">
                              <p>Preview is not supported for this file type in the page.</p>
                              <p>Use Open file to view the uploaded document in a new tab.</p>
                            </div>
                          )}
                        </div>
                        <div className="space-y-4">
                          <div className="rounded-3xl border border-line bg-white p-4">
                            <div className="space-y-3">
                              <Field label="Display name">
                                <div className="space-y-3">
                                  <input
                                    className={inputClass}
                                    value={renamingDocumentId === document.id ? renameDraft : document.fileName}
                                    onChange={(event) => setRenameDraft(event.target.value)}
                                    disabled={renamingDocumentId !== document.id}
                                    placeholder="Enter document name"
                                  />
                                  <div className="flex flex-wrap gap-2">
                                    {renamingDocumentId === document.id ? (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => handleDocumentRenameSave(document)}
                                          className="rounded-2xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
                                        >
                                          Save name
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setRenamingDocumentId(null);
                                            setRenameDraft("");
                                          }}
                                          className={secondaryButtonClass}
                                        >
                                          Cancel
                                        </button>
                                      </>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => startRenamingDocument(document)}
                                        className={secondaryButtonClass}
                                      >
                                        Edit name
                                      </button>
                                    )}
                                  </div>
                                  <p className="text-xs text-slate-500">
                                    The file extension stays the same. Renaming updates document metadata only.
                                  </p>
                                </div>
                              </Field>
                              <Field label="Note / remark">
                                <textarea
                                  className={`${inputClass} min-h-28 resize-y`}
                                  value={document.note ?? ""}
                                  onChange={(event) => updateDocumentNote(document.id, event.target.value)}
                                  placeholder="Add a short note for this file"
                                />
                              </Field>
                            </div>
                          </div>
                          <div className="flex items-end justify-end">
                            <button
                              type="button"
                              onClick={() => handleDocumentNoteSave(document.id)}
                              className="rounded-2xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
                            >
                              Save note
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </section>

      <section id="profile-basic-information" className={sectionClass}>
        <SectionHeader
          title="Basic information"
          description="Contact details commonly requested on applications. Review anything extracted before applying."
        />
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Field label="Legal first name" error={fieldErrors.legalFirstName}>
            <input
              ref={(node) => setFieldRef("legalFirstName", node)}
              className={`${inputClass} ${fieldErrors.legalFirstName ? "border-red-500 focus:border-red-500 focus:ring-red-100" : ""}`}
              value={formData.legalFirstName}
              onChange={(event) => updateField("legalFirstName", event.target.value)}
              onBlur={() => validateField("legalFirstName")}
              placeholder="Enter legal first name"
            />
          </Field>
          <Field label="Middle name">
            <input
              className={inputClass}
              value={formData.middleName}
              onChange={(event) => updateField("middleName", event.target.value)}
              placeholder="Enter middle name"
            />
          </Field>
          <Field label="Legal last name" error={fieldErrors.legalLastName}>
            <input
              ref={(node) => setFieldRef("legalLastName", node)}
              className={`${inputClass} ${fieldErrors.legalLastName ? "border-red-500 focus:border-red-500 focus:ring-red-100" : ""}`}
              value={formData.legalLastName}
              onChange={(event) => updateField("legalLastName", event.target.value)}
              onBlur={() => validateField("legalLastName")}
              placeholder="Enter legal last name"
            />
          </Field>
          <Field label="Preferred name" error={fieldErrors.preferredName}>
            <input
              ref={(node) => setFieldRef("preferredName", node)}
              className={`${inputClass} ${fieldErrors.preferredName ? "border-red-500 focus:border-red-500 focus:ring-red-100" : ""}`}
              value={formData.preferredName}
              onChange={(event) => updateField("preferredName", event.target.value)}
              onBlur={() => validateField("preferredName")}
              placeholder="Enter preferred name"
            />
          </Field>
          <Field label="Email" error={fieldErrors.email}>
            <input
              ref={(node) => setFieldRef("email", node)}
              className={`${inputClass} ${fieldErrors.email ? "border-red-500 focus:border-red-500 focus:ring-red-100" : ""}`}
              value={email}
              disabled
            />
          </Field>
          <div className="grid gap-3 md:col-span-2 md:grid-cols-[8rem_10rem_minmax(0,1fr)]">
            <SelectField
              label="Calling code"
              value={formData.phoneCountryCode}
              options={phoneCallingCodeOptions}
              placeholder="Select code"
              onChange={(value) => updateField("phoneCountryCode", value)}
              onBlur={() => validateField("phoneCountryCode")}
              error={fieldErrors.phoneCountryCode}
              inputRef={(node) => setFieldRef("phoneCountryCode", node)}
            />
            <SelectField
              label="Phone type"
              value={formData.phoneType}
              options={phoneTypeOptions}
              placeholder="Select type"
              onChange={(value) => updateField("phoneType", value)}
              onBlur={() => validateField("phoneType")}
              error={fieldErrors.phoneType}
              inputRef={(node) => setFieldRef("phoneType", node)}
            />
            <Field label="Phone number" error={fieldErrors.phoneNumber}>
              <input
                ref={(node) => setFieldRef("phoneNumber", node)}
                className={`${inputClass} ${fieldErrors.phoneNumber ? "border-red-500 focus:border-red-500 focus:ring-red-100" : ""}`}
                value={formData.phoneNumber}
                onChange={(event) => updateField("phoneNumber", event.target.value)}
                onBlur={() => validateField("phoneNumber")}
                placeholder="Enter phone number"
              />
            </Field>
          </div>
          <Field label="Address line 1" error={fieldErrors.addressLine1}>
            <input
              ref={(node) => setFieldRef("addressLine1", node)}
              className={`${inputClass} ${fieldErrors.addressLine1 ? "border-red-500 focus:border-red-500 focus:ring-red-100" : ""}`}
              value={formData.addressLine1}
              onChange={(event) => updateField("addressLine1", event.target.value)}
              onBlur={() => validateField("addressLine1")}
              placeholder="Enter street address"
            />
          </Field>
          <Field label="Address line 2">
            <input
              className={inputClass}
              value={formData.addressLine2}
              onChange={(event) => updateField("addressLine2", event.target.value)}
              placeholder="Add apartment, suite, or unit"
            />
          </Field>
          <Field label="City" error={fieldErrors.city}>
            <input
              ref={(node) => setFieldRef("city", node)}
              className={`${inputClass} ${fieldErrors.city ? "border-red-500 focus:border-red-500 focus:ring-red-100" : ""}`}
              value={formData.city}
              onChange={(event) => updateField("city", event.target.value)}
              onBlur={() => validateField("city")}
              placeholder="Enter city"
            />
          </Field>
          <Field label="State" error={fieldErrors.state}>
            <input
              ref={(node) => setFieldRef("state", node)}
              className={`${inputClass} ${fieldErrors.state ? "border-red-500 focus:border-red-500 focus:ring-red-100" : ""}`}
              value={formData.state}
              onChange={(event) => updateField("state", event.target.value)}
              onBlur={() => validateField("state")}
              placeholder="Enter state"
            />
          </Field>
          <Field label="County">
            <input
              className={inputClass}
              value={formData.county}
              onChange={(event) => updateField("county", event.target.value)}
              placeholder="Enter county"
            />
          </Field>
          <Field label="Postal code" error={fieldErrors.postalCode}>
            <input
              ref={(node) => setFieldRef("postalCode", node)}
              className={`${inputClass} ${fieldErrors.postalCode ? "border-red-500 focus:border-red-500 focus:ring-red-100" : ""}`}
              value={formData.postalCode}
              onChange={(event) => updateField("postalCode", event.target.value)}
              onBlur={() => validateField("postalCode")}
              placeholder="Enter postal code"
            />
          </Field>
          <Field label="Country / region">
            <input
              className={inputClass}
              value={formData.countryRegion}
              onChange={(event) => updateField("countryRegion", event.target.value)}
              placeholder="Enter country or region"
            />
          </Field>
        </div>
      </section>

      <section id="profile-education" className={sectionClass}>
        <SectionHeader title="Education" />
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Field label="School / university" error={fieldErrors.school}>
            <input
              ref={(node) => setFieldRef("school", node)}
              className={`${inputClass} ${fieldErrors.school ? "border-red-500 focus:border-red-500 focus:ring-red-100" : ""}`}
              value={formData.school}
              onChange={(event) => updateField("school", event.target.value)}
              onBlur={() => validateField("school")}
              placeholder="Enter school or university"
            />
          </Field>
          <SelectField
            label="Degree level"
            value={formData.degreeLevel}
            options={degreeLevelOptions}
            placeholder="Select degree"
            onChange={(value) => updateField("degreeLevel", value)}
            onBlur={() => validateField("degreeLevel")}
            error={fieldErrors.degreeLevel}
            inputRef={(node) => setFieldRef("degreeLevel", node)}
          />
          <SelectField
            label="Major / field of study"
            value={formData.major}
            options={majorOptions}
            placeholder="Select major"
            onChange={(value) => updateField("major", value)}
            onBlur={() => validateField("major")}
            error={fieldErrors.major}
            inputRef={(node) => setFieldRef("major", node)}
          />
          <SelectField
            label="Minor / field of study"
            value={formData.minor}
            options={["None", ...majorOptions]}
            placeholder="Select minor"
            onChange={(value) => updateField("minor", value)}
          />
          <Field label="GPA" error={fieldErrors.gpa}>
            <input
              ref={(node) => setFieldRef("gpa", node)}
              className={`${inputClass} ${fieldErrors.gpa ? "border-red-500 focus:border-red-500 focus:ring-red-100" : ""}`}
              value={formData.gpa}
              onChange={(event) => updateField("gpa", event.target.value)}
              onBlur={() => validateField("gpa")}
              placeholder="Enter GPA if you want it listed"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <MonthField label="Start month" value={formData.educationStartMonth} onChange={(value) => updateField("educationStartMonth", value)} />
            <YearField label="Start year" value={formData.educationStartYear} onChange={(value) => updateField("educationStartYear", value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <MonthField label="Graduation month" value={formData.graduationMonth} onChange={(value) => updateField("graduationMonth", value)} />
            <YearField label="Graduation year" value={formData.graduationYear} onChange={(value) => updateField("graduationYear", value)} />
          </div>
          <SelectField
            label="Transcript available?"
            value={formData.transcriptAvailable}
            options={yesNoOptions}
            placeholder="Select an answer"
            onChange={(value) => updateField("transcriptAvailable", value)}
          />
          <div className="md:col-span-2">
            <Field label="Relevant coursework">
              <textarea
                className={`${inputClass} min-h-28`}
                value={formData.relevantCoursework}
                onChange={(event) => updateField("relevantCoursework", event.target.value)}
                placeholder="Add relevant coursework if it helps your applications"
              />
            </Field>
          </div>
        </div>
      </section>

      <section id="profile-work-history" className={sectionClass}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-ink">Work history</h2>
            <p className="mt-1 text-sm text-slate-600">
              Structured resume entries for applications that ask for employment history.
            </p>
          </div>
          <button type="button" onClick={addExperience} className="rounded-2xl border border-line bg-white px-4 py-2 text-sm font-semibold text-ink transition hover:border-accent/40">
            Add experience
          </button>
        </div>
        <div className="mt-5 space-y-4">
          {formData.experienceEntries.length === 0 ? (
            <div className={emptyStateClass}>
              No work history added yet. Upload a text-based resume or add entries manually.
            </div>
          ) : (
            formData.experienceEntries.map((entry, index) => (
              <div key={entry.id} className={entryCardClass}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-2">
                    <h3 className="font-semibold text-ink">Experience {index + 1}</h3>
                    <div className="flex flex-wrap gap-2">
                      <span className={subtleTagClass}>{durationLabel(entry)}</span>
                      {entry.company ? <span className={subtleTagClass}>{entry.company}</span> : null}
                    </div>
                  </div>
                  <button type="button" onClick={() => removeExperience(entry.id)} className="inline-flex items-center rounded-full border border-line bg-white px-3 py-1.5 text-sm font-semibold text-slate-600 transition hover:border-red-200 hover:text-red-600 sm:mt-1">
                    Remove
                  </button>
                </div>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <Field label="Job title">
                    <input className={inputClass} value={entry.jobTitle} onChange={(event) => updateExperience(entry.id, { jobTitle: event.target.value })} placeholder="Enter role title" />
                  </Field>
                  <Field label="Company">
                    <input className={inputClass} value={entry.company} onChange={(event) => updateExperience(entry.id, { company: event.target.value })} placeholder="Enter employer or organization" />
                  </Field>
                  <Field label="Location">
                    <input className={inputClass} value={entry.location} onChange={(event) => updateExperience(entry.id, { location: event.target.value })} placeholder="Enter city, state, or remote" />
                  </Field>
                  <SelectField label="Employment type" value={entry.employmentType} options={employmentTypeOptions} placeholder="Select type" onChange={(value) => updateExperience(entry.id, { employmentType: value })} />
                  <SelectField
                    label="Can we contact this employer?"
                    value={entry.canContactEmployer ?? "Ask me first"}
                    options={contactEmployerOptions}
                    placeholder="Select an answer"
                    onChange={(value) => updateExperience(entry.id, { canContactEmployer: value })}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <MonthField label="Start month" value={entry.startMonth} onChange={(value) => updateExperience(entry.id, { startMonth: value })} />
                    <YearField label="Start year" value={entry.startYear} onChange={(value) => updateExperience(entry.id, { startYear: value })} />
                  </div>
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <MonthField label="End month" value={entry.endMonth} onChange={(value) => updateExperience(entry.id, { endMonth: value })} />
                      <YearField label="End year" value={entry.endYear} onChange={(value) => updateExperience(entry.id, { endYear: value })} />
                    </div>
                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-600">
                      <input type="checkbox" checked={entry.isCurrent} onChange={(event) => updateExperience(entry.id, { isCurrent: event.target.checked })} />
                      Currently work here?
                    </label>
                  </div>
                  <div className="md:col-span-2">
                    <Field label="Bullet points / responsibilities">
                      <textarea className={`${inputClass} min-h-32 resize-y`} value={entry.bulletPoints} onChange={(event) => updateExperience(entry.id, { bulletPoints: event.target.value })} placeholder="Add responsibilities, impact, or resume bullets" />
                    </Field>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <section id="profile-skills-targeting" className={sectionClass}>
        <SectionHeader
          title="Skills and job targeting"
          description="Role areas adapt to your selected major, while links, languages, skills, and certifications stay editable for applications."
        />
        <div className="mt-5 space-y-6">
          <div className="space-y-5">
            <div className="rounded-3xl border border-line bg-slate-50/60 p-4">
              <MultiSelectDropdown
                label="Role areas"
                options={roleAreaOptions}
                selected={formData.roleAreas}
                onChange={(value) => setFormData((current) => ({ ...current, roleAreas: value }))}
                helperText={`Options are tailored to ${formData.major || "your selected field of study"}.`}
              />
            </div>
            <div className="rounded-3xl border border-line bg-slate-50/60 p-4">
              <MultiSelectDropdown
                label="Languages"
                options={languageOptions}
                selected={formData.languages}
                onChange={updateLanguageSelection}
                helperText="Choose spoken languages only. Leave this blank if your resume does not list them."
              />
              {formData.languageEntries.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">
                  No spoken languages selected yet.
                </p>
              ) : null}
            </div>
            {formData.languageEntries.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2">
                {formData.languageEntries.map((entry) => (
                  <SelectField
                    key={entry.language}
                    label={`${entry.language} proficiency`}
                    value={entry.proficiency}
                    options={languageProficiencyOptions}
                    placeholder="Select proficiency"
                    onChange={(value) => updateLanguageEntry(entry.language, value)}
                  />
                ))}
              </div>
            ) : null}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Core skills">
              <textarea
                className={`${inputClass} min-h-32 resize-y`}
                value={formData.skills}
                onChange={(event) => updateField("skills", event.target.value)}
                placeholder="Add technical skills, tools, or frameworks"
              />
            </Field>
          </div>

          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h3 className="font-semibold text-ink">Projects</h3>
                <p className="mt-1 text-sm text-slate-600">
                  Add projects that strengthen applications when work experience alone is not enough.
                </p>
              </div>
              <button
                type="button"
                onClick={addProject}
                className="rounded-2xl border border-line bg-white px-4 py-2 text-sm font-semibold text-ink transition hover:border-accent/40"
              >
                Add project
              </button>
            </div>
            {formData.projectEntries.length === 0 ? (
              <div className={emptyStateClass}>
                No projects added yet.
              </div>
            ) : (
              <div className="space-y-4">
                {formData.projectEntries.map((entry, index) => (
                  <div key={entry.id} className={entryCardClass}>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-2">
                        <h3 className="font-semibold text-ink">Project {index + 1}</h3>
                        <div className="flex flex-wrap gap-2">
                          <span className={subtleTagClass}>{durationLabel(entry)}</span>
                          {entry.techStack ? <span className={subtleTagClass}>{entry.techStack}</span> : null}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeProject(entry.id)}
                        className="inline-flex items-center rounded-full border border-line bg-white px-3 py-1.5 text-sm font-semibold text-slate-600 transition hover:border-red-200 hover:text-red-600 sm:mt-1"
                      >
                        Remove
                      </button>
                    </div>
                    <div className="mt-4 grid gap-4 md:grid-cols-2">
                      <Field label="Project name">
                        <input className={inputClass} value={entry.projectName} onChange={(event) => updateProject(entry.id, { projectName: event.target.value })} placeholder="Enter project name" />
                      </Field>
                      <Field label="Role">
                        <input className={inputClass} value={entry.role} onChange={(event) => updateProject(entry.id, { role: event.target.value })} placeholder="Enter your role" />
                      </Field>
                      <Field label="Tech stack">
                        <input className={inputClass} value={entry.techStack} onChange={(event) => updateProject(entry.id, { techStack: event.target.value })} placeholder="Add technologies used" />
                      </Field>
                      <Field label="GitHub URL">
                        <input className={inputClass} value={entry.githubUrl} onChange={(event) => updateProject(entry.id, { githubUrl: event.target.value })} placeholder="Add GitHub project URL" />
                      </Field>
                      <Field label="Demo URL">
                        <input className={inputClass} value={entry.demoUrl} onChange={(event) => updateProject(entry.id, { demoUrl: event.target.value })} placeholder="Add demo or live site URL" />
                      </Field>
                      <div className="grid grid-cols-2 gap-3">
                        <MonthField label="Start month" value={entry.startMonth} onChange={(value) => updateProject(entry.id, { startMonth: value })} />
                        <YearField label="Start year" value={entry.startYear} onChange={(value) => updateProject(entry.id, { startYear: value })} />
                      </div>
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                          <MonthField label="End month" value={entry.endMonth} onChange={(value) => updateProject(entry.id, { endMonth: value })} />
                          <YearField label="End year" value={entry.endYear} onChange={(value) => updateProject(entry.id, { endYear: value })} />
                        </div>
                        <label className="flex items-center gap-2 text-sm font-semibold text-slate-600">
                          <input type="checkbox" checked={entry.isCurrent} onChange={(event) => updateProject(entry.id, { isCurrent: event.target.checked })} />
                          Ongoing / current project
                        </label>
                      </div>
                      <div className="md:col-span-2">
                        <Field label="Bullet points / project summary">
                          <textarea className={`${inputClass} min-h-32 resize-y`} value={entry.bulletPoints} onChange={(event) => updateProject(entry.id, { bulletPoints: event.target.value })} placeholder="Summarize what you built, your role, and the outcome" />
                        </Field>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h3 className="font-semibold text-ink">Professional links</h3>
                <p className="mt-1 text-sm text-slate-600">Add the public links commonly requested on applications.</p>
              </div>
            </div>
            {!formData.linkedinUrl && !formData.portfolioUrl && !formData.githubUrl ? (
              <div className={emptyStateClass}>
                No professional links added yet.
              </div>
            ) : null}
            <div className="grid gap-4 md:grid-cols-3">
              <Field label="LinkedIn URL">
                <input className={inputClass} value={formData.linkedinUrl} onChange={(event) => updateField("linkedinUrl", event.target.value)} placeholder="Add LinkedIn profile URL" />
              </Field>
              <Field label="Portfolio / website">
                <input className={inputClass} value={formData.portfolioUrl} onChange={(event) => updateField("portfolioUrl", event.target.value)} placeholder="Add portfolio or website URL" />
              </Field>
              <Field label="GitHub URL">
                <input className={inputClass} value={formData.githubUrl} onChange={(event) => updateField("githubUrl", event.target.value)} placeholder="Add GitHub profile URL" />
              </Field>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h3 className="font-semibold text-ink">Certifications / licenses</h3>
                <p className="mt-1 text-sm text-slate-600">
                  Track certifications with issue and expiration details when applications ask for them.
                </p>
              </div>
              <button
                type="button"
                onClick={addCertification}
                className="rounded-2xl border border-line bg-white px-4 py-2 text-sm font-semibold text-ink transition hover:border-accent/40"
              >
                Add certification
              </button>
            </div>
            {formData.certificationEntries.length === 0 ? (
              <div className={emptyStateClass}>
                No certifications added yet.
              </div>
            ) : (
              <div className="space-y-4">
                {formData.certificationEntries.map((entry, index) => (
                  <div key={entry.id} className={entryCardClass}>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-2">
                        <h3 className="font-semibold text-ink">Certification {index + 1}</h3>
                        <div className="flex flex-wrap gap-2">
                          {entry.certificationName ? <span className={subtleTagClass}>{entry.certificationName}</span> : null}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeCertification(entry.id)}
                        className="inline-flex items-center rounded-full border border-line bg-white px-3 py-1.5 text-sm font-semibold text-slate-600 transition hover:border-red-200 hover:text-red-600 sm:mt-1"
                      >
                        Remove
                      </button>
                    </div>
                    <div className="mt-4 grid gap-4 md:grid-cols-2">
                      <Field label="Certification name">
                        <input
                          className={inputClass}
                          value={entry.certificationName}
                          onChange={(event) => updateCertification(entry.id, { certificationName: event.target.value })}
                          placeholder="Enter certification name"
                        />
                      </Field>
                      <Field label="Certificate number">
                        <input
                          className={inputClass}
                          value={entry.certificateNumber}
                          onChange={(event) => updateCertification(entry.id, { certificateNumber: event.target.value })}
                          placeholder="Enter certificate number"
                        />
                      </Field>
                      <div className="grid grid-cols-2 gap-3">
                        <MonthField
                          label="Issue month"
                          value={splitStoredMonthValue(entry.issueDate).month}
                          onChange={(value) =>
                            updateCertification(entry.id, {
                              issueDate: composeStoredMonthValue(
                                value,
                                splitStoredMonthValue(entry.issueDate).year,
                              ),
                            })
                          }
                        />
                        <YearField
                          label="Issue year"
                          value={splitStoredMonthValue(entry.issueDate).year}
                          onChange={(value) =>
                            updateCertification(entry.id, {
                              issueDate: composeStoredMonthValue(
                                splitStoredMonthValue(entry.issueDate).month,
                                value,
                              ),
                            })
                          }
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <MonthField
                          label="Expire month"
                          value={splitStoredMonthValue(entry.expireDate).month}
                          onChange={(value) =>
                            updateCertification(entry.id, {
                              expireDate: composeStoredMonthValue(
                                value,
                                splitStoredMonthValue(entry.expireDate).year,
                              ),
                            })
                          }
                        />
                        <YearField
                          label="Expire year"
                          value={splitStoredMonthValue(entry.expireDate).year}
                          onChange={(value) =>
                            updateCertification(entry.id, {
                              expireDate: composeStoredMonthValue(
                                splitStoredMonthValue(entry.expireDate).month,
                                value,
                              ),
                            })
                          }
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <section id="profile-work-eligibility" className={sectionClass}>
        <SectionHeader
          title="Work eligibility and preferences"
          description="Keep your application constraints and target preferences organized in one place."
        />
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <SelectField
            label="Are you authorized to work in the US?"
            value={formData.authorizedToWorkInUs}
            options={yesNoOptions}
            placeholder="Select an answer"
            onChange={(value) => updateField("authorizedToWorkInUs", value)}
            onBlur={() => validateField("authorizedToWorkInUs")}
            error={fieldErrors.authorizedToWorkInUs}
            inputRef={(node) => setFieldRef("authorizedToWorkInUs", node)}
          />
          <SelectField
            label="Will you now or in the future require sponsorship for employment visa status?"
            value={formData.requiresSponsorship}
            options={yesNoOptions}
            placeholder="Select an answer"
            onChange={(value) => updateField("requiresSponsorship", value)}
            onBlur={() => validateField("requiresSponsorship")}
            error={fieldErrors.requiresSponsorship}
            inputRef={(node) => setFieldRef("requiresSponsorship", node)}
          />
          <SelectField
            label="Opportunity type"
            value={formData.opportunityType}
            options={opportunityTypeOptions}
            placeholder="Select type"
            onChange={(value) => updateField("opportunityType", value)}
            onBlur={() => validateField("opportunityType")}
            error={fieldErrors.opportunityType}
            inputRef={(node) => setFieldRef("opportunityType", node)}
          />
          <SelectField
            label="Work style"
            value={formData.workStyle}
            options={workStyleOptions}
            placeholder="Select work style"
            onChange={(value) => updateField("workStyle", value)}
            onBlur={() => validateField("workStyle")}
            error={fieldErrors.workStyle}
            inputRef={(node) => setFieldRef("workStyle", node)}
          />
          <div className="space-y-4 rounded-2xl border border-line/70 bg-slate-50/70 p-4 md:col-span-2">
            <Field label="Earliest start date" error={fieldErrors.earliestStartDate}>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <MonthField
                  label="Start month"
                  value={earliestStartDateDraft.month}
                  onChange={(value) => updateEarliestStartDateDraft({ month: value })}
                />
                <Field label="Start day">
                  <select
                    className={`${inputClass} ${fieldErrors.earliestStartDate ? "border-red-500 focus:border-red-500 focus:ring-red-100" : ""}`}
                    value={earliestStartDateDraft.day}
                    onChange={(event) => updateEarliestStartDateDraft({ day: event.target.value })}
                    onBlur={() => validateField("earliestStartDate")}
                  >
                    <option value="">Day</option>
                    {dayOptions.map((day) => (
                      <option key={day} value={day}>
                        {day}
                      </option>
                    ))}
                  </select>
                </Field>
                <YearField
                  label="Start year"
                  value={earliestStartDateDraft.year}
                  onChange={(value) => updateEarliestStartDateDraft({ year: value })}
                  onBlur={() => validateField("earliestStartDate")}
                  error={fieldErrors.earliestStartDate}
                  inputRef={(node) => setFieldRef("earliestStartDate", node)}
                />
              </div>
            </Field>
            <Field
              label="Minimum pay expected"
              error={fieldErrors.targetCompensationStart ?? fieldErrors.targetCompensationUnit}
            >
              <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_12rem]">
                <input
                  ref={(node) => setFieldRef("targetCompensationStart", node)}
                  inputMode="numeric"
                  className={`${inputClass} ${fieldErrors.targetCompensationStart ? "border-red-500 focus:border-red-500 focus:ring-red-100" : ""}`}
                  value={formData.targetCompensationStart}
                  onChange={(event) => updateField("targetCompensationStart", event.target.value)}
                  onBlur={() => validateField("targetCompensationStart")}
                  placeholder="Enter amount"
                />
                <select
                  ref={(node) => setFieldRef("targetCompensationUnit", node)}
                  className={`${inputClass} ${fieldErrors.targetCompensationUnit ? "border-red-500 focus:border-red-500 focus:ring-red-100" : ""}`}
                  value={formData.targetCompensationUnit}
                  onChange={(event) => updateField("targetCompensationUnit", event.target.value)}
                  onBlur={() => validateField("targetCompensationUnit")}
                >
                  <option value="">Select unit</option>
                  {compensationUnitOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-xs text-slate-500">Share the lowest pay you would realistically expect for this role.</p>
            </Field>
          </div>
          <Field label="Available hours per week">
            <input
              inputMode="numeric"
              className={inputClass}
              value={formData.availableHoursPerWeek}
              onChange={(event) => updateField("availableHoursPerWeek", event.target.value)}
              placeholder="Enter hours per week"
            />
          </Field>
          <SelectField
            label="Are you willing to relocate?"
            value={formData.willingToRelocate}
            options={yesNoOptions}
            placeholder="Select an answer"
            onChange={(value) => updateField("willingToRelocate", value)}
          />
          <SelectField
            label="Are you willing to travel?"
            value={formData.willingToTravel}
            options={yesNoOptions}
            placeholder="Select an answer"
            onChange={(value) => updateField("willingToTravel", value)}
          />
          <SelectField
            label="Notice period"
            value={formData.noticePeriod}
            options={noticePeriodOptions}
            placeholder="Select notice period"
            onChange={(value) => {
              updateField("noticePeriod", value);

              if (value !== "Other") {
                setFieldErrors((current) => ({
                  ...current,
                  noticePeriodCustom: undefined,
                }));
              }
            }}
          />
          {formData.noticePeriod === "Other" ? (
            <Field label="Custom notice period" error={fieldErrors.noticePeriodCustom}>
              <input
                className={`${inputClass} ${fieldErrors.noticePeriodCustom ? "border-red-500 focus:border-red-500 focus:ring-red-100" : ""}`}
                value={formData.noticePeriodCustom}
                onChange={(event) => updateField("noticePeriodCustom", event.target.value)}
                onBlur={() => validateField("noticePeriodCustom")}
                placeholder="Enter custom notice period"
              />
            </Field>
          ) : null}
          <Field label="Preferred state" error={fieldErrors.preferredState}>
            <input
              ref={(node) => setFieldRef("preferredState", node)}
              className={`${inputClass} ${fieldErrors.preferredState ? "border-red-500 focus:border-red-500 focus:ring-red-100" : ""}`}
              value={formData.preferredState}
              onChange={(event) => updateField("preferredState", event.target.value)}
              onBlur={() => validateField("preferredState")}
              placeholder="Enter preferred state"
            />
          </Field>
          <Field label="Preferred city" error={fieldErrors.preferredCity}>
            <input
              ref={(node) => setFieldRef("preferredCity", node)}
              className={`${inputClass} ${fieldErrors.preferredCity ? "border-red-500 focus:border-red-500 focus:ring-red-100" : ""}`}
              value={formData.preferredCity}
              onChange={(event) => updateField("preferredCity", event.target.value)}
              onBlur={() => validateField("preferredCity")}
              placeholder="Enter preferred city"
            />
          </Field>
          <div className="md:col-span-2">
            <MultiSelectChips
              label="Available seasons"
              options={seasonOptions}
              selected={formData.availableSeasons}
              onChange={(value) => setFormData((current) => ({ ...current, availableSeasons: value }))}
            />
          </div>
        </div>
      </section>

      <section id="profile-self-identification" className={`${sectionClass} border-line/70 bg-slate-50/45`}>
        <SectionHeader
          title="Voluntary Self-Identification"
          description="Share self-identification details here if you want them available on your profile."
        />
        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <SelectField
            label="Gender"
            value={formData.gender}
            options={genderOptions}
            placeholder="Select an option"
            onChange={(value) => updateField("gender", value)}
          />
          <SelectField
            label="Ethnicity / race"
            value={formData.ethnicityRace}
            options={ethnicityRaceOptions}
            placeholder="Select an option"
            onChange={(value) => updateField("ethnicityRace", value)}
          />
          <SelectField
            label="Veteran status"
            value={formData.veteranStatus}
            options={veteranStatusOptions}
            placeholder="Select an option"
            onChange={(value) => updateField("veteranStatus", value)}
          />
        </div>
      </section>

      <section id="profile-disability-self-identification" className={`${sectionClass} border-line/70 bg-slate-50/45`}>
        <SectionHeader
          title="Voluntary Self-Identification of Disability"
          description="Use this section if you want disability self-identification details saved with your profile."
        />
        <div className="mt-5 grid gap-4 md:max-w-md">
          <SelectField
            label="Disability status"
            value={formData.disabilityStatus}
            options={disabilityStatusOptions}
            placeholder="Select an option"
            onChange={(value) => updateField("disabilityStatus", value)}
          />
        </div>
      </section>

      <section id="profile-application-automation" className={sectionClass}>
        <SectionHeader
          title="Application automation"
          description="Choose whether JobPilot should generate supporting application content for you."
        />
        <div className="mt-5 rounded-3xl border border-line bg-slate-50/70 p-4">
          <div className="grid gap-4 md:grid-cols-2">
          <SelectField
            label="Automatically generate answers for application questions"
            value={formData.automaticallyGenerateAnswers}
            options={yesNoOptions}
            placeholder="Select an option"
            onChange={(value) => updateField("automaticallyGenerateAnswers", value)}
          />
          <SelectField
            label="Automatically generate cover letter"
            value={formData.automaticallyGenerateCoverLetter}
            options={yesNoOptions}
            placeholder="Select an option"
            onChange={(value) => updateField("automaticallyGenerateCoverLetter", value)}
          />
          </div>
        </div>
      </section>

      <section className="rounded-[2rem] border border-red-200/80 bg-red-50/70 p-5 shadow-[0_12px_36px_rgba(127,29,29,0.06)] sm:p-6">
        <SectionHeader
          title="Clear profile"
          description="Clear your entire profile and restore it to an empty state. This removes saved profile details, preferences, and uploaded Profile documents, but it does not delete your account."
        />

        {!isConfirmingClear ? (
          <div className="mt-5">
            <button
              type="button"
              onClick={() => setIsConfirmingClear(true)}
              className="inline-flex items-center justify-center rounded-2xl border border-red-300 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:border-red-400 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isClearingProfile}
            >
              Clear all profile data
            </button>
          </div>
        ) : (
          <div className="mt-5 rounded-3xl border border-red-200 bg-white p-4">
            <div className="space-y-2">
              <p className="text-sm font-semibold text-red-900">Please confirm before clearing your profile.</p>
              <p className="text-sm leading-6 text-slate-700">
                This will clear your basic information, education, preferences, work-related profile fields, and uploaded Profile documents. Your account will not be deleted. This action cannot be undone.
              </p>
            </div>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => setIsConfirmingClear(false)}
                className="inline-flex items-center justify-center rounded-2xl border border-line bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isClearingProfile}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearProfile}
                className="inline-flex items-center justify-center rounded-2xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isClearingProfile}
              >
                {isClearingProfile ? "Clearing profile..." : "Yes, clear my profile"}
              </button>
            </div>
          </div>
        )}
      </section>

      <div className="sticky bottom-4 z-10 flex flex-col gap-3 rounded-3xl border border-line bg-white/95 p-5 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-ink">Review and save your latest changes</p>
          <p className="text-sm text-slate-600">
            Save progress anytime. Once all required fields are complete, you can also save a full profile version to restore later.
          </p>
          {message ? <InlineMessage tone="neutral">{message}</InlineMessage> : null}
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void handleSaveProgress()}
            disabled={isSaving || isUploading}
            className="rounded-2xl border border-line bg-white px-5 py-3 text-sm font-semibold text-ink transition hover:border-accent/40 hover:bg-slate-50 disabled:opacity-60"
          >
            {isSaving ? "Saving..." : "Save progress"}
          </button>
          {profileReadyForApplications ? (
            <button
              type="button"
              onClick={() => void handleSaveCompleteProfile()}
              disabled={isSaving || isUploading}
              className="rounded-2xl bg-accent px-5 py-3 text-sm font-semibold text-white transition hover:bg-accent/90 disabled:opacity-60"
            >
              {isSaving ? "Saving..." : "Save complete profile"}
            </button>
          ) : null}
        </div>
      </div>
    </form>
  );
}
