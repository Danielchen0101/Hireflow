"use client";

import { useEffect, useMemo, useState } from "react";
import type { DraftApplyField, GreenhouseApplicationDraft } from "@/lib/types";

type GreenhouseDraftEditorProps = {
  draft: GreenhouseApplicationDraft;
  jobId: number;
};

const groupLabels: Record<DraftApplyField["group"], string> = {
  basic: "Basic info",
  documents: "Documents",
  education: "Education",
  experience: "Experience",
  eligibility: "Work eligibility",
  custom: "Custom questions",
};

function formatAnswerSourceLabel(field: DraftApplyField) {
  const sourceLabelMap: Record<DraftApplyField["answerSource"], string> = {
    exact_profile_match: "Exact profile match",
    similar_profile_match: "Profile match",
    ai_generated: "AI generated",
    blank: "Blank",
  };

  if (field.answerSource === "blank") {
    return sourceLabelMap[field.answerSource];
  }

  return `${sourceLabelMap[field.answerSource]} • ${field.confidence}`;
}

function getDocumentDisplayValue(field: DraftApplyField, draft: GreenhouseApplicationDraft) {
  if (/resume/i.test(field.label)) {
    return draft.documents.resume.fileName || draft.documents.resume.reference?.replace(/\s*\([^)]*\)\s*$/, "") || "";
  }

  if (/cover letter/i.test(field.label)) {
    return (
      draft.documents.coverLetter.fileName ||
      draft.documents.coverLetter.reference?.replace(/\s*\([^)]*\)\s*$/, "") ||
      ""
    );
  }

  return "";
}

function getInitialFieldValue(field: DraftApplyField, draft: GreenhouseApplicationDraft) {
  if (field.group === "documents") {
    return getDocumentDisplayValue(field, draft);
  }

  return field.prefilledValue ?? "";
}

function buildInitialValues(draft: GreenhouseApplicationDraft) {
  return Object.fromEntries(draft.fields.map((field) => [field.id, getInitialFieldValue(field, draft)]));
}

function normalizeCheckboxValues(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function getOptionValue(option: DraftApplyField["options"][number]) {
  return option.label || option.value;
}

export function GreenhouseDraftEditor({ draft, jobId }: GreenhouseDraftEditorProps) {
  const draftIdentity = useMemo(
    () => `${jobId}:${draft.provider}:${draft.summary.totalFields}:${draft.summary.usedRealQuestions ? "real" : "fallback"}`,
    [draft.provider, draft.summary.totalFields, draft.summary.usedRealQuestions, jobId],
  );
  const [draftValues, setDraftValues] = useState<Record<string, string>>(() => buildInitialValues(draft));

  useEffect(() => {
    setDraftValues(buildInitialValues(draft));
  }, [draftIdentity]);

  return (
    <div className="mt-4 space-y-4">
      {draft.fields.map((field, index) => {
        const previousField = index > 0 ? draft.fields[index - 1] : null;
        const shouldRenderGroupLabel = !previousField || previousField.group !== field.group;
        const value = draftValues[field.id] ?? "";
        const isDocumentField = field.group === "documents" || field.type === "file";

        return (
          <div key={field.id} className="space-y-3">
            {shouldRenderGroupLabel ? (
              <p className="text-sm font-semibold text-ink">{groupLabels[field.group]}</p>
            ) : null}

            <div className="rounded-2xl border border-line bg-slate-50 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-ink">
                  {field.label}
                  {field.required ? " *" : ""}
                </p>
                <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-500">
                  {field.type}
                </span>
                <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-500">
                  {formatAnswerSourceLabel(field)}
                </span>
                {field.needsReview ? (
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                    Needs review
                  </span>
                ) : null}
              </div>

              {field.rawQuestion && field.rawQuestion !== field.label ? (
                <p className="mt-1 text-xs text-slate-500">{field.rawQuestion}</p>
              ) : null}

              <div className="mt-3">
                {isDocumentField ? (
                  <div className="space-y-2">
                    {value ? (
                      <p className="text-sm leading-6 text-slate-700">{value}</p>
                    ) : (
                      <p className="text-sm text-slate-400">Blank</p>
                    )}
                    <p className="text-xs text-slate-500">
                      Documents are sourced from Profile uploads and aren&apos;t edited in this draft panel.
                    </p>
                  </div>
                ) : field.type === "textarea" ? (
                  <textarea
                    value={value}
                    onChange={(event) =>
                      setDraftValues((current) => ({
                        ...current,
                        [field.id]: event.target.value,
                      }))
                    }
                    rows={4}
                    className="w-full rounded-2xl border border-line bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-accent"
                  />
                ) : field.type === "select" || field.type === "boolean" ? (
                  <select
                    value={value}
                    onChange={(event) =>
                      setDraftValues((current) => ({
                        ...current,
                        [field.id]: event.target.value,
                      }))
                    }
                    className="w-full rounded-2xl border border-line bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-accent"
                  >
                    <option value="">Select an answer</option>
                    {(field.options.length > 0
                      ? field.options
                      : [
                          { value: "Yes", label: "Yes" },
                          { value: "No", label: "No" },
                        ]
                    ).map((option) => {
                      const optionValue = getOptionValue(option);

                      return (
                        <option key={`${field.id}-${optionValue}`} value={optionValue}>
                          {option.label}
                        </option>
                      );
                    })}
                  </select>
                ) : field.type === "checkbox" ? (
                  <div className="space-y-2">
                    {field.options.map((option) => {
                      const optionValue = getOptionValue(option);
                      const selectedValues = normalizeCheckboxValues(value);
                      const checked = selectedValues.includes(optionValue);

                      return (
                        <label key={`${field.id}-${optionValue}`} className="flex items-center gap-2 text-sm text-slate-700">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(event) => {
                              const nextValues = event.target.checked
                                ? [...selectedValues, optionValue]
                                : selectedValues.filter((item) => item !== optionValue);

                              setDraftValues((current) => ({
                                ...current,
                                [field.id]: nextValues.join(", "),
                              }));
                            }}
                            className="h-4 w-4 rounded border-line text-accent focus:ring-accent"
                          />
                          <span>{option.label}</span>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <input
                    type={
                      field.type === "email" ||
                      field.type === "phone" ||
                      field.type === "url" ||
                      field.type === "date"
                        ? field.type
                        : "text"
                    }
                    value={value}
                    onChange={(event) =>
                      setDraftValues((current) => ({
                        ...current,
                        [field.id]: event.target.value,
                      }))
                    }
                    className="w-full rounded-2xl border border-line bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-accent"
                  />
                )}
              </div>

              {field.options.length > 0 && field.type !== "select" && field.type !== "boolean" && field.type !== "checkbox" ? (
                <p className="mt-2 text-xs text-slate-500">
                  Options: {field.options.map((option) => option.label).join(", ")}
                </p>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
