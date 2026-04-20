import {
  degreeLevelOptions,
  getRoleAreaOptionsForMajor,
  languageOptions,
  majorOptions,
  monthOptions,
  noticePeriodOptions,
  opportunityTypeOptions,
  seasonOptions,
  workStyleOptions,
} from "@/lib/profile-options";
import type {
  CertificationEntry,
  ExperienceEntry,
  LanguageEntry,
  ProjectEntry,
} from "@/lib/types";

export type ExtractedResumeInfo = {
  fullName?: string;
  preferredName?: string;
  email?: string;
  phoneNumber?: string;
  phoneCountryCode?: string;
  phoneType?: string;
  location?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  county?: string;
  postalCode?: string;
  countryRegion?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
  githubUrl?: string;
  school?: string;
  degreeLevel?: string;
  major?: string;
  minor?: string;
  gpa?: string;
  educationStartMonth?: string;
  educationStartYear?: string;
  graduationMonth?: string;
  graduationYear?: string;
  transcriptAvailable?: string;
  relevantCoursework?: string;
  authorizedToWorkInUs?: string;
  requiresSponsorship?: string;
  opportunityType?: string;
  workStyle?: string;
  earliestStartDate?: string;
  targetCompensationStart?: string;
  targetCompensationUnit?: string;
  targetCompensationTop?: string;
  availableSeasons?: string[];
  availableHoursPerWeek?: string;
  willingToRelocate?: string;
  willingToTravel?: string;
  noticePeriod?: string;
  preferredState?: string;
  preferredCity?: string;
  skills?: string[];
  languages?: string[];
  languageEntries?: LanguageEntry[];
  roleAreas?: string[];
  certificationEntries?: CertificationEntry[];
  certifications?: string;
  projectEntries?: ProjectEntry[];
  experienceEntries?: ExperienceEntry[];
  professionalSummary?: string;
};

export type PreparedResumeText = {
  cleanedText: string;
  sections: {
    contact: string;
    summary: string;
    education: string;
    experience: string;
    projects: string;
    skills: string;
    certifications: string;
    languages: string;
  };
};

export type ExperienceBlock = {
  blockId: string;
  lines: string[];
  text: string;
};

const curatedSkillKeywords = [
  "Python",
  "JavaScript",
  "TypeScript",
  "React",
  "Next.js",
  "Node.js",
  "SQL",
  "PostgreSQL",
  "Supabase",
  "AWS",
  "Docker",
  "Kubernetes",
  "Java",
  "C++",
  "C#",
  "Go",
  "Ruby",
  "Swift",
  "Excel",
  "Tableau",
  "Power BI",
  "Machine Learning",
  "Data Analysis",
  "Data Engineering",
  "Project Management",
  "Figma",
];

const headingMatchers = [
  /^(contact|header)$/i,
  /^(education|academic background)$/i,
  /^(experience|work experience|professional experience|employment history|relevant experience|internship|internships|research experience)$/i,
  /^(projects|selected projects|academic projects|project experience)$/i,
  /^(skills|technical skills|core skills)$/i,
  /^(certifications|licenses|certifications and licenses)$/i,
  /^(languages)$/i,
  /^(summary|profile|objective)$/i,
  /^leadership\s*(?:&|and)\s*activities$/i,
  /^(leadership|activities|campus involvement|awards|publications)$/i,
];

const monthTokenPattern = monthOptions.map((month) => month.label.slice(0, 3)).join("|");
const invalidSchoolPattern =
  /\b(student|full[- ]time|experience|seeking|internship|skills|projects|developer|engineer)\b/i;
const activityPattern =
  /leadership|activities|student organization|volunteer|club|association|competition|campus/i;
const bulletVerbPattern =
  /^(built|developed|created|designed|led|managed|improved|supported|analyzed|implemented|collaborated|worked|researched|maintain|prepared|handled|verified|coordinated)\b/i;
const experienceSectionPatterns = [
  /^experience$/i,
  /^work experience$/i,
  /^professional experience$/i,
  /^employment history$/i,
  /^relevant experience$/i,
  /^internship$/i,
  /^internship experience$/i,
  /^internships$/i,
];
const educationSectionPatterns = [
  /^education$/i,
  /^academic background$/i,
  /^education\s*&\s*coursework$/i,
  /^education and coursework$/i,
  /^university\s*\/\s*school$/i,
];

function cleanText(text: string) {
  return text
    .replace(/\r/g, "\n")
    .replace(/\u0000/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function normalizeWrappedLines(text: string) {
  const lines = cleanText(text).split("\n");
  const merged: string[] = [];

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();

    if (!line) {
      if (merged[merged.length - 1] !== "") {
        merged.push("");
      }
      return;
    }

    const previous = merged[merged.length - 1] ?? "";
    const next = lines[index + 1]?.trim() ?? "";
    const shouldJoinPrevious =
      Boolean(previous) &&
      previous !== "" &&
      !isHeading(line) &&
      !isHeading(previous) &&
      !/[:.!?]$/.test(previous) &&
      !/^[-•*]/.test(line) &&
      !/^(?:[A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+){0,3}|[A-Z\s]{4,})$/.test(line) &&
      /^[a-z0-9(]/.test(line) &&
      !/^\(?\d{3}\)?[-\s.]?\d{3}/.test(line) &&
      !/@/.test(line);

    if (shouldJoinPrevious) {
      merged[merged.length - 1] = `${previous} ${line}`.replace(/\s+/g, " ").trim();
      return;
    }

    merged.push(line);

    if (next === "" && merged[merged.length - 1] !== "") {
      // Preserve deliberate section gaps without multiplying blank lines.
    }
  });

  return merged.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function getLines(text: string) {
  return normalizeWrappedLines(text)
    .split("\n")
    .map((line) => line.trim().replace(/^[-•*]\s*/, ""))
    .filter((line) => line.length >= 2 && line.length <= 180);
}

function unique(values: string[]) {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)));
}

function uniqueCaseInsensitive(values: string[]) {
  const seen = new Set<string>();

  return values.filter((value) => {
    const normalized = value.trim().toLowerCase();

    if (!normalized || seen.has(normalized)) {
      return false;
    }

    seen.add(normalized);
    return true;
  });
}

function isHeading(line: string) {
  return headingMatchers.some((pattern) => pattern.test(line));
}

