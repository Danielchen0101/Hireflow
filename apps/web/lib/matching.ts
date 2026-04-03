type MatchInput = {
  major: string | null;
  skills: string[];
  preferredRoles: string[];
  preferredLocations: string[];
};

type JobInput = {
  title: string;
  location: string | null;
  description: string | null;
  majorKeywords: string[];
  skillKeywords: string[];
};

function normalize(values: string[]) {
  return values.map((value) => value.trim().toLowerCase()).filter(Boolean);
}

function includesPhrase(haystacks: string[], needle: string) {
  return haystacks.some((item) => item.includes(needle));
}

export function computeJobMatch(input: MatchInput, job: JobInput) {
  const profileMajor = input.major?.trim().toLowerCase() ?? "";
  const profileSkills = normalize(input.skills);
  const roleKeywords = normalize(input.preferredRoles);
  const locationKeywords = normalize(input.preferredLocations);
  const jobMajorKeywords = normalize(job.majorKeywords);
  const jobSkillKeywords = normalize(job.skillKeywords);
  const jobText = normalize([job.title, job.location ?? "", job.description ?? ""]);

  const matchedMajor = Boolean(profileMajor) && includesPhrase(jobMajorKeywords.concat(jobText), profileMajor);
  const matchedSkills = profileSkills.filter((skill) => includesPhrase(jobSkillKeywords.concat(jobText), skill));
  const matchedRoles = roleKeywords.filter((role) => includesPhrase(jobText, role));
  const matchedLocations = locationKeywords.filter((location) => includesPhrase(jobText, location));

  let score = 0;
  score += matchedMajor ? 35 : 0;
  score += Math.min(matchedSkills.length * 15, 45);
  score += Math.min(matchedRoles.length * 10, 20);
  score += matchedLocations.length > 0 ? 10 : 0;

  return {
    score: Math.min(score, 100),
    matchedMajor,
    matchedSkills,
    matchedKeywords: [...matchedRoles, ...matchedLocations],
    explanation: matchedSkills.length
      ? `Matched on ${matchedSkills.join(", ")}`
      : matchedMajor
        ? "Matched on major keywords"
        : "Low-confidence keyword match",
  };
}
