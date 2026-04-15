import type { JobMajorClassification, JobMajorSlug } from "@/lib/types";

export type MajorClassifiableJob = {
  title: string;
  department?: string | null;
  location?: string | null;
  description?: string | null;
};

type MajorDefinition = {
  slug: JobMajorSlug;
  label: string;
  aliases?: string[];
  strongTitleKeywords?: string[];
  titleKeywords?: string[];
  departmentKeywords?: string[];
  descriptionKeywords?: string[];
  negativeKeywords?: string[];
};

const majorDefinitions: MajorDefinition[] = [
  {
    slug: "computer-science",
    label: "Computer Science",
    aliases: ["computer science", "cs"],
    strongTitleKeywords: [
      "machine learning engineer",
      "ml engineer",
      "ai engineer",
      "security engineer",
      "data engineer",
      "systems engineer",
      "product engineer",
      "site reliability engineer",
      "sre",
      "qa automation engineer",
    ],
    titleKeywords: [
      "software engineer",
      "developer",
      "engineering manager",
      "forward deployed engineer",
      "backend",
      "frontend",
      "full stack",
      "full-stack",
      "web engineer",
      "platform engineer",
      "infrastructure",
      "devops",
      "sdet",
      "security",
    ],
    departmentKeywords: ["engineering", "platform", "security", "infrastructure", "data"],
    descriptionKeywords: [
      "software development",
      "distributed systems",
      "apis",
      "backend services",
      "frontend applications",
      "cloud infrastructure",
      "programming",
      "codebase",
      "ci/cd",
    ],
    negativeKeywords: [
      "account executive",
      "sales",
      "accounting",
      "finance analyst",
      "business operations",
      "customer support",
      "customer success",
      "recruiting",
      "recruiter",
      "people team",
      "hr",
      "marketing",
      "commercial",
    ],
  },
  {
    slug: "software-engineering",
    label: "Software Engineering",
    aliases: ["software engineering"],
    strongTitleKeywords: [
      "software engineer",
      "staff engineer",
      "senior software engineer",
      "backend engineer",
      "frontend engineer",
      "full stack engineer",
      "full-stack engineer",
      "platform engineer",
      "devops engineer",
      "security engineer",
      "product engineer",
    ],
    titleKeywords: [
      "software developer",
      "developer",
      "engineering manager",
      "forward deployed engineer",
      "application engineer",
      "web engineer",
      "mobile engineer",
      "ios engineer",
      "android engineer",
      "site reliability",
    ],
    departmentKeywords: ["engineering", "platform", "product engineering"],
    descriptionKeywords: ["software architecture", "code reviews", "software systems", "microservices"],
    negativeKeywords: ["sales", "account executive", "finance", "marketing", "recruiting", "customer success"],
  },
  {
    slug: "data-science",
    label: "Data Science",
    aliases: ["data science"],
    strongTitleKeywords: [
      "data scientist",
      "machine learning scientist",
      "applied scientist",
      "research scientist",
      "analytics engineer",
      "business intelligence engineer",
    ],
    titleKeywords: [
      "data analyst",
      "quantitative analyst",
      "machine learning",
      "ai engineer",
      "data engineer",
      "bi engineer",
    ],
    departmentKeywords: ["data", "analytics", "machine learning", "artificial intelligence"],
    descriptionKeywords: [
      "statistical modeling",
      "experimentation",
      "a/b testing",
      "predictive modeling",
      "forecasting",
      "business intelligence",
    ],
    negativeKeywords: [
      "account executive",
      "sales",
      "business development",
      "customer success",
      "recruiting",
      "marketing manager",
      "finance manager",
      "accounting",
      "business operations",
    ],
  },
  {
    slug: "information-technology",
    label: "Information Technology",
    aliases: ["information technology", "information systems"],
    strongTitleKeywords: ["it administrator", "systems administrator", "technical support engineer"],
    titleKeywords: ["it support", "systems administrator", "help desk", "technical support", "network engineer"],
    departmentKeywords: ["information technology", "it", "systems"],
    descriptionKeywords: ["identity access management", "device management", "network administration"],
    negativeKeywords: ["sales", "account executive", "marketing", "finance", "recruiting"],
  },
  {
    slug: "electrical-engineering",
    label: "Electrical Engineering",
    aliases: ["electrical engineering"],
    strongTitleKeywords: ["electrical engineer", "firmware engineer", "embedded engineer"],
    titleKeywords: ["hardware engineer", "controls engineer", "embedded systems"],
    departmentKeywords: ["hardware", "electrical", "firmware"],
    descriptionKeywords: ["pcb", "circuits", "embedded systems", "electrical design"],
  },
  {
    slug: "computer-engineering",
    label: "Computer Engineering",
    aliases: ["computer engineering"],
    strongTitleKeywords: ["embedded software engineer", "hardware systems engineer"],
    titleKeywords: ["firmware", "embedded", "systems engineer", "hardware"],
    departmentKeywords: ["hardware", "systems", "firmware"],
    descriptionKeywords: ["low-level software", "embedded systems", "device drivers"],
  },
  {
    slug: "mechanical-engineering",
    label: "Mechanical Engineering",
    aliases: ["mechanical engineering"],
    strongTitleKeywords: ["mechanical engineer"],
    titleKeywords: ["manufacturing engineer", "robotics engineer"],
    departmentKeywords: ["mechanical", "manufacturing", "robotics"],
    descriptionKeywords: ["cad", "mechanical design", "manufacturing process"],
  },
  {
    slug: "civil-engineering",
    label: "Civil Engineering",
    aliases: ["civil engineering"],
    strongTitleKeywords: ["civil engineer", "structural engineer"],
    titleKeywords: ["construction engineer", "transportation engineer"],
    departmentKeywords: ["civil", "construction", "infrastructure"],
    descriptionKeywords: ["structural analysis", "infrastructure projects", "site development"],
  },
  {
    slug: "industrial-engineering",
    label: "Industrial Engineering",
    aliases: ["industrial engineering"],
    strongTitleKeywords: ["industrial engineer", "process engineer"],
    titleKeywords: ["supply chain analyst", "operations analyst", "manufacturing operations"],
    departmentKeywords: ["operations", "supply chain", "manufacturing"],
    descriptionKeywords: ["process improvement", "lean", "process optimization", "supply chain"],
  },
  {
    slug: "mathematics",
    label: "Mathematics",
    aliases: ["mathematics", "math"],
    strongTitleKeywords: ["quantitative researcher", "quantitative analyst"],
    titleKeywords: ["mathematician", "algorithm engineer"],
    departmentKeywords: ["quantitative research"],
    descriptionKeywords: ["mathematical modeling", "optimization", "numerical methods"],
  },
  {
    slug: "statistics",
    label: "Statistics",
    aliases: ["statistics"],
    strongTitleKeywords: ["statistician", "biostatistician"],
    titleKeywords: ["analytics scientist", "data analyst"],
    departmentKeywords: ["statistics", "analytics"],
    descriptionKeywords: ["statistical analysis", "regression", "experimental design"],
  },
  {
    slug: "physics",
    label: "Physics",
    aliases: ["physics"],
    strongTitleKeywords: ["research physicist"],
    titleKeywords: ["simulation engineer", "optics engineer"],
    departmentKeywords: ["research"],
    descriptionKeywords: ["simulation", "physics-based modeling", "optics"],
  },
  {
    slug: "chemistry",
    label: "Chemistry",
    aliases: ["chemistry"],
    strongTitleKeywords: ["chemist"],
    titleKeywords: ["materials scientist", "chemical engineer"],
    departmentKeywords: ["chemistry", "materials"],
    descriptionKeywords: ["lab", "chemical analysis", "materials chemistry"],
  },
  {
    slug: "biology",
    label: "Biology",
    aliases: ["biology"],
    strongTitleKeywords: ["biologist", "clinical scientist"],
    titleKeywords: ["research associate", "laboratory scientist"],
    departmentKeywords: ["biology", "clinical", "research"],
    descriptionKeywords: ["biological systems", "lab research", "clinical research"],
  },
  {
    slug: "finance",
    label: "Finance",
    aliases: ["finance"],
    strongTitleKeywords: ["finance analyst", "financial analyst", "fp&a", "treasury manager"],
    titleKeywords: ["finance", "investment analyst", "revenue analyst"],
    departmentKeywords: ["finance", "fp&a", "treasury"],
    descriptionKeywords: ["financial planning", "budgeting", "forecasting", "financial modeling"],
  },
  {
    slug: "accounting",
    label: "Accounting",
    aliases: ["accounting"],
    strongTitleKeywords: ["accountant", "accounting manager", "accounts payable", "accounts receivable", "controller"],
    titleKeywords: ["accounting", "audit", "bookkeeper", "payroll"],
    departmentKeywords: ["accounting", "audit"],
    descriptionKeywords: ["general ledger", "reconciliation", "gaap", "accounts payable", "accounts receivable"],
  },
  {
    slug: "economics",
    label: "Economics",
    aliases: ["economics"],
    strongTitleKeywords: ["economist"],
    titleKeywords: ["economic analyst", "policy analyst", "market analyst"],
    departmentKeywords: ["economics", "strategy"],
    descriptionKeywords: ["market research", "economic analysis", "pricing strategy"],
  },
  {
    slug: "business-administration",
    label: "Business Administration",
    aliases: ["business administration", "business", "sales"],
    strongTitleKeywords: [
      "account executive",
      "business development representative",
      "business development manager",
      "sales manager",
      "customer success manager",
      "renewals manager",
      "commercial manager",
    ],
    titleKeywords: [
      "sales",
      "business development",
      "account manager",
      "customer success",
      "partnerships",
      "commercial",
      "revenue operations",
    ],
    departmentKeywords: ["sales", "customer success", "demand generation", "go to market", "commercial"],
    descriptionKeywords: ["quota", "pipeline", "closing deals", "customer relationships", "revenue growth"],
  },
  {
    slug: "marketing",
    label: "Marketing",
    aliases: ["marketing"],
    strongTitleKeywords: ["marketing manager", "product marketing manager", "growth marketing manager"],
    titleKeywords: ["marketing", "brand", "communications", "content marketing", "demand generation"],
    departmentKeywords: ["marketing", "brand", "communications", "growth"],
    descriptionKeywords: ["campaigns", "lead generation", "brand strategy", "content strategy"],
  },
  {
    slug: "operations",
    label: "Operations",
    aliases: ["operations"],
    strongTitleKeywords: ["operations manager", "program manager", "business operations manager", "customer support specialist"],
    titleKeywords: ["operations", "program management", "customer support", "support specialist", "workflow"],
    departmentKeywords: ["operations", "support", "customer support", "program management"],
    descriptionKeywords: ["process operations", "program delivery", "customer support", "service operations"],
  },
  {
    slug: "psychology",
    label: "Psychology",
    aliases: ["psychology"],
    strongTitleKeywords: ["people partner", "talent partner", "recruiter"],
    titleKeywords: ["people operations", "human resources", "recruiting", "talent acquisition"],
    departmentKeywords: ["people", "human resources", "recruiting", "talent"],
    descriptionKeywords: ["candidate experience", "employee relations", "talent programs"],
  },
  {
    slug: "design",
    label: "Design",
    aliases: ["design"],
    strongTitleKeywords: ["product designer", "ux designer", "ui designer"],
    titleKeywords: ["designer", "design systems", "visual designer", "brand designer"],
    departmentKeywords: ["design", "creative"],
    descriptionKeywords: ["user experience", "interaction design", "visual design", "design systems"],
  },
];