function getSectionLines(lines: string[], patterns: RegExp[], maxLines = 80) {
  const start = lines.findIndex((line) => patterns.some((pattern) => pattern.test(line)));

  if (start === -1) {
    return [];
  }

  const followingLines = lines.slice(start + 1);
  const nextHeadingIndex = followingLines.findIndex((line) => isHeading(line));

  return followingLines.slice(0, nextHeadingIndex === -1 ? maxLines : nextHeadingIndex);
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

function extractUrl(text: string, hostPattern: RegExp) {
  const urls = text.match(/https?:\/\/[^\s)<>"']+/gi) ?? [];
  return urls.find((url) => hostPattern.test(url)) ?? "";
}

function monthValueFromLabel(label?: string) {
  if (!label) {
    return "";
  }

  return (
    monthOptions.find((month) =>
      month.label.toLowerCase().startsWith(label.slice(0, 3).toLowerCase()),
    )?.value ?? ""
  );
}

function seasonValueToMonth(label?: string) {
  if (!label) {
    return "";
  }

  if (/spring/i.test(label)) {
    return "03";
  }
  if (/summer/i.test(label)) {
    return "06";
  }
  if (/fall|autumn/i.test(label)) {
    return "09";
  }
  if (/winter/i.test(label)) {
    return "12";
  }

  return "";
}

function parseDateRange(value: string) {
  const datePattern = new RegExp(
    `(?:(?<startMonth>${monthTokenPattern})[a-z]*\\s+)?(?<startYear>20\\d{2}|19\\d{2})\\s*(?:-|–|—|to)\\s*(?:(?<present>present|current)|(?:(?<endMonth>${monthTokenPattern})[a-z]*\\s+)?(?<endYear>20\\d{2}|19\\d{2}))`,
    "i",
  );
  const match = value.match(datePattern);

  if (match?.groups) {
    return {
      startMonth: monthValueFromLabel(match.groups.startMonth),
      startYear: match.groups.startYear ?? "",
      endMonth: monthValueFromLabel(match.groups.endMonth),
      endYear: match.groups.endYear ?? "",
      isCurrent: Boolean(match.groups.present),
    };
  }

  const seasonMatch = value.match(
    new RegExp(
      "(?:(?<startSeason>Spring|Summer|Fall|Autumn|Winter)\\s+)?(?<startYear>20\\d{2}|19\\d{2})\\s*(?:-|–|—|to|and)\\s*(?:(?<present>present|current|now)|(?:(?<endSeason>Spring|Summer|Fall|Autumn|Winter)\\s+)?(?<endYear>20\\d{2}|19\\d{2}))",
      "i",
    ),
  );

  if (seasonMatch?.groups) {
    return {
      startMonth: seasonValueToMonth(seasonMatch.groups.startSeason),
      startYear: seasonMatch.groups.startYear ?? "",
      endMonth: seasonValueToMonth(seasonMatch.groups.endSeason),
      endYear: seasonMatch.groups.endYear ?? "",
      isCurrent: Boolean(seasonMatch.groups.present),
    };
  }

  const yearOnlyMatch = value.match(
    new RegExp(
      "(?<startYear>20\\d{2}|19\\d{2})\\s*(?:-|–|—|to)\\s*(?:(?<present>present|current|now)|(?<endYear>20\\d{2}|19\\d{2}))",
      "i",
    ),
  );

  if (yearOnlyMatch?.groups) {
    return {
      startMonth: "",
      startYear: yearOnlyMatch.groups.startYear ?? "",
      endMonth: "",
      endYear: yearOnlyMatch.groups.endYear ?? "",
      isCurrent: Boolean(yearOnlyMatch.groups.present),
    };
  }

  return null;
}

function parseSingleMonthYear(value: string) {
  const match = value.match(
    new RegExp(`(?:(?<month>${monthTokenPattern})[a-z]*\\s+)?(?<year>20\\d{2}|19\\d{2})`, "i"),
  );

  if (!match?.groups) {
    return null;
  }

  return {
    month: monthValueFromLabel(match.groups.month),
    year: match.groups.year ?? "",
  };
}

function isValidSchoolCandidate(value: string) {
  const trimmed = value.trim();

  if (!trimmed || trimmed.length > 80) {
    return false;
  }

  if (invalidSchoolPattern.test(trimmed)) {
    return false;
  }

  if (/[.!?]/.test(trimmed)) {
    return false;
  }

  return /university|college|institute|school/i.test(trimmed);
}

function cleanSchoolName(value: string) {
  const trimmed = value
    .replace(/\b(Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\./g, "$1")
    .replace(/([a-z])([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*,\s*[A-Z]{2}\b)/g, "$1 $2")
    .replace(
      /([A-Za-z0-9)])((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4})/g,
      "$1 $2",
    )
    .replace(/\s{2,}/g, " ")
    .trim();

  const withoutLocation =
    trimmed.match(new RegExp("^(?<school>.+)\\s+[A-Z][a-z]+(?:\\s+[A-Z][a-z]+)*,\\s*[A-Z]{2}$"))?.groups
      ?.school ??
    trimmed.match(new RegExp("^(?<school>.+),\\s*[A-Z]{2}$"))?.groups?.school ??
    trimmed;

  const school = withoutLocation
    .replace(/\s+[—-]\s+.+$/u, "")
    .replace(/,\s*The State University of New York.*$/i, "")
    .replace(/\b(?:Bachelor|Master|Associate|Doctor|Ph\.?D|MBA|JD|MD)\b.*$/i, "")
    .replace(/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}.*$/i, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  const primarySegment = school.split(",")[0]?.trim() ?? "";
  const normalizedSchool = isValidSchoolCandidate(primarySegment) ? primarySegment : school;

  return isValidSchoolCandidate(normalizedSchool) ? normalizedSchool : "";
}

function sanitizeSkill(value: string) {
  const trimmed = value.trim();

  if (!trimmed || trimmed.length > 40) {
    return "";
  }

  if (/[.!?]/.test(trimmed) || trimmed.split(/\s+/).length > 4) {
    return "";
  }

  return trimmed;
}

function splitSkillTokens(value: string) {
  const stripped = value
    .replace(/^(languages|tools|frameworks|libraries|concepts|technologies|tech stack)[:\s-]*/i, "")
    .trim();

  if (!stripped) {
    return [];
  }

  return stripped
    .split(/[|,•·]/)
    .flatMap((token) => {
      const trimmed = token.trim();

      if (
        trimmed.includes("/") &&
        !/^https?:\/\//i.test(trimmed) &&
        !/\b(manager|designer|cashier|barista|engineer|analyst)\b/i.test(trimmed)
      ) {
        return trimmed.split("/").map((part) => part.trim());
      }

      return [trimmed];
    })
    .map((token) => token.replace(/\s{2,}/g, " ").trim())
    .filter(Boolean);
}

function sanitizeProjectName(value: string) {
  const trimmed = value.trim();

  if (!trimmed || trimmed.length > 90) {
    return "";
  }

  if (bulletVerbPattern.test(trimmed) || isHeading(trimmed) || /https?:\/\//i.test(trimmed)) {
    return "";
  }

  return trimmed;
}

function sanitizeTitle(value: string) {
  const trimmed = value.trim();

  if (!trimmed || trimmed.length > 80) {
    return "";
  }

  if (parseDateRange(trimmed) || bulletVerbPattern.test(trimmed) || activityPattern.test(trimmed)) {
    return "";
  }

  if (/university|college|school/i.test(trimmed) && /student/i.test(trimmed)) {
    return "";
  }

  return trimmed;
}

function sanitizeCompany(value: string) {
  const trimmed = value.trim();

  if (!trimmed || trimmed.length > 90) {
    return "";
  }

  if (parseDateRange(trimmed) || bulletVerbPattern.test(trimmed) || /[.!?]/.test(trimmed)) {
    return "";
  }

  return trimmed;
}

function sanitizeLocation(value: string) {
  const trimmed = value.trim().replace(/^[|•·,-\s]+/, "");

  if (!trimmed || trimmed.length > 60) {
    return "";
  }

  if (parseDateRange(trimmed) || /https?:\/\//i.test(trimmed) || bulletVerbPattern.test(trimmed)) {
    return "";
  }

  return trimmed;
}

function repairCompressedEducationLine(value: string) {
  return value
    .replace(/\b(Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\./g, "$1")
    .replace(
      /([A-Za-z0-9)])((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4})/g,
      "$1 $2",
    )
    .replace(/([a-z])([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*,\s*[A-Z]{2}\b)/g, "$1 $2")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function isBulletLine(value: string) {
  return /^[•*-]/.test(value.trim()) || bulletVerbPattern.test(value.trim());
}

function looksLikeLocationText(value: string) {
  const trimmed = value.trim();

  if (!trimmed) {
    return false;
  }

  return /remote|hybrid|[A-Z]{2}$|[A-Za-z .'-]+,\s*[A-Z]{2}$/i.test(trimmed);
}

function stripDateRangeFromLine(value: string) {
  return value
    .replace(
      /([a-z])((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Spring|Summer|Fall|Autumn|Winter)[a-z]*\s+\d{4})/g,
      "$1 $2",
    )
    .replace(
      new RegExp(
        `(?:(?:${monthTokenPattern}|Spring|Summer|Fall|Autumn|Winter)[a-z]*\\s+)?(?:20\\d{2}|19\\d{2})\\s*(?:-|–|—|to|and)\\s*(?:(?:present|current|now)|(?:(?:${monthTokenPattern}|Spring|Summer|Fall|Autumn|Winter)[a-z]*\\s+)?(?:20\\d{2}|19\\d{2}))`,
        "ig",
      ),
      "",
    )
    .replace(/\s{2,}/g, " ")
    .replace(/^[|•·,\-–—\s]+|[|•·,\-–—\s]+$/g, "")
    .trim();
}

function repairCompressedExperienceLine(value: string) {
  return value
    .replace(
      /([a-z])((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Spring|Summer|Fall|Autumn|Winter)[a-z]*\s+\d{4})/g,
      "$1 $2",
    )
    .replace(/([a-z])([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*,\s*[A-Z]{2}\b)/g, "$1 $2")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function parseInlineExperienceHeader(value: string) {
  const normalized = stripDateRangeFromLine(repairCompressedExperienceLine(value));

  if (!normalized) {
    return null;
  }

  const dashPipeMatch = normalized.match(
    /^(.+?)\s+[—–-]\s+(.+?)\s+\|\s+(.+)$/u,
  );

  if (dashPipeMatch) {
    return {
      company: sanitizeCompany(dashPipeMatch[1] ?? ""),
      jobTitle: sanitizeTitle(dashPipeMatch[2] ?? ""),
      location: sanitizeLocation(dashPipeMatch[3] ?? ""),
    };
  }

  const pipeSegments = normalized
    .split(/\s+\|\s+/)
    .map((segment) => segment.trim())
    .filter(Boolean);

  if (pipeSegments.length >= 2) {
    const [leftSegment, ...restSegments] = pipeSegments;
    const dashMatch = leftSegment?.match(/^(.+?)\s+[—–-]\s+(.+)$/u);

    if (dashMatch) {
      return {
        company: sanitizeCompany(dashMatch[1] ?? ""),
        jobTitle: sanitizeTitle(dashMatch[2] ?? ""),
        location: sanitizeLocation(restSegments.join(", ")),
      };
    }
  }

  return null;
}

function getExperienceSectionLines(lines: string[]) {
  return getSectionLines(lines, experienceSectionPatterns, 110);
}

function getEducationSectionLines(lines: string[]) {
  return getSectionLines(lines, educationSectionPatterns, 32).map((line) =>
    repairCompressedEducationLine(line),
  );
}

function isExperienceHeaderLine(value: string) {
  const trimmed = value.trim();

  if (!trimmed || trimmed.length > 140) {
    return false;
  }

  if (
    isHeading(trimmed) ||
    isBulletLine(trimmed) ||
    /https?:\/\//i.test(trimmed) ||
    /[.!?]$/.test(trimmed) ||
    trimmed.split(/\s+/).length > 12
  ) {
    return false;
  }

  return true;
}

function getExperienceBlockStart(lines: string[], dateIndex: number) {
  let start = dateIndex;
  const previousLine = lines[dateIndex - 1] ?? "";
  const previousPreviousLine = lines[dateIndex - 2] ?? "";

  if (isExperienceHeaderLine(previousLine)) {
    start = dateIndex - 1;
  }

  if (
    start === dateIndex - 1 &&
    isExperienceHeaderLine(previousPreviousLine) &&
    !looksLikeLocationText(previousPreviousLine)
  ) {
    start = dateIndex - 2;
  }

  return Math.max(start, 0);
}

function inferEmploymentType(text: string) {
  if (/intern/i.test(text)) {
    return "Internship";
  }
  if (/contract|consultant/i.test(text)) {
    return "Contract / Temporary";
  }
  if (/co-op/i.test(text)) {
    return "Co-op";
  }
  if (/research/i.test(text)) {
    return "Fellowship / Research";
  }
  if (/part[- ]time/i.test(text)) {
    return "Part-time";
  }

  return "";
}

function splitOrganizationLine(value: string) {
  const normalized = value
    .replace(/([a-z])((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4})/g, "$1 $2")
    .replace(/([a-z])([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*,\s*[A-Z]{2}\b)/g, "$1 $2")
    .replace(/\s{2,}/g, " ")
    .trim();
  const pieces = normalized
    .split(/\s+[|•·]\s+/)
    .map((piece) => piece.trim())
    .filter(Boolean);

  if (pieces.length >= 2) {
    return {
      company: sanitizeCompany(pieces[0] ?? ""),
      location: sanitizeLocation(pieces.slice(1).join(", ")),
    };
  }

  const trailingLocationMatch = normalized.match(
    new RegExp(
      "^(?<company>.+?)\\s+(?<location>[A-Z][a-z]+(?:\\s+[A-Z][a-z]+)*,\\s*[A-Z]{2})$",
    ),
  );

  if (trailingLocationMatch) {
    const rawCompany = sanitizeCompany(trailingLocationMatch.groups?.company ?? "");
    const rawLocation = sanitizeLocation(trailingLocationMatch.groups?.location ?? "");
    const companySpillMatch = rawLocation.match(
      /^(Research|Labs?|Laboratories|Technologies|Systems|Solutions|Studios?|Group|Partners|Analytics|Capital|Ventures|Media|Consulting)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*,\s*[A-Z]{2})$/i,
    );

    if (companySpillMatch) {
      return {
        company: sanitizeCompany(`${rawCompany} ${companySpillMatch[1] ?? ""}`),
        location: sanitizeLocation(companySpillMatch[2] ?? ""),
      };
    }

    return {
      company: rawCompany,
      location: rawLocation,
    };
  }

  const commaPieces = normalized.split(",").map((piece) => piece.trim()).filter(Boolean);

  if (commaPieces.length >= 2 && /remote|[A-Z]{2}$|[A-Za-z ]+,?\s*[A-Z]{2}$/i.test(normalized)) {
    return {
      company: sanitizeCompany(commaPieces[0] ?? ""),
      location: sanitizeLocation(commaPieces.slice(1).join(", ")),
    };
  }

  return {
    company: sanitizeCompany(normalized),
    location: "",
  };
}

function extractHeaderInfo(lines: string[], text: string) {
  const headerLines = lines.slice(0, 8);
  const fullName =
    headerLines.find(
      (line) =>
        /^[A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+){1,3}$/.test(line) &&
        !/resume|curriculum|profile|summary|education|experience/i.test(line),
    ) ?? "";
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ?? "";
  const phoneMatch =
    text.match(/\+\d{1,3}[\s.-]?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3,4}[\s.-]?\d{3,4}/) ??
    text.match(/(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}/);
  const phoneNumber = phoneMatch?.[0] ?? "";
  const phoneCountryCode = phoneNumber.match(/^\+\d{1,3}/)?.[0] ?? "";
  const linkedinUrl = extractUrl(text, /linkedin\.com/i);
  const githubUrl = extractUrl(text, /github\.com/i);
  const urls = text.match(/https?:\/\/[^\s)<>"']+/gi) ?? [];
  const portfolioUrl = urls.find((url) => !/linkedin\.com|github\.com/i.test(url)) ?? "";

  return {
    fullName,
    email,
    phoneNumber,
    phoneCountryCode,
    linkedinUrl,
    githubUrl,
    portfolioUrl,
  };
}

function extractFullNameFromContactText(value: string) {
  const trimmed = value
    .replace(/([a-z])((?:Email|Mobile|Phone|LinkedIn|GitHub|Portfolio)\b)/g, "$1 $2")
    .trim();

  if (!trimmed) {
    return "";
  }

  const nameLine = trimmed
    .split("\n")
    .map((line) => line.trim())
    .find(
      (line) =>
        /^[A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+){1,3}$/.test(line) &&
        !/resume|curriculum|profile|summary|education|experience|linkedin|github|portfolio|email|phone|mobile/i.test(
          line,
        ) &&
        !/,\s*[A-Z]{2}\b/.test(line),
    );

  if (nameLine) {
    return nameLine;
  }

  const prefix = trimmed
    .split(/\b(?:email|mobile|phone|linkedin|github|portfolio)\b|https?:\/\/|www\./i)[0]
    ?.trim() ?? "";

  const match = prefix.match(/([A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+){1,3})/);
  return match?.[1]?.trim() ?? "";
}

function extractEducation(lines: string[]) {
  const educationLines = getEducationSectionLines(lines);
  const schoolIndexes = educationLines
    .map((line, index) => (cleanSchoolName(line) ? index : -1))
    .filter((index) => index !== -1);
  const blockStart = schoolIndexes[0] ?? 0;
  const nextBlockStart = schoolIndexes.find((index) => index > blockStart) ?? educationLines.length;
  const primaryEducationLines = educationLines.slice(blockStart, nextBlockStart).filter(Boolean);
  const educationText = primaryEducationLines.join("\n");
  const squashed = educationText.replace(/\s+/g, " ");
  const school =
    primaryEducationLines.map((line) => cleanSchoolName(line)).find(Boolean) ??
    "";
  const degreeLine =
    primaryEducationLines.find((line) => /bachelor|master|associate|doctor|ph\.?d|mba|major|minor|gpa/i.test(line)) ??
    squashed;
  const degreeLevel = normalizeDegree(degreeLine);
  const major = findMatchingOption(degreeLine, majorOptions);
  const minorMatch = squashed.match(/minor(?: in)?[:\s]+([A-Za-z/& .-]+)/i);
  const minor = minorMatch ? findMatchingOption(minorMatch[1] ?? "", majorOptions) : "";
  const gpaMatch = squashed.match(/\bGPA[:\s]*([0-4](?:\.\d{1,2})?)\b/i);
  const dateLine = primaryEducationLines.find((line) => parseDateRange(line)) ?? "";
  const range = dateLine ? parseDateRange(dateLine) : null;
  const dateParts = dateLine.split(/\s*(?:-|–|—|to)\s*/);
  const startPoint = dateParts[0] ? parseSingleMonthYear(dateParts[0]) : null;
  const endPoint = dateParts[1] ? parseSingleMonthYear(dateParts[1]) : null;
  const graduationMatch = squashed.match(
    /(?:graduat(?:ed|ion)|expected|class of)[^A-Z0-9]*(?:(January|February|March|April|May|June|July|August|September|October|November|December)\s+)?(20\d{2})/i,
  );
  const startYear = range?.startYear ?? startPoint?.year ?? "";
  const startMonth = range?.startMonth ?? startPoint?.month ?? "";
  const graduationYear = graduationMatch?.[2] ?? range?.endYear ?? endPoint?.year ?? "";
  const graduationMonth =
    monthValueFromLabel(graduationMatch?.[1]) || range?.endMonth || endPoint?.month || "";
  const courseworkStart = primaryEducationLines.findIndex((line) => /^relevant coursework/i.test(line));
  const relevantCoursework =
    courseworkStart === -1
      ? ""
      : primaryEducationLines
          .slice(courseworkStart, courseworkStart + 3)
          .join(" ")
          .replace(/^relevant coursework[:\s-]*/i, "")
          .trim();

  return {
    school,
    degreeLevel,
    major,
    minor,
    gpa: gpaMatch?.[1] ?? "",
    educationStartMonth: startMonth,
    educationStartYear: startYear,
    graduationMonth,
    graduationYear,
    relevantCoursework,
  };
}

function extractExperienceBlocks(lines: string[]): ExperienceBlock[] {
  const experienceLines = getExperienceSectionLines(lines);

  if (experienceLines.length === 0) {
    return [];
  }

  const anchors = new Set<number>();

  experienceLines.forEach((line, index) => {
    if (parseDateRange(line)) {
      anchors.add(getExperienceBlockStart(experienceLines, index));
      return;
    }

    if (parseDateRange(`${line} ${experienceLines[index + 1] ?? ""}`) && isExperienceHeaderLine(line)) {
      anchors.add(index);
    }
  });

  const starts = Array.from(anchors).sort((left, right) => left - right);

  return starts
    .map((start, index) => {
      const end = starts[index + 1] ?? experienceLines.length;
      const blockLines = experienceLines
        .slice(start, end)
        .filter((line) => !isHeading(line))
        .map((line) => repairCompressedExperienceLine(line.trim()))
        .filter(Boolean);

      if (blockLines.length < 2) {
        return null;
      }

      return {
        blockId: `experience-block-${index + 1}`,
        lines: blockLines,
        text: blockLines.join("\n"),
      } satisfies ExperienceBlock;
    })
    .filter((block): block is ExperienceBlock => Boolean(block));
}

function buildExperienceEntryFromBlock(block: ExperienceBlock, index: number) {
  const exactDateIndex = block.lines.findIndex((line) => Boolean(parseDateRange(line)));
  const combinedDateIndex =
    exactDateIndex === -1
      ? block.lines.findIndex((line, lineIndex) =>
          Boolean(parseDateRange(`${line} ${block.lines[lineIndex + 1] ?? ""}`)),
        )
      : -1;
  const dateIndex = exactDateIndex !== -1 ? exactDateIndex : combinedDateIndex;

  if (dateIndex === -1) {
    return null;
  }

  const sameLineDates = exactDateIndex !== -1 ? parseDateRange(block.lines[dateIndex] ?? "") : null;
  const nextLineDates =
    sameLineDates || combinedDateIndex === -1
      ? null
      : parseDateRange(`${block.lines[dateIndex] ?? ""} ${block.lines[dateIndex + 1] ?? ""}`);
  const dates = sameLineDates ?? nextLineDates;

  if (!dates) {
    return null;
  }

  const dateCarrierLine = block.lines[dateIndex] ?? "";
  const headerLines = block.lines.slice(0, sameLineDates ? dateIndex : dateIndex + 1);
  const cleanedDateCarrier =
    stripDateRangeFromLine(dateCarrierLine) ||
    dateCarrierLine
      .replace(
        /(?:(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Spring|Summer|Fall|Autumn|Winter)[a-z]*\s+)?(?:20\d{2}|19\d{2}).*$/i,
        "",
      )
      .trim();
  const mergedHeaderLines = [...headerLines, cleanedDateCarrier].filter(Boolean);

  let jobTitle = "";
  let company = "";
  let location = "";

  if (mergedHeaderLines.length >= 2) {
    const firstLine = mergedHeaderLines[0] ?? "";
    const secondLine = mergedHeaderLines[1] ?? "";

    if (looksLikeLocationText(firstLine) || /,\s*[A-Z]{2}$/.test(firstLine)) {
      const organization = splitOrganizationLine(firstLine);
      company = organization.company;
      location = organization.location;
      jobTitle = sanitizeTitle(secondLine);
    } else {
      jobTitle = sanitizeTitle(firstLine);
      const organization = splitOrganizationLine(mergedHeaderLines.slice(1).join(" | "));
      company = organization.company;
      location = organization.location;
    }
  } else if (mergedHeaderLines.length === 1) {
    const headerLine = mergedHeaderLines[0] ?? "";
    const inlineHeader = parseInlineExperienceHeader(headerLine);

    if (inlineHeader) {
      jobTitle = inlineHeader.jobTitle;
      company = inlineHeader.company;
      location = inlineHeader.location;
    } else if (/\s+(at|@)\s+/i.test(headerLine)) {
      const splitMatch = headerLine.match(/(.+?)\s+(?:at|@)\s+(.+)/i);
      jobTitle = sanitizeTitle(splitMatch?.[1] ?? "");
      const organization = splitOrganizationLine(splitMatch?.[2] ?? "");
      company = organization.company;
      location = organization.location;
    } else {
      const pieces = headerLine
        .split(/\s+[|•·]\s+|\s+[—–-]\s+/)
        .map((piece) => piece.trim())
        .filter(Boolean);

      if (pieces.length >= 3 && looksLikeLocationText(pieces[pieces.length - 1] ?? "")) {
        jobTitle = sanitizeTitle(pieces[0] ?? "");
        company = sanitizeCompany(pieces[1] ?? "");
        location = sanitizeLocation(pieces.slice(2).join(", "));
      } else if (pieces.length >= 2) {
        jobTitle = sanitizeTitle(pieces[0] ?? "");
        company = sanitizeCompany(pieces[1] ?? "");
      }
    }
  }

  if (!jobTitle || !company || jobTitle.toLowerCase() === company.toLowerCase()) {
    return null;
  }

  const bulletPoints = block.lines
    .slice(dateIndex + (sameLineDates ? 1 : 2))
    .filter(
      (line) =>
        !parseDateRange(line) &&
        !isHeading(line) &&
        !/https?:\/\//i.test(line),
    )
    .slice(0, 4)
    .join("\n")
    .trim();

  return {
    id: `extracted-experience-${index}-${dates.startYear}`,
    jobTitle,
    company,
    location,
    employmentType: inferEmploymentType(block.text),
    startMonth: dates.startMonth,
    startYear: dates.startYear,
    endMonth: dates.endMonth,
    endYear: dates.endYear,
    isCurrent: dates.isCurrent,
    canContactEmployer: "Ask me first",
    reasonForLeaving: "",
    bulletPoints,
  } satisfies ExperienceEntry;
}

function extractExperienceEntries(lines: string[]) {
  return extractExperienceBlocks(lines)
    .map((block, index) => buildExperienceEntryFromBlock(block, index))
    .filter((entry): entry is NonNullable<ReturnType<typeof buildExperienceEntryFromBlock>> => Boolean(entry))
    .sort((left, right) => Number(right.startYear || 0) - Number(left.startYear || 0));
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

function isHighConfidenceExperienceEntry(entry: ExperienceEntry) {
  const normalizedTitle = entry.jobTitle.trim().toLowerCase();
  const normalizedCompany = entry.company.trim().toLowerCase();
  const normalizedLocation = entry.location.trim();

  if (!normalizedTitle || !normalizedCompany) {
    return false;
  }

  if (
    normalizedTitle.includes(normalizedCompany) ||
    /,\s*[A-Z]{2}$/.test(entry.jobTitle) ||
    /remote/i.test(entry.jobTitle)
  ) {
    return false;
  }

  if (entry.jobTitle.trim().split(/\s+/).length > 8 || entry.company.trim().split(/\s+/).length > 8) {
    return false;
  }

  if (normalizedLocation) {
    if (!looksLikeLocationText(normalizedLocation)) {
      return false;
    }

    if (containsLikelyRoleWords(normalizedLocation) || containsLikelyEmployerWords(normalizedLocation)) {
      return false;
    }
  }

  return true;
}

function extractProjects(lines: string[]) {
  const projectLines = getSectionLines(
    lines,
    [/^projects$/i, /^selected projects$/i, /^academic projects$/i, /^project experience$/i],
    60,
  );

  if (projectLines.length === 0) {
    return [];
  }

  const entries: ProjectEntry[] = [];
  let index = 0;

  while (index < projectLines.length) {
    const line = projectLines[index] ?? "";
    const firstLineSegments = line.split(/\s+\|\s+/).map((segment) => segment.trim()).filter(Boolean);
    const inlineProjectName = sanitizeProjectName(
      firstLineSegments[0]?.replace(/\((?:in progress|ongoing|current)\)/i, "").trim() ?? "",
    );
    const nextLines = projectLines.slice(index + 1, index + 6);
    const looksLikeProjectHeader =
      Boolean(inlineProjectName || sanitizeProjectName(line)) &&
      (line.includes("|") ||
        nextLines.some(
          (item) =>
            parseDateRange(item) ||
            /github|demo|technologies|tech stack|built with/i.test(item) ||
            /https?:\/\//i.test(item) ||
            bulletVerbPattern.test(item),
        ));

    if (!looksLikeProjectHeader) {
      index += 1;
      continue;
    }

    const nextHeaderOffset = projectLines
      .slice(index + 1)
      .findIndex((item, itemIndex) => {
        const lookahead = projectLines.slice(index + itemIndex + 2, index + itemIndex + 7);
        return (
          Boolean(
            sanitizeProjectName(
              item.split(/\s+\|\s+/)[0]?.replace(/\((?:in progress|ongoing|current)\)/i, "").trim() ?? item,
            ),
          ) &&
          (item.includes("|") ||
            lookahead.some(
              (lineItem) =>
                parseDateRange(lineItem) ||
                /github|demo|technologies|tech stack|built with/i.test(lineItem) ||
                /https?:\/\//i.test(lineItem) ||
                bulletVerbPattern.test(lineItem),
            ))
        );
      });
    const block = projectLines.slice(
      index,
      nextHeaderOffset === -1 ? projectLines.length : index + 1 + nextHeaderOffset,
    );
    const headerSegments = (block[0] ?? "").split(/\s+\|\s+/).map((segment) => segment.trim()).filter(Boolean);
    const headerText = headerSegments[0] ?? "";
    const projectName = sanitizeProjectName(
      headerText.replace(/\((?:in progress|ongoing|current)\)/i, "").trim(),
    );
    const blockText = block.join(" ");
    const dateLine = block.find((item) => parseDateRange(item)) ?? "";
    const dateRange = dateLine ? parseDateRange(dateLine) : null;
    const roleMatch = blockText.match(/role[:\s-]+([^|•·]+)/i);
    const techMatch = blockText.match(/(?:technologies|tech stack|built with)[:\s-]+([^|]+)/i);
    const githubUrl = extractUrl(blockText, /github\.com/i);
    const urls = blockText.match(/https?:\/\/[^\s)<>"']+/gi) ?? [];
    const demoUrl =
      urls.find((url) => !/github\.com/i.test(url)) ?? "";
    const bulletPoints = block
      .slice(1)
      .filter(
        (item) =>
          !parseDateRange(item) &&
          !/role[:\s-]+/i.test(item) &&
          !/(technologies|tech stack|built with)[:\s-]+/i.test(item) &&
          !/https?:\/\//i.test(item),
      )
      .join("\n");

    if (projectName) {
      entries.push({
        id: `extracted-project-${index}`,
        projectName,
        role: sanitizeTitle(roleMatch?.[1] ?? ""),
        techStack: headerSegments[1]?.trim() ?? techMatch?.[1]?.trim() ?? "",
        startMonth: dateRange?.startMonth ?? "",
        startYear: dateRange?.startYear ?? "",
        endMonth: dateRange?.endMonth ?? "",
        endYear: dateRange?.endYear ?? "",
        isCurrent: dateRange?.isCurrent ?? /\((?:in progress|ongoing|current)\)/i.test(headerText),
        githubUrl,
        demoUrl,
        bulletPoints,
      });
    }

    index += block.length || 1;
  }

  return entries;
}

function extractSkills(lines: string[], text: string) {
  const skillsLines = getSectionLines(lines, [/^skills$/i, /^technical skills$/i, /^core skills$/i], 20);
  const sectionSkills = unique(
    skillsLines
      .flatMap((line) => splitSkillTokens(line.replace(/^(technical skills|skills|core skills)[:\s-]*/i, "")))
      .map((value) => sanitizeSkill(value)),
  );
  const curatedSkills = curatedSkillKeywords.filter((skill) =>
    new RegExp(
      `(^|[^A-Za-z0-9+.#-])${skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[^A-Za-z0-9+.#-])`,
      "i",
    ).test(text),
  );

  return uniqueCaseInsensitive([...sectionSkills, ...curatedSkills]).slice(0, 24);
}

function extractLanguages(lines: string[]) {
  const languageLines = getSectionLines(lines, [/^languages$/i], 12);

  if (languageLines.length === 0) {
    return {
      languages: [] as string[],
      languageEntries: [] as LanguageEntry[],
    };
  }

  const supportedLanguages = languageOptions.filter((language) => language !== "None" && language !== "Other");
  const entries = unique(languageLines)
    .map((line) => {
      const language = supportedLanguages.find((option) =>
        new RegExp(`\\b${option.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(line),
      );

      if (!language) {
        return null;
      }

      let proficiency = "";

      if (/native|bilingual/i.test(line)) {
        proficiency = "Native / Bilingual";
      } else if (/professional|fluent/i.test(line)) {
        proficiency = "Professional";
      } else if (/conversational|intermediate/i.test(line)) {
        proficiency = "Conversational";
      } else if (/basic|elementary/i.test(line)) {
        proficiency = "Basic";
      }

      return {
        language,
        proficiency,
      } satisfies LanguageEntry;
    })
    .filter((entry): entry is LanguageEntry => Boolean(entry));

  return {
    languages: entries.map((entry) => entry.language),
    languageEntries: entries,
  };
}

function parseCertificationDates(text: string) {
  const issueMatch =
    text.match(
      new RegExp(`(?:issued|issue date)[:\\s-]*(?<month>${monthTokenPattern})[a-z]*\\s+(?<year>20\\d{2}|19\\d{2})`, "i"),
    ) ??
    text.match(
      new RegExp(`(?<month>${monthTokenPattern})[a-z]*\\s+(?<year>20\\d{2}|19\\d{2})\\s*(?:-|–|—)`, "i"),
    );
  const expireMatch =
    text.match(
      new RegExp(`(?:expires|expire date|valid through)[:\\s-]*(?<month>${monthTokenPattern})[a-z]*\\s+(?<year>20\\d{2}|19\\d{2})`, "i"),
    ) ??
    text.match(
      new RegExp(`(?:-|–|—)\\s*(?<month>${monthTokenPattern})[a-z]*\\s+(?<year>20\\d{2}|19\\d{2})`, "i"),
    );

  return {
    issueDate:
      issueMatch?.groups?.year && issueMatch.groups.month
        ? `${issueMatch.groups.year}-${monthValueFromLabel(issueMatch.groups.month)}`
        : "",
    expireDate:
      expireMatch?.groups?.year && expireMatch.groups.month
        ? `${expireMatch.groups.year}-${monthValueFromLabel(expireMatch.groups.month)}`
        : "",
  };
}

function extractCertifications(lines: string[]) {
  const certificationLines = getSectionLines(
    lines,
    [/^certifications$/i, /^licenses$/i, /^certifications and licenses$/i],
    20,
  );

  if (certificationLines.length === 0) {
    return {
      certifications: "",
      certificationEntries: [] as CertificationEntry[],
    };
  }

  const entries = certificationLines
    .map((line, index) => {
      const dates = parseCertificationDates(line);
      const certificateNumber =
        line.match(/\b(?:ID|No\.?|Number|#)[:\s-]*([A-Z0-9-]+)/i)?.[1] ?? "";
      const certificationName = line
        .replace(/\b(?:ID|No\.?|Number|#)[:\s-]*[A-Z0-9-]+\b/gi, "")
        .replace(
          new RegExp(
            `(?:issued|issue date|expires|expire date|valid through)[:\\s-]*(?:${monthTokenPattern})[a-z]*\\s+(?:20\\d{2}|19\\d{2})`,
            "gi",
          ),
          "",
        )
        .replace(new RegExp(`(?:${monthTokenPattern})[a-z]*\\s+(?:20\\d{2}|19\\d{2})`, "gi"), "")
        .replace(/\s{2,}/g, " ")
        .replace(/[|•·-]+$/g, "")
        .trim();

      if (!certificationName || certificationName.length > 120 || /[.!?]/.test(certificationName)) {
        return null;
      }

      return {
        id: `extracted-certification-${index}`,
        certificationName,
        certificateNumber,
        issueDate: dates.issueDate,
        expireDate: dates.expireDate,
      } satisfies CertificationEntry;
    })
    .filter((entry): entry is CertificationEntry => Boolean(entry));

  return {
    certifications: entries.map((entry) => entry.certificationName).join(", "),
    certificationEntries: entries,
  };
}

function extractRoleAreas(
  major: string,
  skills: string[],
  projectEntries: ProjectEntry[],
  experienceEntries: ExperienceEntry[],
  summaryText: string,
) {
  const preferredRoleAreas = getRoleAreaOptionsForMajor(major) as readonly string[];
  const source = [
    major,
    summaryText,
    skills.join(" "),
    projectEntries.map((entry) => `${entry.projectName} ${entry.techStack} ${entry.bulletPoints}`).join(" "),
    experienceEntries.map((entry) => `${entry.jobTitle} ${entry.company} ${entry.bulletPoints}`).join(" "),
  ]
    .join(" ")
    .toLowerCase();
  const detected = new Set<string>();
  const addIfSupported = (role: string) => {
    if (preferredRoleAreas.includes(role)) {
      detected.add(role);
    }
  };

  if (major && preferredRoleAreas.includes("Software Engineering")) {
    addIfSupported("Software Engineering");
  }

  const hasFrontendSignal = /\breact|next\.?js|frontend|ui|css|html\b/i.test(source);
  const hasBackendSignal = /\bfastapi|backend|api|node\.?js|express|sql|database\b/i.test(source);
  const hasDataSignal = /\bpython|sql|data analysis|analytics|backtesting|quant|machine learning\b/i.test(
    source,
  );
  const hasResearchSignal = /\bresearch\b/i.test(source);
  const hasProductSignal = /\bproduct management\b/i.test(source);

  if (hasFrontendSignal) {
    addIfSupported("Frontend");
  }
  if (hasBackendSignal) {
    addIfSupported("Backend");
  }
  if (hasFrontendSignal && hasBackendSignal) {
    addIfSupported("Full Stack");
  }
  if (hasDataSignal) {
    addIfSupported("Data Analytics");
    addIfSupported("Data Science");
  }
  if (hasResearchSignal) {
    addIfSupported("Research");
  }
  if (hasProductSignal) {
    addIfSupported("Product Management");
  }

  return Array.from(detected).slice(0, 4);
}

function looksLikeStreetAddress(value: string) {
  return /^\d{1,6}\s+[A-Za-z0-9.'#/-]+(?:\s+[A-Za-z0-9.'#/-]+){0,8}\s(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Court|Ct|Way|Parkway|Pkwy|Circle|Cir)\b/i.test(
    value.trim(),
  );
}

function looksLikeAddressLine2(value: string) {
  return /^(?:Apt|Apartment|Suite|Ste|Unit|Floor|Fl|Room|Rm)\b|#\s*[A-Za-z0-9-]+/i.test(
    value.trim(),
  );
}

function sanitizeAddressLine(value: string) {
  const trimmed = value.trim();

  if (!trimmed || trimmed.length > 120) {
    return "";
  }

  if (/https?:\/\//i.test(trimmed) || /@/.test(trimmed) || isHeading(trimmed)) {
    return "";
  }

  return /^[A-Za-z0-9#.,'/-]+(?:\s+[A-Za-z0-9#.,'/-]+)*$/.test(trimmed) ? trimmed : "";
}

function sanitizeLocationName(value: string) {
  const trimmed = value.trim();

  if (!trimmed || trimmed.length > 60) {
    return "";
  }

  return /^[A-Za-z'. -]+$/.test(trimmed) ? trimmed : "";
}

function sanitizePostalCode(value: string) {
  const trimmed = value.trim();

  if (!trimmed || trimmed.length > 12) {
    return "";
  }

  return /^[A-Za-z0-9][A-Za-z0-9 -]{2,11}$/.test(trimmed) ? trimmed : "";
}

function normalizeCountryRegion(value: string) {
  const trimmed = value.trim();

  if (!trimmed) {
    return "";
  }

  if (/^(usa|u\.s\.a\.|united states|united states of america)$/i.test(trimmed)) {
    return "United States";
  }

  return sanitizeLocationName(trimmed);
}

function parseStructuredLocationLine(value: string) {
  const trimmed = value
    .split(/\s+\|\s+/)[0]
    ?.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "")
    .replace(/https?:\/\/[^\s)<>"']+/gi, "")
    .replace(/(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}/g, "")
    .replace(/\b(?:phone|mobile|email|linkedin|github|portfolio)\b[:\s-]*/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[,;|•·\s]+|[,;|•·\s]+$/g, "")
    .trim();

  if (!trimmed || /https?:\/\//i.test(trimmed) || /@/.test(trimmed)) {
    return {
      city: "",
      state: "",
      postalCode: "",
      countryRegion: "",
      currentLocation: "",
    };
  }

  const match = trimmed.match(
    new RegExp(
      "^(?<city>[A-Za-z .'-]+),\\s*(?<state>[A-Z]{2}|[A-Za-z .'-]+)(?:\\s+(?<postal>[A-Za-z0-9 -]{3,10}))?(?:,\\s*(?<country>[A-Za-z .'-]+))?$",
    ),
  );

  if (!match?.groups) {
    return {
      city: "",
      state: "",
      postalCode: "",
      countryRegion: "",
      currentLocation: "",
    };
  }

  const city = sanitizeLocationName(match.groups.city ?? "");
  const state = sanitizeLocationName(match.groups.state ?? "");
  const postalCode = sanitizePostalCode(match.groups.postal ?? "");
  const countryRegion = normalizeCountryRegion(match.groups.country ?? "");
  const currentLocation = [city, state, postalCode, countryRegion].filter(Boolean).join(", ");

  return {
    city,
    state,
    postalCode,
    countryRegion,
    currentLocation,
  };
}

function parseExplicitPreferenceLocation(value: string) {
  const locationMatch =
    value.match(
      /(?:preferred location|location preference)[:\s-]+([A-Za-z .'-]+),\s*([A-Z]{2}|[A-Za-z .'-]+)/i,
    ) ??
    value.match(
      /(?:seeking|open to|looking for)\s+(?:roles|opportunities|positions)?\s*(?:in|around)\s+([A-Za-z .'-]+),\s*([A-Z]{2}|[A-Za-z .'-]+)/i,
    );

  if (!locationMatch) {
    return {
      preferredCity: "",
      preferredState: "",
    };
  }

  return {
    preferredCity: sanitizeLocationName(locationMatch[1] ?? ""),
    preferredState: sanitizeLocationName(locationMatch[2] ?? ""),
  };
}

function parseExplicitStoredDate(value: string) {
  const monthNameMatch = value.match(
    /(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,)?\s+(20\d{2}|19\d{2})/i,
  );

  if (monthNameMatch) {
    const month = monthValueFromLabel(monthNameMatch[1] ?? "");
    const day = String(Number(monthNameMatch[2] ?? "")).padStart(2, "0");
    const year = monthNameMatch[3] ?? "";

    if (month && day !== "00" && year) {
      return `${year}-${month}-${day}`;
    }
  }

  const numericMatch = value.match(/\b(\d{1,2})\/(\d{1,2})\/(20\d{2}|19\d{2})\b/);

  if (numericMatch) {
    const month = String(Number(numericMatch[1] ?? "")).padStart(2, "0");
    const day = String(Number(numericMatch[2] ?? "")).padStart(2, "0");
    const year = numericMatch[3] ?? "";

    if (month !== "00" && day !== "00" && year) {
      return `${year}-${month}-${day}`;
    }
  }

  return "";
}

function normalizeExplicitOpportunityType(value: string) {
  const mapping: Array<{ pattern: RegExp; option: string }> = [
    { pattern: /\b(internship|intern)\b/i, option: "Internship" },
    { pattern: /\bfull[- ]time\b/i, option: "Full-time" },
    { pattern: /\bpart[- ]time\b/i, option: "Part-time" },
    { pattern: /\bcontract\b/i, option: "Contract / Temporary" },
    { pattern: /\bco-?op\b/i, option: "Co-op" },
    { pattern: /\b(fellowship|research)\b/i, option: "Fellowship / Research" },
  ];

  return mapping.find((item) => item.pattern.test(value))?.option ?? "";
}

function normalizeExplicitWorkStyle(value: string) {
  if (/\bremote\b/i.test(value) && workStyleOptions.includes("Remote")) {
    return "Remote";
  }
  if (/\bhybrid\b/i.test(value) && workStyleOptions.includes("Hybrid")) {
    return "Hybrid";
  }
  if (/\bon[- ]site\b|\bonsite\b/i.test(value) && workStyleOptions.includes("On-site")) {
    return "On-site";
  }

  return "";
}

function normalizeExplicitYesNo(value: string, positivePattern: RegExp, negativePattern: RegExp) {
  if (positivePattern.test(value)) {
    return "Yes";
  }
  if (negativePattern.test(value)) {
    return "No";
  }

  return "";
}

function normalizeExplicitNoticePeriod(value: string) {
  if (/\b(immediate|available immediately)\b/i.test(value)) {
    return "Immediate";
  }
  if (/\b2\s*weeks?\b/i.test(value)) {
    return "2 weeks";
  }
  if (/\b30\s*days?\b/i.test(value)) {
    return "30 days";
  }
  if (/\b60(?:\+)?\s*days?\b/i.test(value)) {
    return "60+ days";
  }

  return noticePeriodOptions.includes(value.trim()) ? value.trim() : "";
}

function extractExplicitCompensationRange(value: string) {
  if (!/\b(salary|compensation|pay)\b/i.test(value)) {
    return {
      targetCompensationStart: "",
      targetCompensationTop: "",
    };
  }

  const rangeMatch = value.match(
    /\$?\s*(\d{2,3}(?:,\d{3})+|\d{4,6})\s*(?:-|–|—|to)\s*\$?\s*(\d{2,3}(?:,\d{3})+|\d{4,6})/i,
  );

  if (!rangeMatch) {
    return {
      targetCompensationStart: "",
      targetCompensationTop: "",
    };
  }

  return {
    targetCompensationStart: (rangeMatch[1] ?? "").replace(/[^\d]/g, ""),
    targetCompensationTop: (rangeMatch[2] ?? "").replace(/[^\d]/g, ""),
  };
}

function extractExplicitAvailabilitySeasons(value: string) {
  if (!/\b(available|availability|seeking|internship|opportunity|opportunities)\b/i.test(value)) {
    return [];
  }

  return seasonOptions.filter((season) => new RegExp(`\\b${season}\\b`, "i").test(value));
}

function extractDeterministicBasicInfo(lines: string[], text: string, contactText: string) {
  const contactLines = normalizeWrappedLines(contactText)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const headerInfo = extractHeaderInfo(contactLines.length > 0 ? contactLines : lines, contactText || text);
  const fullName = extractFullNameFromContactText(contactText) || headerInfo.fullName;
  const streetAddressIndex = contactLines.findIndex((line) => looksLikeStreetAddress(line));
  const addressLine1 =
    streetAddressIndex === -1 ? "" : sanitizeAddressLine(contactLines[streetAddressIndex] ?? "");
  const addressLine2 =
    streetAddressIndex === -1
      ? ""
      : sanitizeAddressLine(
          contactLines
            .slice(streetAddressIndex + 1, streetAddressIndex + 3)
            .find((line) => looksLikeAddressLine2(line)) ?? "",
        );
  const locationLine =
    contactLines
      .slice(streetAddressIndex === -1 ? 0 : streetAddressIndex + 1)
      .find((line) => {
        const parsed = parseStructuredLocationLine(line);
        return Boolean(parsed.city && parsed.state);
      }) ?? "";
  const location = parseStructuredLocationLine(locationLine);

  return {
    fullName,
    preferredName: "",
    email: headerInfo.email,
    phoneCountryCode: headerInfo.phoneCountryCode,
    phoneType: "",
    phoneNumber: headerInfo.phoneNumber,
    addressLine1,
    addressLine2,
    city: location.city,
    state: location.state,
    county: "",
    postalCode: location.postalCode,
    countryRegion: location.countryRegion,
    location: location.currentLocation || [location.city, location.state].filter(Boolean).join(", "),
  } satisfies ExtractedResumeInfo;
}

export function prepareResumeTextForExtraction(text: string): PreparedResumeText {
  const cleanedText = normalizeWrappedLines(text);
  const lines = getLines(cleanedText);
  const firstHeadingIndex = lines.findIndex((line) => isHeading(line));
  const contact = firstHeadingIndex === -1 ? lines.slice(0, 10) : lines.slice(0, Math.min(firstHeadingIndex, 10));

  return {
    cleanedText,
    sections: {
      contact: contact.join("\n"),
      summary: getSectionLines(lines, [/^summary$/i, /^profile$/i, /^objective$/i], 12).join("\n"),
      education: getEducationSectionLines(lines).join("\n"),
      experience: getExperienceSectionLines(lines).join("\n"),
      projects: getSectionLines(
        lines,
        [/^projects$/i, /^selected projects$/i, /^academic projects$/i, /^project experience$/i],
        70,
      ).join("\n"),
      skills: getSectionLines(lines, [/^skills$/i, /^technical skills$/i, /^core skills$/i], 24).join("\n"),
      certifications: getSectionLines(
        lines,
        [/^certifications$/i, /^licenses$/i, /^certifications and licenses$/i],
        20,
      ).join("\n"),
      languages: getSectionLines(lines, [/^languages$/i], 14).join("\n"),
    },
  };
}

export function extractExperienceBlocksFromResumeText(text: string) {
  return extractExperienceBlocks(getLines(text));
}

export function extractHighConfidenceHeuristicResumeInfo(text: string): ExtractedResumeInfo {
  const extracted = extractResumeInfoFromText(text);

  return {
    fullName: extracted.fullName,
    email: extracted.email,
    phoneNumber: extracted.phoneNumber,
    phoneCountryCode: extracted.phoneCountryCode,
    location: extracted.location,
    linkedinUrl: extracted.linkedinUrl,
    portfolioUrl: extracted.portfolioUrl,
    githubUrl: extracted.githubUrl,
    school: extracted.school,
    degreeLevel: extracted.degreeLevel,
    major: extracted.major,
    minor: extracted.minor,
    gpa: extracted.gpa,
    educationStartMonth: extracted.educationStartMonth,
    educationStartYear: extracted.educationStartYear,
    graduationMonth: extracted.graduationMonth,
    graduationYear: extracted.graduationYear,
    relevantCoursework: extracted.relevantCoursework,
    skills: extracted.skills,
    languages: extracted.languages,
    languageEntries: extracted.languageEntries,
    roleAreas: extracted.roleAreas,
    experienceEntries: extracted.experienceEntries
      ?.filter((entry) => isHighConfidenceExperienceEntry(entry))
      .map((entry) => ({
        ...entry,
        bulletPoints: "",
      })),
    certifications: extracted.certifications,
    professionalSummary: extracted.professionalSummary,
  };
}

export function extractHighConfidenceHeuristicBasicInfo(text: string): ExtractedResumeInfo {
  const prepared = prepareResumeTextForExtraction(text);
  const squashed = prepared.cleanedText.replace(/\s+/g, " ");
  const lines = getLines(prepared.cleanedText);

  return extractDeterministicBasicInfo(lines, squashed, prepared.sections.contact);
}

export function extractHighConfidenceHeuristicEducationInfo(text: string): ExtractedResumeInfo {
  const prepared = prepareResumeTextForExtraction(text);
  const lines = getLines(prepared.cleanedText);
  const education = extractEducation(lines);

  return {
    school: education.school,
    degreeLevel: education.degreeLevel,
    major: education.major,
    minor: education.minor,
    gpa: education.gpa,
    educationStartMonth: education.educationStartMonth,
    educationStartYear: education.educationStartYear,
    graduationMonth: education.graduationMonth,
    graduationYear: education.graduationYear,
    transcriptAvailable: "",
    relevantCoursework: education.relevantCoursework,
  };
}

export function extractHighConfidenceHeuristicWorkHistoryInfo(text: string): ExtractedResumeInfo {
  const prepared = prepareResumeTextForExtraction(text);
  const lines = getLines(prepared.cleanedText);
  const experienceEntries = extractExperienceEntries(lines)
    .filter((entry) => isHighConfidenceExperienceEntry(entry))
    .map((entry) => ({
      ...entry,
      bulletPoints: entry.bulletPoints
        .split("\n")
        .map((line) => line.replace(/^[-•*◦]\s*/, "").trim())
        .filter(Boolean)
        .slice(0, 4)
        .join("\n"),
    }));

  return {
    experienceEntries,
  };
}

export function extractHighConfidenceHeuristicWorkEligibilityPreferencesInfo(
  text: string,
): ExtractedResumeInfo {
  const prepared = prepareResumeTextForExtraction(text);
  const lines = normalizeWrappedLines(prepared.cleanedText)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const explicitLines = lines.filter(
    (line) =>
      /\b(authorized to work|sponsorship|seeking|open to|looking for|preferred location|location preference|available|availability|hours?\/week|hrs?\/week|willing to relocate|willing to travel|notice period|salary|compensation|pay)\b/i.test(
        line,
      ),
  );
  const preferenceText = explicitLines.join("\n");
  const opportunityLine = explicitLines.find((line) =>
    /\b(seeking|open to|looking for|interested in|objective|available for)\b/i.test(line) &&
    /\b(internship|intern|full[- ]time|part[- ]time|contract|co-?op|fellowship|research)\b/i.test(line),
  );
  const workStyleLine = explicitLines.find((line) =>
    /\b(remote|hybrid|on[- ]site|onsite)\b/i.test(line),
  );
  const earliestStartLine = explicitLines.find((line) =>
    /\b(available from|available starting|start date|earliest start|available beginning)\b/i.test(line),
  );
  const hoursLine = explicitLines.find((line) =>
    /\b(\d{1,2})\+?\s*(hours?|hrs?)\s*(?:per|a)?\s*week\b/i.test(line),
  );
  const compensationLine = explicitLines.find((line) => /\b(salary|compensation|pay)\b/i.test(line));
  const preferredLocationLine = explicitLines.find((line) =>
    /\b(preferred location|location preference|seeking .* in|open to .* in|looking for .* in)\b/i.test(
      line,
    ),
  );
  const relocateLine = explicitLines.find((line) => /\b(willing to relocate|open to relocation)\b/i.test(line));
  const travelLine = explicitLines.find((line) => /\b(willing to travel|open to travel)\b/i.test(line));
  const noticeLine = explicitLines.find((line) => /\b(notice period|available immediately|2 weeks|30 days|60 days)\b/i.test(line));
  const compensationRange = extractExplicitCompensationRange(compensationLine ?? "");
  const preferredLocation = parseExplicitPreferenceLocation(preferredLocationLine ?? "");

  return {
    authorizedToWorkInUs: normalizeExplicitYesNo(
      preferenceText,
      /\b(authorized to work in the (u\.?s\.?|united states)|eligible to work in the (u\.?s\.?|united states))\b/i,
      /\b(not authorized to work in the (u\.?s\.?|united states))\b/i,
    ),
    requiresSponsorship: normalizeExplicitYesNo(
      preferenceText,
      /\b(requires sponsorship|will require sponsorship|need sponsorship)\b/i,
      /\b(no sponsorship required|will not require sponsorship|does not require sponsorship)\b/i,
    ),
    opportunityType: opportunityTypeOptions.includes(normalizeExplicitOpportunityType(opportunityLine ?? ""))
      ? normalizeExplicitOpportunityType(opportunityLine ?? "")
      : "",
    workStyle: normalizeExplicitWorkStyle(workStyleLine ?? ""),
    earliestStartDate: parseExplicitStoredDate(earliestStartLine ?? ""),
    targetCompensationStart: compensationRange.targetCompensationStart,
    targetCompensationTop: compensationRange.targetCompensationTop,
    availableSeasons: extractExplicitAvailabilitySeasons(preferenceText),
    availableHoursPerWeek:
      hoursLine?.match(/\b(\d{1,2})\+?\s*(?:hours?|hrs?)\s*(?:per|a)?\s*week\b/i)?.[1] ?? "",
    willingToRelocate: normalizeExplicitYesNo(
      relocateLine ?? "",
      /\b(willing to relocate|open to relocation)\b/i,
      /\b(not willing to relocate|unable to relocate|cannot relocate)\b/i,
    ),
    willingToTravel: normalizeExplicitYesNo(
      travelLine ?? "",
      /\b(willing to travel|open to travel)\b/i,
      /\b(not willing to travel|unable to travel|cannot travel)\b/i,
    ),
    noticePeriod: normalizeExplicitNoticePeriod(noticeLine ?? ""),
    preferredState: preferredLocation.preferredState,
    preferredCity: preferredLocation.preferredCity,
  };
}

export function extractHighConfidenceHeuristicSkillsTargetingInfo(text: string): ExtractedResumeInfo {
  const extracted = extractResumeInfoFromText(text);

  return {
    linkedinUrl: extracted.linkedinUrl,
    portfolioUrl: extracted.portfolioUrl,
    githubUrl: extracted.githubUrl,
    skills: extracted.skills,
    languages: extracted.languages,
    languageEntries: extracted.languageEntries,
    roleAreas: extracted.roleAreas,
    certificationEntries: extracted.certificationEntries,
    certifications: extracted.certifications,
    projectEntries: extracted.projectEntries,
  };
}

export function extractResumeInfoFromText(text: string): ExtractedResumeInfo {
  const cleaned = cleanText(text);
  const squashed = cleaned.replace(/\s+/g, " ");
  const lines = getLines(cleaned);
  const headerInfo = extractHeaderInfo(lines, squashed);
  const education = extractEducation(lines);
  const skills = extractSkills(lines, squashed);
  const languages = extractLanguages(lines);
  const certifications = extractCertifications(lines);
  const experienceEntries = extractExperienceEntries(lines);
  const projectEntries = extractProjects(lines);
  const roleAreas = extractRoleAreas(education.major, skills, projectEntries, experienceEntries, "");

  return {
    fullName: headerInfo.fullName,
    preferredName: "",
    email: headerInfo.email,
    phoneNumber: headerInfo.phoneNumber,
    phoneCountryCode: headerInfo.phoneCountryCode,
    location:
      lines
        .slice(0, 10)
        .find((line) => /^[A-Za-z .'-]+,\s*[A-Z]{2}$/.test(line) || /remote/i.test(line)) ?? "",
    linkedinUrl: headerInfo.linkedinUrl,
    githubUrl: headerInfo.githubUrl,
    portfolioUrl: headerInfo.portfolioUrl,
    school: education.school,
    degreeLevel: education.degreeLevel,
    major: education.major,
    minor: education.minor,
    gpa: education.gpa,
    educationStartMonth: education.educationStartMonth,
    educationStartYear: education.educationStartYear,
    graduationMonth: education.graduationMonth,
    graduationYear: education.graduationYear,
    relevantCoursework: education.relevantCoursework,
    skills: unique(skills),
    languages: languages.languages,
    languageEntries: languages.languageEntries,
    roleAreas: unique(roleAreas),
    certificationEntries: certifications.certificationEntries,
    certifications: certifications.certifications,
    projectEntries,
    experienceEntries,
    professionalSummary: "",
  };
}

export function mergeExtractedResumeInfo(
  primary: ExtractedResumeInfo,
  fallback: ExtractedResumeInfo,
): ExtractedResumeInfo {
  return {
    fullName: primary.fullName || fallback.fullName || "",
    preferredName: primary.preferredName || fallback.preferredName || "",
    email: primary.email || fallback.email || "",
    phoneNumber: primary.phoneNumber || fallback.phoneNumber || "",
    phoneCountryCode: primary.phoneCountryCode || fallback.phoneCountryCode || "",
    phoneType: primary.phoneType || fallback.phoneType || "",
    location: primary.location || fallback.location || "",
    addressLine1: primary.addressLine1 || fallback.addressLine1 || "",
    addressLine2: primary.addressLine2 || fallback.addressLine2 || "",
    city: primary.city || fallback.city || "",
    state: primary.state || fallback.state || "",
    county: primary.county || fallback.county || "",
    postalCode: primary.postalCode || fallback.postalCode || "",
    countryRegion: primary.countryRegion || fallback.countryRegion || "",
    linkedinUrl: primary.linkedinUrl || fallback.linkedinUrl || "",
    portfolioUrl: primary.portfolioUrl || fallback.portfolioUrl || "",
    githubUrl: primary.githubUrl || fallback.githubUrl || "",
    school: primary.school || fallback.school || "",
    degreeLevel: primary.degreeLevel || fallback.degreeLevel || "",
    major: primary.major || fallback.major || "",
    minor: primary.minor || fallback.minor || "",
    gpa: primary.gpa || fallback.gpa || "",
    educationStartMonth: primary.educationStartMonth || fallback.educationStartMonth || "",
    educationStartYear: primary.educationStartYear || fallback.educationStartYear || "",
    graduationMonth: primary.graduationMonth || fallback.graduationMonth || "",
    graduationYear: primary.graduationYear || fallback.graduationYear || "",
    transcriptAvailable: primary.transcriptAvailable || fallback.transcriptAvailable || "",
    relevantCoursework: primary.relevantCoursework || fallback.relevantCoursework || "",
    authorizedToWorkInUs: primary.authorizedToWorkInUs || fallback.authorizedToWorkInUs || "",
    requiresSponsorship: primary.requiresSponsorship || fallback.requiresSponsorship || "",
    opportunityType: primary.opportunityType || fallback.opportunityType || "",
    workStyle: primary.workStyle || fallback.workStyle || "",
    earliestStartDate: primary.earliestStartDate || fallback.earliestStartDate || "",
    targetCompensationStart:
      primary.targetCompensationStart || fallback.targetCompensationStart || "",
    targetCompensationTop: primary.targetCompensationTop || fallback.targetCompensationTop || "",
    availableSeasons:
      primary.availableSeasons && primary.availableSeasons.length > 0
        ? primary.availableSeasons
        : fallback.availableSeasons ?? [],
    availableHoursPerWeek: primary.availableHoursPerWeek || fallback.availableHoursPerWeek || "",
    willingToRelocate: primary.willingToRelocate || fallback.willingToRelocate || "",
    willingToTravel: primary.willingToTravel || fallback.willingToTravel || "",
    noticePeriod: primary.noticePeriod || fallback.noticePeriod || "",
    preferredState: primary.preferredState || fallback.preferredState || "",
    preferredCity: primary.preferredCity || fallback.preferredCity || "",
    skills: primary.skills && primary.skills.length > 0 ? primary.skills : fallback.skills ?? [],
    languages:
      primary.languages && primary.languages.length > 0 ? primary.languages : fallback.languages ?? [],
    languageEntries:
      primary.languageEntries && primary.languageEntries.length > 0
        ? primary.languageEntries
        : fallback.languageEntries ?? [],
    roleAreas:
      primary.roleAreas && primary.roleAreas.length > 0 ? primary.roleAreas : fallback.roleAreas ?? [],
    certificationEntries:
      primary.certificationEntries && primary.certificationEntries.length > 0
        ? primary.certificationEntries
        : fallback.certificationEntries ?? [],
    certifications: primary.certifications || fallback.certifications || "",
    projectEntries:
      primary.projectEntries && primary.projectEntries.length > 0
        ? primary.projectEntries
        : fallback.projectEntries ?? [],
    experienceEntries:
      primary.experienceEntries && primary.experienceEntries.length > 0
        ? primary.experienceEntries
        : fallback.experienceEntries ?? [],
    professionalSummary: primary.professionalSummary || fallback.professionalSummary || "",
  };
}
