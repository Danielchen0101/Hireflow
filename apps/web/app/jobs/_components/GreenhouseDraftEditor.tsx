"use client";

import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { generateGreenhouseDraftAnswerAction, submitGreenhouseDraftAction } from "@/app/jobs/actions";
import type { DraftApplyField, GreenhouseApplicationDraft, GreenhouseSubmitResult } from "@/lib/types";

type GreenhouseDraftEditorProps = {
  draft: GreenhouseApplicationDraft;
  jobId: number;
};

function getFieldSourceNote(field: DraftApplyField) {
  if (field.answerSource === "exact_profile_match") {
    return "Autofilled from profile";
  }

  if (field.answerSource === "similar_profile_match") {
    return "Matched from profile";
  }

  if (field.answerSource === "exact_submitted_application_match") {
    return "Reused from a previous submitted application";
  }

  if (field.answerSource === "similar_submitted_application_match") {
    return "Matched from a previous submitted application";
  }

  if (field.answerSource === "ai_generated") {
    return "Drafted by AI from your saved information";
  }

  return null;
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

function isGeneratableWriteInField(field: DraftApplyField) {
  if (field.options.length > 0 || ["documents", "basic", "eligibility"].includes(field.group)) {
    return false;
  }

  if (field.type === "textarea") {
    return true;
  }

  const questionText = `${field.label} ${field.rawQuestion}`.toLowerCase();

  return (
    field.type === "text" &&
    /(describe|tell us|how |what |why |project|worked on|experience with|interested|motivation|challenge|example|explain|using ai|artificial intelligence)/i.test(
      questionText,
    )
  );
}

export function GreenhouseDraftEditor({ draft, jobId }: GreenhouseDraftEditorProps) {
  const draftIdentity = useMemo(
    () => `${jobId}:${draft.provider}:${draft.summary.totalFields}:${draft.summary.usedRealQuestions ? "real" : "fallback"}`,
    [draft.provider, draft.summary.totalFields, draft.summary.usedRealQuestions, jobId],
  );
  const [draftValues, setDraftValues] = useState<Record<string, string>>(() => buildInitialValues(draft));
  const [generatedFieldIds, setGeneratedFieldIds] = useState<Record<string, boolean>>({});
  const [uploadedDocumentFieldIds, setUploadedDocumentFieldIds] = useState<Record<string, boolean>>({});
  const [generatingFieldId, setGeneratingFieldId] = useState<string | null>(null);
  const [generationMessages, setGenerationMessages] = useState<Record<string, string>>({});
  const [, startGeneration] = useTransition();
  const [submitState, submitAction, isSubmitting] = useActionState<GreenhouseSubmitResult | null, FormData>(
    submitGreenhouseDraftAction,
    null,
  );

  useEffect(() => {
    setDraftValues(buildInitialValues(draft));
    setGeneratedFieldIds({});
    setUploadedDocumentFieldIds({});
    setGeneratingFieldId(null);
    setGenerationMessages({});
  }, [draftIdentity]);

  function handleGenerateAnswer(field: DraftApplyField) {
    setGeneratingFieldId(field.id);
    setGenerationMessages((current) => ({
      ...current,
      [field.id]: "",
    }));

    startGeneration(async () => {
      try {
        const result = await generateGreenhouseDraftAnswerAction(jobId, {
          id: field.id,
          label: field.label,
          fieldName: field.fieldName,
          type: field.type,
          required: field.required,
          rawQuestion: field.rawQuestion,
          group: field.group,
          options: field.options,
        });

        if (result.status === "generated" && result.answer) {
          setDraftValues((current) => ({
            ...current,
            [field.id]: result.answer ?? "",
          }));
          setGeneratedFieldIds((current) => ({
            ...current,
            [field.id]: true,
          }));
        }

        setGenerationMessages((current) => ({
          ...current,
          [field.id]: result.message,
        }));
      } catch {
        setGenerationMessages((current) => ({
          ...current,
          [field.id]: "The answer could not be generated right now.",
        }));
      } finally {
        setGeneratingFieldId(null);
      }
    });
  }

  function handleDocumentFileChange(field: DraftApplyField, file: File | undefined) {
    if (!file) {
      return;
    }

    setDraftValues((current) => ({
      ...current,
      [field.id]: file.name,
    }));
    setUploadedDocumentFieldIds((current) => ({
      ...current,
      [field.id]: true,
    }));
  }

  return (
    <form action={submitAction} className="mt-4 rounded-3xl border border-line bg-white">
      <input type="hidden" name="jobId" value={String(jobId)} />
      <input type="hidden" name="draftValues" value={JSON.stringify(draftValues)} />
      {draft.fields.map((field, index) => {
        const value = draftValues[field.id] ?? "";
        const isDocumentField = field.group === "documents" || field.type === "file";
        const hasQuestionSpecificUpload = Boolean(uploadedDocumentFieldIds[field.id]);
        const wasGenerated = Boolean(generatedFieldIds[field.id]);
        const isAiGenerated = field.answerSource === "ai_generated" || wasGenerated;
        const needsReview = field.needsReview || wasGenerated;
        const canGenerateAnswer = isGeneratableWriteInField(field);
        const isGeneratingThisField = generatingFieldId === field.id;
        const sourceNote = wasGenerated
          ? "Drafted by AI from your saved profile. Review before submitting."
          : getFieldSourceNote(field);

        return (
          <div
            key={field.id}
            className={`${index > 0 ? "border-t border-line/70" : ""} px-4 py-4 sm:px-5`}
          >
            <div>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">
                    {field.label}
                    {field.required ? " *" : ""}
                  </p>
                  {field.rawQuestion && field.rawQuestion !== field.label ? (
                    <p className="mt-1 text-xs leading-5 text-slate-500">{field.rawQuestion}</p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {canGenerateAnswer ? (
                    <button
                      type="button"
                      disabled={isGeneratingThisField}
                      onClick={() => handleGenerateAnswer(field)}
                      className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isGeneratingThisField ? "Generating..." : value ? "Regenerate" : "Generate answer"}
                    </button>
                  ) : null}
                  {isAiGenerated ? (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      AI generated
                    </span>
                  ) : null}
                  {field.answerSource === "exact_submitted_application_match" ||
                  field.answerSource === "similar_submitted_application_match" ? (
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                      Previous application
                    </span>
                  ) : null}
                {needsReview ? (
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                    Needs review
                  </span>
                ) : null}
              </div>
              </div>

              <div className="mt-3">
                {isDocumentField ? (
                  <div className="space-y-1.5">
                    {value ? (
                      <p className="text-sm leading-6 text-slate-700">
                        <span className="font-semibold text-ink">{value}</span>
                      </p>
                    ) : (
                      <p className="text-sm text-slate-400">No file selected</p>
                    )}
                    <label className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50">
                      Choose file
                      <input
                        type="file"
                        name={`draftFile:${field.id}`}
                        className="hidden"
                        onChange={(event) => handleDocumentFileChange(field, event.target.files?.[0])}
                      />
                    </label>
                    <p className="text-xs text-slate-500">
                      {hasQuestionSpecificUpload
                        ? "Selected for this question"
                        : value
                          ? "From profile uploads"
                          : "Upload a file for this question"}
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
                    className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-accent"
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
                    className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-accent"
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
                    className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-accent"
                  />
                )}
              </div>

              {sourceNote ? <p className="mt-2 text-xs text-slate-500">{sourceNote}</p> : null}
              {generationMessages[field.id] ? (
                <p className="mt-2 text-xs text-slate-500">{generationMessages[field.id]}</p>
              ) : null}
            </div>
          </div>
        );
      })}
      <div className="border-t border-line/70 px-4 py-4 sm:px-5">
        <div className="space-y-3">
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex rounded-2xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Submitting..." : "Submit"}
          </button>
          {submitState ? (
            <div
              className={`rounded-2xl px-4 py-3 text-sm ${
                submitState.status === "submitted"
                  ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              {submitState.message}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Final edited answers are learned only after a successful Greenhouse submission.
            </p>
          )}
        </div>
      </div>
    </form>
  );
}
