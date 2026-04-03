export type ProfileRow = {
  id: string;
  email: string;
  full_name: string | null;
  major: string | null;
  graduation_date: string | null;
  visa_sponsorship_preference: string | null;
  onboarding_completed: boolean;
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
