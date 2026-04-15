"use client";

import { useState } from "react";
import { getResumeUploadErrorMessage, resumeBucketName } from "@/lib/resume-storage";
import { createClient } from "@/lib/supabase/client";
import type { ResumeRow } from "@/lib/types";

type ResumeUploadProps = {
  userId: string;
  resumes: ResumeRow[];
};

const bucket = resumeBucketName;

export function ResumeUpload({ userId, resumes: initialResumes }: ResumeUploadProps) {
  const supabase = createClient();
  const [resumes, setResumes] = useState(initialResumes);
  const [message, setMessage] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  async function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    if (file.type !== "application/pdf") {
      setMessage("Only PDF resumes are supported.");
      return;
    }

    setIsUploading(true);
    setMessage(null);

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

    await supabase.from("resumes").update({ is_default: false }).eq("user_id", userId);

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

    setResumes((current) => [insertResult.data as ResumeRow, ...current.map((resume) => ({ ...resume, is_default: false }))]);
    setMessage("Resume uploaded.");
    setIsUploading(false);
    event.target.value = "";
  }

  return (
    <div className="space-y-4 rounded-3xl border border-line bg-white/90 p-6 shadow-sm">
      <div className="space-y-2">
        <h2 className="text-lg font-semibold text-ink">Resume PDF</h2>
        <p className="text-sm text-slate-600">
          Upload one PDF at a time. The latest upload becomes the default resume for new applications.
        </p>
      </div>
      <label className="inline-flex cursor-pointer rounded-2xl bg-accent px-4 py-3 text-sm font-semibold text-white">
        {isUploading ? "Uploading..." : "Upload resume"}
        <input type="file" accept="application/pdf" className="hidden" onChange={handleUpload} />
      </label>
      {message ? <p className="text-sm text-slate-600">{message}</p> : null}
      <div className="space-y-3">
        {resumes.length === 0 ? (
          <p className="text-sm text-slate-500">No resume uploaded yet.</p>
        ) : (
          resumes.map((resume) => (
            <div key={resume.id} className="rounded-2xl border border-line px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-ink">{resume.file_name}</p>
                  <p className="text-sm text-slate-500">{resume.mime_type}</p>
                </div>
                {resume.is_default ? (
                  <span className="rounded-full bg-sand px-3 py-1 text-xs font-semibold text-amber-700">
                    Default
                  </span>
                ) : null}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