const majorDefinitionBySlug = new Map(majorDefinitions.map((definition) => [definition.slug, definition]));

const majorSlugByNormalizedLabel = new Map<string, JobMajorSlug>(
  majorDefinitions.flatMap((definition) => [
    [definition.slug, definition.slug],
    [definition.label.toLowerCase(), definition.slug],
    ...(definition.aliases ?? []).map((alias) => [alias.toLowerCase(), definition.slug] as const),
  ]),
);

majorSlugByNormalizedLabel.set("all majors", "other");

const relatedMajorDefaults: Record<JobMajorSlug, JobMajorSlug[]> = {
  "computer-science": [
    "computer-science",
    "software-engineering",
    "computer-engineering",
    "data-science",
    "information-technology",
  ],
  "software-engineering": [
    "software-engineering",
    "computer-science",
    "computer-engineering",
    "information-technology",
  ],
  "data-science": [
    "data-science",
    "computer-science",
    "statistics",
    "mathematics",
    "software-engineering",
  ],
  "information-technology": [
    "information-technology",
    "computer-science",
    "software-engineering",
    "computer-engineering",
  ],
  "electrical-engineering": ["electrical-engineering", "computer-engineering"],
  "computer-engineering": [
    "computer-engineering",
    "computer-science",
    "software-engineering",
    "electrical-engineering",
    "information-technology",
  ],
  "mechanical-engineering": ["mechanical-engineering", "industrial-engineering"],
  "civil-engineering": ["civil-engineering", "industrial-engineering"],
  "industrial-engineering": ["industrial-engineering", "operations", "business-administration"],
  mathematics: ["mathematics", "statistics", "data-science", "computer-science"],
  statistics: ["statistics", "data-science", "mathematics", "computer-science"],
  physics: ["physics", "mathematics", "computer-science"],
  chemistry: ["chemistry", "biology"],
  biology: ["biology", "chemistry"],
  finance: ["finance", "accounting", "economics", "business-administration"],
  accounting: ["accounting", "finance", "business-administration"],
  economics: ["economics", "finance", "business-administration"],
  "business-administration": ["business-administration", "operations", "marketing", "finance"],
  marketing: ["marketing", "business-administration", "operations"],
  operations: ["operations", "business-administration", "industrial-engineering"],
  psychology: ["psychology", "operations"],
  design: ["design"],
  other: ["other"],
};

