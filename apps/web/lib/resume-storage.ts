export const resumeBucketName = process.env.NEXT_PUBLIC_SUPABASE_RESUME_BUCKET ?? "resumes";

export function getResumeUploadErrorMessage(message: string, bucket = resumeBucketName) {
  if (/bucket not found/i.test(message)) {
    return `Resume upload bucket "${bucket}" does not exist in the current Supabase project.`;
  }

  if (/row-level security policy/i.test(message)) {
    return `Resume upload bucket "${bucket}" exists, but the current user is blocked by Supabase Storage row-level security policy.`;
  }

  return message;
}
