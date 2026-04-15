import { NextResponse } from "next/server";
import pdf from "pdf-parse/lib/pdf-parse";
import {
  generateResumeBasicInfoExtraction,
  generateResumeEducationExtraction,
  generateResumeSkillsTargetingExtraction,
  generateResumeWorkHistoryExtraction,
} from "@/lib/ai/gemini";
import {
  extractHighConfidenceHeuristicBasicInfo,
  extractHighConfidenceHeuristicEducationInfo,
  extractExperienceBlocksFromResumeText,
  extractHighConfidenceHeuristicWorkEligibilityPreferencesInfo,
  extractHighConfidenceHeuristicSkillsTargetingInfo,
  extractHighConfidenceHeuristicWorkHistoryInfo,
  mergeExtractedResumeInfo,
  prepareResumeTextForExtraction,
  type ExtractedResumeInfo,
} from "@/lib/resume-extraction";
import { createClient } from "@/lib/supabase/server";
import type {
  AiAutofillFieldMeta,
  ApplicationProfileDetails,
  ExperienceEntry,
  ProfileRow,
  UserPreferencesRow,
} from "@/lib/types";

function normalizeApplicationProfile(value: ProfileRow | null): ApplicationProfileDetails {
  return value?.application_profile ?? {};
}

function hasText(value: string | null | undefined) {
  return Boolean(value?.trim());
}