function normalizeWhitespace(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function decodeHtml(value: string | null | undefined) {
  return (value ?? "")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ");
}

function stripHtml(value: string | null | undefined) {
  return normalizeWhitespace(decodeHtml(value).replace(/<[^>]+>/g, " "));
}

function normalizeText(value: string | null | undefined) {
  return stripHtml(value).toLowerCase();
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasKeyword(text: string, keyword: string) {
  if (!text || !keyword) {
    return false;
  }

  const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(keyword)}($|[^a-z0-9])`, "i");
  return pattern.test(text);
}

function expandMatchedMajors(
  primaryMajor: JobMajorSlug,
  baseMatchedMajors: JobMajorSlug[],
  combinedText: string,
) {
  const expanded = new Set<JobMajorSlug>(baseMatchedMajors);
  const technicalSoftwareSignals = [
    "software engineer",
    "developer",
    "backend",
    "frontend",
    "full stack",
    "full-stack",
    "platform engineer",
    "infrastructure",
    "devops",
    "security engineer",
    "engineering manager",
    "forward deployed engineer",
  ];
  const technicalDataSignals = ["data engineer", "ml engineer", "machine learning engineer", "ai engineer"];

  if (
    (primaryMajor === "computer-science" || primaryMajor === "software-engineering") &&
    technicalSoftwareSignals.some((keyword) => hasKeyword(combinedText, keyword))
  ) {
    expanded.add("computer-science");
    expanded.add("software-engineering");
  }

  if (
    (primaryMajor === "computer-science" ||
      primaryMajor === "software-engineering" ||
      primaryMajor === "data-science") &&
    technicalDataSignals.some((keyword) => hasKeyword(combinedText, keyword))
  ) {
    expanded.add("computer-science");
    expanded.add("software-engineering");
    expanded.add("data-science");
  }

  return Array.from(expanded);
}

function scoreKeywordMatches(
  text: string,
  keywords: string[] | undefined,
  points: number,
  fieldLabel: string,
  reasons: string[],
) {
  let score = 0;

  for (const keyword of keywords ?? []) {
    if (!hasKeyword(text, keyword)) {
      continue;
    }

    score += points;
    reasons.push(`${fieldLabel} matched "${keyword}"`);
  }

  return score;
}

function penalizeKeywordMatches(
  text: string,
  keywords: string[] | undefined,
  points: number,
  fieldLabel: string,
  reasons: string[],
) {
  let score = 0;

  for (const keyword of keywords ?? []) {
    if (!hasKeyword(text, keyword)) {
      continue;
    }

    score -= points;
    reasons.push(`${fieldLabel} ruled out by "${keyword}"`);
  }

  return score;
}

export function getJobMajorSlugFromLabel(label: string | null | undefined): JobMajorSlug | "all" {
  const normalizedLabel = normalizeText(label);

  if (!normalizedLabel || normalizedLabel === "all majors") {
    return "all";
  }

  return majorSlugByNormalizedLabel.get(normalizedLabel) ?? "all";
}

export function getJobMajorLabel(slug: JobMajorSlug) {
  return majorDefinitionBySlug.get(slug)?.label ?? "Other";
}

export function getJobMajorOptions() {
  return majorDefinitions.map((definition) => ({
    value: definition.slug,
    label: definition.label,
  }));
}

export function getRelatedMajorDefaultsForProfileMajor(label: string | null | undefined): JobMajorSlug[] {
  const slug = getJobMajorSlugFromLabel(label);

  if (slug === "all") {
    return [];
  }

  return [...(relatedMajorDefaults[slug] ?? [slug])];
}

export function getRelatedMajorSlugsForSelection(slug: JobMajorSlug | null | undefined): JobMajorSlug[] {
  if (!slug) {
    return [];
  }

  return [...(relatedMajorDefaults[slug] ?? [slug])];
}

export function classifyJobMajor(job: MajorClassifiableJob): JobMajorClassification {
  const titleText = normalizeText(job.title);
  const departmentText = normalizeText(job.department);
  const locationText = normalizeText(job.location);
  const descriptionText = normalizeText(job.description);
  const combinedText = normalizeWhitespace([titleText, departmentText, locationText, descriptionText].join(" "));

  const scoredMajors = majorDefinitions.map((definition) => {
    const reasons: string[] = [];
    let score = 0;

    score += scoreKeywordMatches(titleText, definition.strongTitleKeywords, 18, "title", reasons);
    score += scoreKeywordMatches(titleText, definition.titleKeywords, 8, "title", reasons);
    score += scoreKeywordMatches(departmentText, definition.departmentKeywords, 6, "department", reasons);
    score += scoreKeywordMatches(descriptionText, definition.descriptionKeywords, 2, "description", reasons);
    score += penalizeKeywordMatches(titleText, definition.negativeKeywords, 20, "title", reasons);
    score += penalizeKeywordMatches(departmentText, definition.negativeKeywords, 14, "department", reasons);
    if (definition.slug === "computer-science" || definition.slug === "software-engineering") {
      if (hasKeyword(titleText, "application engineer") && !/(software|api|platform|backend|frontend|developer)/i.test(combinedText)) {
        score -= 10;
        reasons.push('title "application engineer" lacked software-specific description evidence');
      }
    }

    return {
      slug: definition.slug,
      score,
      reasons,
    };
  });

  scoredMajors.sort((left, right) => right.score - left.score);

  const topMajor = scoredMajors[0];
  const matchedMajors = scoredMajors
    .filter((major) => major.score >= 8 && major.score >= topMajor.score - 6)
    .map((major) => major.slug);

  if (!topMajor || topMajor.score < 8) {
    return {
      primaryMajor: "other",
      matchedMajors: [],
      classificationReasons: ["No strong major-specific signals were found in the title, department, or description."],
      confidence: 0,
    };
  }

  return {
    primaryMajor: topMajor.slug,
    matchedMajors: expandMatchedMajors(topMajor.slug, matchedMajors, combinedText),
    classificationReasons: topMajor.reasons.slice(0, 6),
    confidence: Math.min(1, topMajor.score / 24),
  };
}

export function matchesSelectedMajor(
  classification: JobMajorClassification,
  selectedMajorLabel: string,
) {
  const selectedMajorSlug = getJobMajorSlugFromLabel(selectedMajorLabel);

  if (selectedMajorSlug === "all") {
    return true;
  }

  if (selectedMajorSlug === "other") {
    return classification.primaryMajor === "other";
  }

  return (
    classification.primaryMajor === selectedMajorSlug ||
    classification.matchedMajors.includes(selectedMajorSlug)
  );
}
