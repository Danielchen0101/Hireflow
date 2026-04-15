export const degreeLevelOptions = [
  "High school",
  "Associate",
  "Bachelor's",
  "Master's",
  "MBA",
  "PhD / Doctorate",
  "Other",
];

export const majorOptions = [
  "Computer Science",
  "Software Engineering",
  "Data Science",
  "Information Systems",
  "Electrical Engineering",
  "Mechanical Engineering",
  "Civil Engineering",
  "Chemical Engineering",
  "Bioengineering",
  "Mathematics",
  "Statistics",
  "Physics",
  "Chemistry",
  "Biology",
  "Finance",
  "Accounting",
  "Economics",
  "Marketing",
  "Business Administration",
  "Management",
  "Supply Chain",
  "Operations",
  "Political Science",
  "Psychology",
  "Sociology",
  "Communications",
  "Journalism",
  "Education",
  "Nursing",
  "Public Health",
  "Other",
];

export const opportunityTypeOptions = [
  "Internship",
  "Full-time",
  "Part-time",
  "Contract / Temporary",
  "Co-op",
  "Fellowship / Research",
];

export const availabilityTypeOptions = [
  "Full-time",
  "Part-time",
  "Internship",
  "Co-op",
  "Contract",
];

export const workStyleOptions = ["All", "On-site", "Hybrid", "Remote"];

export const jobMarketOptions = ["Handshake", "Indeed", "LinkedIn"];

export const contactEmployerOptions = ["Yes", "No", "Ask me first"];

export const seasonOptions = ["Spring", "Summer", "Fall", "Winter"];

export const languageProficiencyOptions = ["Basic", "Conversational", "Professional", "Native / Bilingual"];

export const noticePeriodOptions = ["Immediate", "2 weeks", "30 days", "60+ days", "Other"];

export const workEligibilityOptions = [
  "Authorized to work",
  "Requires sponsorship",
  "CPT",
  "OPT",
  "Prefer not to say",
];

export const genericRoleAreaOptions = [
  "Software Engineering",
  "Frontend",
  "Backend",
  "Full Stack",
  "Data Analytics",
  "Data Science",
  "Machine Learning",
  "Cybersecurity",
  "Cloud Infrastructure",
  "Site Reliability Engineering",
  "IT Support",
  "Product Management",
  "UX / Product Design",
  "Business Analytics",
  "Finance",
  "Marketing",
  "Operations",
  "Research",
  "Consulting",
  "Other",
];

const roleAreaOptionsByCategory = {
  engineering: [
    "Software Engineering",
    "Frontend",
    "Backend",
    "Full Stack",
    "Mobile Development",
    "Embedded Systems",
    "Data Science",
    "Machine Learning",
    "Data Engineering",
    "DevOps",
    "Cloud Infrastructure",
    "Site Reliability Engineering",
    "Cybersecurity",
    "QA",
    "IT Support",
    "Product Management",
    "Other",
  ],
  finance: [
    "Financial Analyst",
    "Investment Banking",
    "Accounting",
    "Corporate Finance",
    "Risk",
    "Audit",
    "FP&A",
    "Treasury",
    "Tax",
    "Wealth Management",
    "Operations",
    "Consulting",
    "Other",
  ],
  business: [
    "Business Analytics",
    "Marketing",
    "Sales",
    "Customer Success",
    "Human Resources",
    "Operations",
    "Consulting",
    "Product Management",
    "Research",
    "Other",
  ],
  science: [
    "Research",
    "Data Analytics",
    "Data Science",
    "Machine Learning",
    "Laboratory Operations",
    "Regulatory Affairs",
    "Product Management",
    "Other",
  ],
  healthcare: [
    "Clinical Operations",
    "Public Health",
    "Patient Care",
    "Research",
    "Healthcare Administration",
    "Operations",
    "Other",
  ],
} as const;

export const languageOptions = [
  "None",
  "English",
  "Spanish",
  "Mandarin Chinese",
  "Cantonese",
  "Hindi",
  "Arabic",
  "French",
  "Portuguese",
  "Bengali",
  "Russian",
  "Japanese",
  "German",
  "Korean",
  "Italian",
  "Urdu",
  "Turkish",
  "Vietnamese",
  "Telugu",
  "Tamil",
  "Marathi",
  "Gujarati",
  "Punjabi",
  "Persian",
  "Polish",
  "Dutch",
  "Swedish",
  "Norwegian",
  "Danish",
  "Finnish",
  "Hebrew",
  "Ukrainian",
  "Thai",
  "Indonesian",
  "Malay",
  "Tagalog",
  "Greek",
  "Czech",
  "Romanian",
  "Hungarian",
  "Serbian",
  "Croatian",
  "Slovak",
  "Bulgarian",
  "Swahili",
  "Other",
];

export const allRoleAreaOptions = Array.from(
  new Set([...genericRoleAreaOptions, ...Object.values(roleAreaOptionsByCategory).flat()]),
);

export const roleAreaOptions = allRoleAreaOptions;

export function getRoleAreaOptionsForMajor(major: string) {
  if (
    [
      "Computer Science",
      "Software Engineering",
      "Data Science",
      "Information Systems",
      "Electrical Engineering",
      "Mechanical Engineering",
      "Civil Engineering",
      "Chemical Engineering",
      "Bioengineering",
      "Mathematics",
      "Statistics",
    ].includes(major)
  ) {
    return roleAreaOptionsByCategory.engineering;
  }

  if (["Finance", "Accounting", "Economics"].includes(major)) {
    return roleAreaOptionsByCategory.finance;
  }

  if (["Marketing", "Business Administration", "Management", "Supply Chain", "Operations"].includes(major)) {
    return roleAreaOptionsByCategory.business;
  }

  if (["Physics", "Chemistry", "Biology", "Political Science", "Psychology", "Sociology"].includes(major)) {
    return roleAreaOptionsByCategory.science;
  }

  if (["Nursing", "Public Health", "Education"].includes(major)) {
    return roleAreaOptionsByCategory.healthcare;
  }

  return genericRoleAreaOptions;
}

export const employmentTypeOptions = [
  "Internship",
  "Full-time",
  "Part-time",
  "Contract / Temporary",
  "Co-op",
  "Fellowship / Research",
  "Volunteer",
  "Other",
];

export const monthOptions = [
  { value: "01", label: "January" },
  { value: "02", label: "February" },
  { value: "03", label: "March" },
  { value: "04", label: "April" },
  { value: "05", label: "May" },
  { value: "06", label: "June" },
  { value: "07", label: "July" },
  { value: "08", label: "August" },
  { value: "09", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];