function parsePreferredLocation(value: string[] | undefined) {
  const firstValue = value?.[0] ?? "";
  const parts = firstValue
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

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

function splitFullName(value: string | undefined) {
  const parts = value?.trim().split(/\s+/).filter(Boolean) ?? [];

  if (parts.length < 2) {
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

function composeCurrentLocation(extracted: ExtractedResumeInfo) {
  const parts = [extracted.city, extracted.state, extracted.countryRegion]
    .map((value) => value?.trim() ?? "")
    .filter(Boolean);

  if (parts.length > 0) {
    return parts.join(", ");
  }

  return extracted.location?.trim() ?? "";
}

function toGraduationDate(extracted: ExtractedResumeInfo) {
  if (!extracted.graduationYear) {
    return null;
  }

  return `${extracted.graduationYear}-${extracted.graduationMonth || "05"}-01`;
}

function countExtractedValues(extracted: ExtractedResumeInfo) {
  return Object.values(extracted).filter((value) => (Array.isArray(value) ? value.length > 0 : Boolean(value))).length;
}

function getProviderForField(fieldSource: string | undefined): AiAutofillFieldMeta["provider"] {
  return fieldSource?.startsWith("ai-") ? "ai" : "heuristic";
}

function isAiManaged(details: ApplicationProfileDetails, field: string) {
  return Boolean(details.aiAutofillMeta?.fields?.[field]);
}

function shouldReplaceAiText(current: string | null | undefined, next: string | null | undefined) {
  const currentText = current?.trim() ?? "";
  const nextText = next?.trim() ?? "";

  if (!nextText) {
    return false;
  }

  return nextText.length > currentText.length + 3;
}

function normalizeExperienceKey(entry: ExperienceEntry) {
  return [
    entry.company.trim().toLowerCase(),
    entry.jobTitle.trim().toLowerCase(),
    entry.startYear.trim(),
    entry.startMonth.trim(),
  ].join("|");
}

function countExperienceCompleteness(entry: ExperienceEntry) {
  return [
    entry.company,
    entry.jobTitle,
    entry.location,
    entry.startMonth,
    entry.startYear,
    entry.endMonth,
    entry.endYear,
    entry.isCurrent ? "current" : "",
  ].filter(Boolean).length + entry.bulletPoints.split("\n").filter(Boolean).length;
}

function chooseExperienceText(current: string, next: string, allowAiReplacement: boolean) {
  if (!current.trim()) {
    return next.trim();
  }

  if (!next.trim()) {
    return current.trim();
  }

  if (allowAiReplacement && next.trim().length > current.trim().length + 3) {
    return next.trim();
  }

  return current.trim();
}

function mergeExperienceEntriesIntoProfile({
  currentEntries,
  nextEntries,
  details,
  fieldSources,
  appliedFields,
  skippedFields,
  aiFieldMeta,
  timestamp,
}: {
  currentEntries: ExperienceEntry[] | undefined;
  nextEntries: ExperienceEntry[] | undefined;
  details: ApplicationProfileDetails;
  fieldSources: Partial<Record<keyof ExtractedResumeInfo, string>>;
  appliedFields: string[];
  skippedFields: string[];
  aiFieldMeta: Partial<Record<string, AiAutofillFieldMeta>>;
  timestamp: string;
}) {
  const incomingEntries = nextEntries ?? [];

  if (incomingEntries.length === 0) {
    return currentEntries ?? [];
  }

  const mergedEntries = [...(currentEntries ?? [])];
  const allowAiReplacement = isAiManaged(details, "experienceEntries");
  let changed = false;

  incomingEntries.forEach((nextEntry) => {
    const exactIndex = mergedEntries.findIndex(
      (entry) => normalizeExperienceKey(entry) === normalizeExperienceKey(nextEntry),
    );
    const looseIndex =
      exactIndex !== -1
        ? exactIndex
        : mergedEntries.findIndex(
            (entry) =>
              entry.company.trim().toLowerCase() === nextEntry.company.trim().toLowerCase() &&
              entry.jobTitle.trim().toLowerCase() === nextEntry.jobTitle.trim().toLowerCase(),
          );

    if (looseIndex === -1) {
      mergedEntries.push(nextEntry);
      changed = true;
      return;
    }

    const currentEntry = mergedEntries[looseIndex]!;
    const currentScore = countExperienceCompleteness(currentEntry);
    const nextScore = countExperienceCompleteness(nextEntry);
    const shouldUpgradeAiEntry = allowAiReplacement && nextScore >= currentScore;

    const mergedEntry: ExperienceEntry = {
      ...currentEntry,
      company: chooseExperienceText(currentEntry.company, nextEntry.company, shouldUpgradeAiEntry),
      jobTitle: chooseExperienceText(currentEntry.jobTitle, nextEntry.jobTitle, shouldUpgradeAiEntry),
      location: chooseExperienceText(currentEntry.location, nextEntry.location, shouldUpgradeAiEntry),
      employmentType: chooseExperienceText(
        currentEntry.employmentType,
        nextEntry.employmentType,
        shouldUpgradeAiEntry,
      ),
      startMonth:
        !currentEntry.startMonth || (shouldUpgradeAiEntry && nextEntry.startMonth)
          ? nextEntry.startMonth || currentEntry.startMonth
          : currentEntry.startMonth,
      startYear:
        !currentEntry.startYear || (shouldUpgradeAiEntry && nextEntry.startYear)
          ? nextEntry.startYear || currentEntry.startYear
          : currentEntry.startYear,
      endMonth:
        currentEntry.isCurrent && !shouldUpgradeAiEntry
          ? currentEntry.endMonth
          : nextEntry.isCurrent
            ? ""
            : nextEntry.endMonth || currentEntry.endMonth,
      endYear:
        currentEntry.isCurrent && !shouldUpgradeAiEntry
          ? currentEntry.endYear
          : nextEntry.isCurrent
            ? ""
            : nextEntry.endYear || currentEntry.endYear,
      isCurrent: currentEntry.isCurrent || nextEntry.isCurrent,
      bulletPoints: chooseExperienceText(
        currentEntry.bulletPoints,
        nextEntry.bulletPoints,
        shouldUpgradeAiEntry,
      ),
      canContactEmployer: currentEntry.canContactEmployer ?? nextEntry.canContactEmployer ?? "Ask me first",
      reasonForLeaving: currentEntry.reasonForLeaving ?? nextEntry.reasonForLeaving ?? "",
    };

    if (JSON.stringify(mergedEntry) !== JSON.stringify(currentEntry)) {
      mergedEntries[looseIndex] = mergedEntry;
      changed = true;
    }
  });

  if (changed) {
    appliedFields.push("experienceEntries");
    aiFieldMeta.experienceEntries = {
      provider: getProviderForField(fieldSources.experienceEntries),
      source: "resume",
      extractedAt: timestamp,
    };
  } else {
    skippedFields.push("experienceEntries");
  }

  return mergedEntries;
}

function mergeStringField({
  current,
  next,
  field,
  details,
  fieldSources,
  appliedFields,
  skippedFields,
  aiFieldMeta,
  timestamp,
}: {
  current: string | null | undefined;
  next: string | null | undefined;
  field: string;
  details: ApplicationProfileDetails;
  fieldSources: Partial<Record<keyof ExtractedResumeInfo, string>>;
  appliedFields: string[];
  skippedFields: string[];
  aiFieldMeta: Partial<Record<string, AiAutofillFieldMeta>>;
  timestamp: string;
}) {
  const nextValue = next?.trim() ?? "";
  const currentValue = current?.trim() ?? "";

  if (!nextValue) {
    return currentValue;
  }

  if (!currentValue || (isAiManaged(details, field) && shouldReplaceAiText(currentValue, nextValue))) {
    appliedFields.push(field);
    aiFieldMeta[field] = {
      provider: getProviderForField(fieldSources[field as keyof ExtractedResumeInfo]),
      source: "resume",
      extractedAt: timestamp,
    };
    return nextValue;
  }

  skippedFields.push(field);
  return currentValue;
}

function uniqueStrings(values: string[] | undefined) {
  return Array.from(new Set((values ?? []).map((value) => value.trim()).filter(Boolean)));
}

function mergeStringListField({
  current,
  next,
  field,
  details,
  fieldSources,
  appliedFields,
  skippedFields,
  aiFieldMeta,
  timestamp,
}: {
  current: string[] | undefined;
  next: string[] | undefined;
  field: string;
  details: ApplicationProfileDetails;
  fieldSources: Partial<Record<keyof ExtractedResumeInfo, string>>;
  appliedFields: string[];
  skippedFields: string[];
  aiFieldMeta: Partial<Record<string, AiAutofillFieldMeta>>;
  timestamp: string;
}) {
  const currentValues = uniqueStrings(current);
  const nextValues = uniqueStrings(next);

  if (nextValues.length === 0) {
    return currentValues;
  }

  if (currentValues.length === 0 || (isAiManaged(details, field) && nextValues.length >= currentValues.length)) {
    appliedFields.push(field);
    aiFieldMeta[field] = {
      provider: getProviderForField(fieldSources[field as keyof ExtractedResumeInfo]),
      source: "resume",
      extractedAt: timestamp,
    };
    return nextValues;
  }

  skippedFields.push(field);
  return currentValues;
}

function mergeStructuredField<T>({
  current,
  next,
  field,
  details,
  fieldSources,
  appliedFields,
  skippedFields,
  aiFieldMeta,
  timestamp,
}: {
  current: T[] | undefined;
  next: T[] | undefined;
  field: string;
  details: ApplicationProfileDetails;
  fieldSources: Partial<Record<keyof ExtractedResumeInfo, string>>;
  appliedFields: string[];
  skippedFields: string[];
  aiFieldMeta: Partial<Record<string, AiAutofillFieldMeta>>;
  timestamp: string;
}) {
  const currentValues = current ?? [];
  const nextValues = next ?? [];

  if (nextValues.length === 0) {
    return currentValues;
  }

  if (currentValues.length === 0 || (isAiManaged(details, field) && nextValues.length >= currentValues.length)) {
    appliedFields.push(field);
    aiFieldMeta[field] = {
      provider: getProviderForField(fieldSources[field as keyof ExtractedResumeInfo]),
      source: "resume",
      extractedAt: timestamp,
    };
    return nextValues;
  }

  skippedFields.push(field);
  return currentValues;
}

function mergeBasicInfoIntoProfile({
  profile,
  preferences,
  extracted,
  fieldSources,
  userId,
  email,
}: {
  profile: ProfileRow | null;
  preferences: UserPreferencesRow | null;
  extracted: ExtractedResumeInfo;
  fieldSources: Partial<Record<keyof ExtractedResumeInfo, string>>;
  userId: string;
  email: string | null;
}) {
  const details = normalizeApplicationProfile(profile);
  const savedPreferredLocation = parsePreferredLocation(preferences?.preferred_locations);
  const nameParts = splitFullName(extracted.fullName);
  const timestamp = new Date().toISOString();
  const appliedFields: string[] = [];
  const skippedFields: string[] = [];
  const aiFieldMeta = {
    ...(details.aiAutofillMeta?.fields ?? {}),
  } as Partial<Record<string, AiAutofillFieldMeta>>;
  const mergedRoleAreas = mergeStringListField({
    current: details.roleAreas ?? preferences?.preferred_roles,
    next: extracted.roleAreas,
    field: "roleAreas",
    details,
    fieldSources,
    appliedFields,
    skippedFields,
    aiFieldMeta,
    timestamp,
  });
  const mergedLanguages = mergeStringListField({
    current: details.languages,
    next: extracted.languages,
    field: "languages",
    details,
    fieldSources,
    appliedFields,
    skippedFields,
    aiFieldMeta,
    timestamp,
  });
  const mergedLanguageEntries = mergeStructuredField({
    current: details.languageEntries,
    next: extracted.languageEntries,
    field: "languageEntries",
    details,
    fieldSources,
    appliedFields,
    skippedFields,
    aiFieldMeta,
    timestamp,
  });
  const mergedProjectEntries = mergeStructuredField({
    current: details.projectEntries,
    next: extracted.projectEntries,
    field: "projectEntries",
    details,
    fieldSources,
    appliedFields,
    skippedFields,
    aiFieldMeta,
    timestamp,
  });
  const mergedCertificationEntries = mergeStructuredField({
    current: details.certificationEntries,
    next: extracted.certificationEntries,
    field: "certificationEntries",
    details,
    fieldSources,
    appliedFields,
    skippedFields,
    aiFieldMeta,
    timestamp,
  });
  const mergedSkills = mergeStringListField({
    current: preferences?.skills,
    next: extracted.skills,
    field: "skills",
    details,
    fieldSources,
    appliedFields,
    skippedFields,
    aiFieldMeta,
    timestamp,
  });
  const mergedAvailableSeasons = mergeStringListField({
    current: details.availableSeasons,
    next: extracted.availableSeasons,
    field: "availableSeasons",
    details,
    fieldSources,
    appliedFields,
    skippedFields,
    aiFieldMeta,
    timestamp,
  });
  const mergedPreferredState = mergeStringField({
    current: details.preferredState || savedPreferredLocation.preferredState,
    next: extracted.preferredState,
    field: "preferredState",
    details,
    fieldSources,
    appliedFields,
    skippedFields,
    aiFieldMeta,
    timestamp,
  });
  const mergedPreferredCity = mergeStringField({
    current: details.preferredCity || savedPreferredLocation.preferredCity,
    next: extracted.preferredCity,
    field: "preferredCity",
    details,
    fieldSources,
    appliedFields,
    skippedFields,
    aiFieldMeta,
    timestamp,
  });

  const applicationProfile: ApplicationProfileDetails = {
    ...details,
    legalFirstName: mergeStringField({ current: details.legalFirstName, next: nameParts.legalFirstName, field: "legalFirstName", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    middleName: mergeStringField({ current: details.middleName, next: nameParts.middleName, field: "middleName", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    legalLastName: mergeStringField({ current: details.legalLastName, next: nameParts.legalLastName, field: "legalLastName", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    preferredName: mergeStringField({ current: details.preferredName, next: extracted.preferredName, field: "preferredName", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    phoneCountryCode: mergeStringField({ current: details.phoneCountryCode, next: extracted.phoneCountryCode, field: "phoneCountryCode", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    phoneType: mergeStringField({ current: details.phoneType, next: extracted.phoneType, field: "phoneType", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    phoneNumber: mergeStringField({ current: details.phoneNumber, next: extracted.phoneNumber, field: "phoneNumber", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    addressLine1: mergeStringField({ current: details.addressLine1, next: extracted.addressLine1, field: "addressLine1", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    addressLine2: mergeStringField({ current: details.addressLine2, next: extracted.addressLine2, field: "addressLine2", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    city: mergeStringField({ current: details.city, next: extracted.city, field: "city", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    state: mergeStringField({ current: details.state, next: extracted.state, field: "state", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    county: mergeStringField({ current: details.county, next: extracted.county, field: "county", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    postalCode: mergeStringField({ current: details.postalCode, next: extracted.postalCode, field: "postalCode", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    currentLocation: mergeStringField({ current: details.currentLocation, next: composeCurrentLocation(extracted), field: "currentLocation", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    countryRegion: mergeStringField({ current: details.countryRegion, next: extracted.countryRegion, field: "countryRegion", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    linkedinUrl: mergeStringField({ current: details.linkedinUrl, next: extracted.linkedinUrl, field: "linkedinUrl", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    portfolioUrl: mergeStringField({ current: details.portfolioUrl, next: extracted.portfolioUrl, field: "portfolioUrl", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    githubUrl: mergeStringField({ current: details.githubUrl, next: extracted.githubUrl, field: "githubUrl", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    school: mergeStringField({ current: details.school, next: extracted.school, field: "school", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    degreeLevel: mergeStringField({ current: details.degreeLevel, next: extracted.degreeLevel, field: "degreeLevel", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    minor: mergeStringField({ current: details.minor, next: extracted.minor, field: "minor", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    gpa: mergeStringField({ current: details.gpa, next: extracted.gpa, field: "gpa", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    educationStartMonth: mergeStringField({ current: details.educationStartMonth, next: extracted.educationStartMonth, field: "educationStartMonth", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    educationStartYear: mergeStringField({ current: details.educationStartYear, next: extracted.educationStartYear, field: "educationStartYear", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    graduationMonth: mergeStringField({ current: details.graduationMonth, next: extracted.graduationMonth, field: "graduationMonth", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    graduationYear: mergeStringField({ current: details.graduationYear, next: extracted.graduationYear, field: "graduationYear", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    transcriptAvailable: mergeStringField({ current: details.transcriptAvailable, next: extracted.transcriptAvailable, field: "transcriptAvailable", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    relevantCoursework: mergeStringField({ current: details.relevantCoursework, next: extracted.relevantCoursework, field: "relevantCoursework", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    authorizedToWorkInUs: mergeStringField({ current: details.authorizedToWorkInUs, next: extracted.authorizedToWorkInUs, field: "authorizedToWorkInUs", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    requiresSponsorship: mergeStringField({ current: details.requiresSponsorship, next: extracted.requiresSponsorship, field: "requiresSponsorship", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    applicationGoal: mergeStringField({ current: details.applicationGoal, next: extracted.opportunityType, field: "applicationGoal", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    opportunityType: mergeStringField({ current: details.opportunityType, next: extracted.opportunityType, field: "opportunityType", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    workStyle: mergeStringField({ current: details.workStyle, next: extracted.workStyle, field: "workStyle", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    earliestStartDate: mergeStringField({ current: details.earliestStartDate, next: extracted.earliestStartDate, field: "earliestStartDate", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    targetCompensationStart: mergeStringField({ current: details.targetCompensationStart, next: extracted.targetCompensationStart, field: "targetCompensationStart", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    targetCompensationTop: mergeStringField({ current: details.targetCompensationTop, next: extracted.targetCompensationTop, field: "targetCompensationTop", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    availableSeasons: mergedAvailableSeasons,
    availableHoursPerWeek: mergeStringField({ current: details.availableHoursPerWeek, next: extracted.availableHoursPerWeek, field: "availableHoursPerWeek", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    willingToRelocate: mergeStringField({ current: details.willingToRelocate, next: extracted.willingToRelocate, field: "willingToRelocate", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    willingToTravel: mergeStringField({ current: details.willingToTravel, next: extracted.willingToTravel, field: "willingToTravel", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    noticePeriod: mergeStringField({ current: details.noticePeriod, next: extracted.noticePeriod, field: "noticePeriod", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    preferredState: mergedPreferredState,
    preferredCity: mergedPreferredCity,
    languages: mergedLanguages,
    languageEntries: mergedLanguageEntries,
    roleAreas: mergedRoleAreas,
    projectEntries: mergedProjectEntries,
    experienceEntries: mergeExperienceEntriesIntoProfile({
      currentEntries: details.experienceEntries,
      nextEntries: extracted.experienceEntries,
      details,
      fieldSources,
      appliedFields,
      skippedFields,
      aiFieldMeta,
      timestamp,
    }),
    certificationEntries: mergedCertificationEntries,
    certifications: mergeStringField({ current: details.certifications, next: extracted.certifications, field: "certifications", details, fieldSources, appliedFields, skippedFields, aiFieldMeta, timestamp }),
    aiAutofillMeta: {
      extractionSource: "resume",
      extractionTimestamp: timestamp,
      fields: aiFieldMeta,
    },
  };

  const nextFullName = mergeStringField({
    current: profile?.full_name,
    next: extracted.fullName,
    field: "fullName",
    details,
    fieldSources,
    appliedFields,
    skippedFields,
    aiFieldMeta,
    timestamp,
  }) || null;
  const nextMajor = mergeStringField({
    current: profile?.major,
    next: extracted.major,
    field: "major",
    details,
    fieldSources,
    appliedFields,
    skippedFields,
    aiFieldMeta,
    timestamp,
  }) || null;

  return {
    profilePayload: {
      id: userId,
      email: email ?? profile?.email ?? "",
      full_name: nextFullName,
      major: nextMajor,
      graduation_date: profile?.graduation_date ?? toGraduationDate(extracted),
      visa_sponsorship_preference: profile?.visa_sponsorship_preference,
      onboarding_completed: profile?.onboarding_completed ?? true,
      application_profile: applicationProfile,
    },
    preferencesPayload: {
      user_id: userId,
      skills: mergedSkills,
      preferred_roles: mergedRoleAreas,
      preferred_locations:
        mergedPreferredCity || mergedPreferredState
          ? [[mergedPreferredCity, mergedPreferredState].filter(Boolean).join(", ")]
          : preferences?.preferred_locations ?? [],
    },
    appliedFields,
    skippedFields,
  };
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("resume");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Resume file is required." }, { status: 400 });
  }

  if (file.type !== "application/pdf") {
    return NextResponse.json({ error: "Only PDF resumes are supported for parsing." }, { status: 400 });
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = await pdf(buffer);
    const preparedResume = prepareResumeTextForExtraction(parsed.text);
    const detectedExperienceBlocks = extractExperienceBlocksFromResumeText(preparedResume.cleanedText);
    const heuristicWorkHistory = extractHighConfidenceHeuristicWorkHistoryInfo(preparedResume.cleanedText);
    const heuristicWorkEligibilityPreferences =
      extractHighConfidenceHeuristicWorkEligibilityPreferencesInfo(preparedResume.cleanedText);
    const heuristicSkillsTargeting = extractHighConfidenceHeuristicSkillsTargetingInfo(
      preparedResume.cleanedText,
    );
    const heuristicExtraction = mergeExtractedResumeInfo(
      mergeExtractedResumeInfo(
        extractHighConfidenceHeuristicBasicInfo(preparedResume.cleanedText),
        extractHighConfidenceHeuristicEducationInfo(preparedResume.cleanedText),
      ),
      mergeExtractedResumeInfo(
        mergeExtractedResumeInfo(heuristicWorkHistory, heuristicSkillsTargeting),
        heuristicWorkEligibilityPreferences,
      ),
    );

    console.info("Resume work-history debug", {
      extractionPath: process.env.GEMINI_API_KEY ? "gemini+heuristic" : "heuristic-only",
      detectedExperienceSectionText: preparedResume.sections.experience,
      splitExperienceBlocks: detectedExperienceBlocks.map((block) => ({
        blockId: block.blockId,
        lines: block.lines,
      })),
      heuristicExtractedExperienceEntries:
        heuristicWorkHistory.experienceEntries?.map((entry) => ({
          company: entry.company,
          jobTitle: entry.jobTitle,
          startMonth: entry.startMonth,
          startYear: entry.startYear,
          endMonth: entry.endMonth,
          endYear: entry.endYear,
          isCurrent: entry.isCurrent,
          location: entry.location,
          bulletPoints: entry.bulletPoints,
        })) ?? [],
    });

    let aiExtraction: ExtractedResumeInfo = {};
    let fieldSources: Partial<Record<keyof ExtractedResumeInfo, string>> = {};
    let rejectedFields: string[] = [];
    let warning: string | undefined;
    let usedAi = false;
    let savedToBackend = false;

    try {
      const [basicInfoResult, educationResult, workHistoryResult, skillsTargetingResult] = await Promise.all([
        generateResumeBasicInfoExtraction(preparedResume.cleanedText),
        generateResumeEducationExtraction(preparedResume.cleanedText),
        generateResumeWorkHistoryExtraction(preparedResume.cleanedText),
        generateResumeSkillsTargetingExtraction(preparedResume.cleanedText),
      ]);
      aiExtraction = mergeExtractedResumeInfo(
        mergeExtractedResumeInfo(basicInfoResult.extracted, educationResult.extracted),
        mergeExtractedResumeInfo(workHistoryResult.extracted, skillsTargetingResult.extracted),
      );
      fieldSources = {
        ...basicInfoResult.fieldSources,
        ...educationResult.fieldSources,
        ...workHistoryResult.fieldSources,
        ...skillsTargetingResult.fieldSources,
      };
      rejectedFields = [
        ...basicInfoResult.rejectedFields,
        ...educationResult.rejectedFields,
        ...workHistoryResult.rejectedFields,
        ...skillsTargetingResult.rejectedFields,
      ];
      usedAi = true;
    } catch (error) {
      console.error("Resume AI extraction failed:", error instanceof Error ? error.message : error);
      warning = "Resume saved, but AI extraction was unavailable. JobPilot used the standard structured fallback instead.";
    }

    const extracted = mergeExtractedResumeInfo(aiExtraction, heuristicExtraction);
    const extractedFields = Object.entries(extracted)
      .filter(([, value]) => (Array.isArray(value) ? value.length > 0 : Boolean(value)))
      .map(([field]) => field);

    console.info("Resume extraction summary", {
      textLength: preparedResume.cleanedText.length,
      usedAi,
      extractedFields,
      rejectedFields,
      fieldSources,
      extractedEducationFields: extractedFields.filter((field) =>
        [
          "school",
          "degreeLevel",
          "major",
          "minor",
          "gpa",
          "educationStartMonth",
          "educationStartYear",
          "graduationMonth",
          "graduationYear",
          "transcriptAvailable",
          "relevantCoursework",
        ].includes(field),
      ),
      extractedWorkHistoryCount: extracted.experienceEntries?.length ?? 0,
    });

    if (countExtractedValues(extracted) > 0) {
      const [profileResult, preferencesResult] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("user_preferences").select("*").eq("user_id", user.id).maybeSingle(),
      ]);

      const merged = mergeBasicInfoIntoProfile({
        profile: (profileResult.data as ProfileRow | null) ?? null,
        preferences: (preferencesResult.data as UserPreferencesRow | null) ?? null,
        extracted,
        fieldSources,
        userId: user.id,
        email: user.email ?? null,
      });

      console.info("Resume merge decision", {
        appliedFields: merged.appliedFields,
        skippedFields: merged.skippedFields,
        mergedBasicFields: merged.appliedFields.filter((field) => !field.startsWith("fullName")),
        mergedEducationFields: merged.appliedFields.filter((field) =>
          [
            "school",
            "degreeLevel",
            "major",
            "minor",
            "gpa",
            "educationStartMonth",
            "educationStartYear",
            "graduationMonth",
            "graduationYear",
            "transcriptAvailable",
            "relevantCoursework",
          ].includes(field),
        ),
        mergedWorkHistoryField: merged.appliedFields.includes("experienceEntries"),
        mergedWorkHistoryCount:
          merged.profilePayload.application_profile?.experienceEntries?.length ?? 0,
        mergedWorkHistoryEntries:
          merged.profilePayload.application_profile?.experienceEntries?.map((entry) => ({
            company: entry.company,
            jobTitle: entry.jobTitle,
            startMonth: entry.startMonth,
            startYear: entry.startYear,
            endMonth: entry.endMonth,
            endYear: entry.endYear,
            isCurrent: entry.isCurrent,
            location: entry.location,
            bulletPoints: entry.bulletPoints,
          })) ?? [],
        mergedSkillsTargetingFields: merged.appliedFields.filter((field) =>
          [
            "linkedinUrl",
            "portfolioUrl",
            "githubUrl",
            "skills",
            "languages",
            "languageEntries",
            "roleAreas",
            "projectEntries",
            "certificationEntries",
            "certifications",
          ].includes(field),
        ),
      });

      const { error: profileError } = await supabase.from("profiles").upsert(merged.profilePayload, {
        onConflict: "id",
      });

      const { error: preferencesError } = await supabase
        .from("user_preferences")
        .upsert(merged.preferencesPayload, { onConflict: "user_id" });

      if (profileError || preferencesError) {
        warning = warning
          ? `${warning} Profile autofill could not be saved automatically.`
          : "Resume was read, but profile autofill could not be saved automatically.";
      } else {
        savedToBackend = true;
      }
    }

    return NextResponse.json({
      extracted,
      textLength: parsed.text.trim().length,
      warning,
      savedToBackend,
      usedAi,
    });
  } catch {
    return NextResponse.json(
      {
        error: "JobPilot could not read text from this PDF.",
        extracted: {},
        textLength: 0,
        savedToBackend: false,
        usedAi: false,
      },
      { status: 422 },
    );
  }
}
