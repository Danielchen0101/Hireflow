"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import type {
  AiApplicationDraft,
  AiJobSummary,
  GreenhouseApplicationDraft,
  GreenhouseJobDetail,
  GreenhouseJobSummary,
} from "@/lib/types";

type RequestState<T> =
  | { status: "loading"; data: null; error: null }
  | { status: "ready"; data: T; error: null }
  | { status: "error"; data: null; error: string };

type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

const aiResponseCache = new Map<string, unknown>();
const aiRequestCache = new Map<string, Promise<unknown>>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUsefulSummaryText(value: string | null | undefined) {
  const normalizedValue = value?.trim().toLowerCase();

  if (!normalizedValue) {
    return false;
  }

  return !(
    normalizedValue.includes("summarization is unavailable") ||
    normalizedValue.includes("ai summary is unavailable")
  );
}

function CompactSummaryCard({
  title,
  children,
  className = "",
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`self-start rounded-xl border border-line bg-slate-50 px-3 py-1.5 ${className}`}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
        {title}
      </p>
      <div className="mt-0.5 text-sm leading-5 text-slate-700">{children}</div>
    </div>
  );
}

function CompactSummaryList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-0.5">
      {items.map((item) => (
        <li key={item}>• {item}</li>
      ))}
    </ul>
  );
}

async function postJson<T>(url: string, body: string) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body,
  });

  let payload: unknown = null;

  try {
    payload = (await response.json()) as ApiResponse<T>;
  } catch {
    throw new Error("The AI response could not be read.");
  }

  if (!isRecord(payload) || typeof payload.ok !== "boolean") {
    throw new Error("The AI response was malformed.");
  }

  if (!response.ok || payload.ok === false) {
    throw new Error(typeof payload.error === "string" ? payload.error : "The AI request failed.");
  }

  return payload.data as T;
}

function useAiRequest<T>(url: string, body: Record<string, unknown>, cacheKey: string): RequestState<T> {
  const [state, setState] = useState<RequestState<T>>({
    status: "loading",
    data: null,
    error: null,
  });
  const requestIdRef = useRef(0);
  const requestBody = JSON.stringify(body);
  const requestKey = `${url}:${cacheKey}`;

  useEffect(() => {
    const currentRequestId = requestIdRef.current + 1;
    requestIdRef.current = currentRequestId;
    let isActive = true;

    const cachedResponse = aiResponseCache.get(requestKey) as T | undefined;
    if (cachedResponse) {
      setState({
        status: "ready",
        data: cachedResponse,
        error: null,
      });

      return () => {
        isActive = false;
      };
    }

    setState({
      status: "loading",
      data: null,
      error: null,
    });

    const existingRequest = aiRequestCache.get(requestKey) as Promise<T> | undefined;
    const requestPromise =
      existingRequest ??
      postJson<T>(url, requestBody)
        .then((data) => {
          aiResponseCache.set(requestKey, data);
          return data;
        })
        .finally(() => {
          aiRequestCache.delete(requestKey);
        });

    if (!existingRequest) {
      aiRequestCache.set(requestKey, requestPromise);
    }

    void requestPromise
      .then((data) => {
        if (!isActive || requestIdRef.current !== currentRequestId) {
          return;
        }

        setState({
          status: "ready",
          data,
          error: null,
        });
      })
      .catch((error: unknown) => {
        if (!isActive || requestIdRef.current !== currentRequestId) {
          return;
        }

        setState({
          status: "error",
          data: null,
          error: error instanceof Error ? error.message : "The AI request failed.",
        });
      });

    return () => {
      isActive = false;
    };
  }, [requestBody, requestKey, url]);

  return state;
}

function LoadingCard({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4 text-sm text-slate-500" aria-live="polite">
      {message}
    </div>
  );
}

function ErrorCard({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800" role="status">
      {message}
    </div>
  );
}

function ApplicationDraftContent({
  draft,
  mode,
}: {
  draft: AiApplicationDraft;
  mode: "preview" | "full";
}) {
  const shortAnswers = mode === "preview" ? draft.shortAnswers.slice(0, 2) : draft.shortAnswers;

  return (
    <div className="rounded-2xl border border-teal-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="text-base font-semibold text-ink">{draft.headline || "AI application draft"}</h4>
        <span className="text-xs font-medium text-slate-500">AI-assisted draft</span>
      </div>

      <div className="mt-4 space-y-3">
        <div className="rounded-2xl border border-line bg-slate-50 p-3">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Why interested</p>
          <p className="mt-1 text-sm leading-6 text-slate-700">{draft.whyInterested}</p>
        </div>

        <div className="rounded-2xl border border-line bg-slate-50 p-3">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Why fit</p>
          <p className="mt-1 text-sm leading-6 text-slate-700">{draft.whyFit}</p>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-2xl border border-line bg-slate-50 p-3">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Top matching skills</p>
            {draft.topMatchingSkills.length === 0 ? (
              <p className="mt-1 text-sm text-slate-500">No clear matching skills were identified yet.</p>
            ) : (
              <ul className="mt-2 space-y-2 text-sm leading-6 text-slate-700">
                {draft.topMatchingSkills.map((item) => (
                  <li key={item}>• {item}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border border-line bg-slate-50 p-3">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Resume highlights</p>
            {draft.resumeHighlights.length === 0 ? (
              <p className="mt-1 text-sm text-slate-500">No resume highlights were identified yet.</p>
            ) : (
              <ul className="mt-2 space-y-2 text-sm leading-6 text-slate-700">
                {draft.resumeHighlights.map((item) => (
                  <li key={item}>• {item}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {shortAnswers.length > 0 ? (
          <div className="rounded-2xl border border-line bg-slate-50 p-3">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Short answers</p>
            <div className="mt-3 space-y-3">
              {shortAnswers.map((answer, index) => (
                <div key={`${answer.questionType}-${answer.question}-${index}`} className="rounded-2xl border border-white bg-white p-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                    {answer.questionType}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-ink">{answer.question}</p>
                  <p className="mt-1 text-sm leading-6 text-slate-700">{answer.answer}</p>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {mode === "full" && draft.coverLetter ? (
          <div className="rounded-2xl border border-line bg-slate-50 p-3">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Cover letter</p>
            <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-700">{draft.coverLetter}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function AiApplicationDraftPanel({
  cacheKey,
  body,
  mode,
  loadingMessage,
  errorMessage,
}: {
  cacheKey: string;
  body: Record<string, unknown>;
  mode: "preview" | "full";
  loadingMessage: string;
  errorMessage: string;
}) {
  const searchParams = useSearchParams();
  const isLocalQaPreview = searchParams.get("qaPreview") === "1";
  const state = useAiRequest<AiApplicationDraft>(
    isLocalQaPreview ? "/api/ai/application-draft?qaPreview=1" : "/api/ai/application-draft",
    body,
    cacheKey,
  );

  if (state.status === "loading") {
    return <LoadingCard message={loadingMessage} />;
  }

  if (state.status === "error") {
    return <ErrorCard message={errorMessage} />;
  }

  return <ApplicationDraftContent draft={state.data} mode={mode} />;
}

export function GreenhouseAiJobSummaryPanel({
  job,
  detail,
}: {
  job: GreenhouseJobSummary;
  detail: GreenhouseJobDetail | null;
}) {
  const searchParams = useSearchParams();
  const isLocalQaPreview = searchParams.get("qaPreview") === "1";
  const state = useAiRequest<AiJobSummary>(
    isLocalQaPreview ? "/api/ai/job-summary?qaPreview=1" : "/api/ai/job-summary",
    {
      job,
      detail,
    },
    `${job.id}:${detail?.updatedAt ?? "summary"}`,
  );

  if (state.status === "loading") {
    return <LoadingCard message="Generating AI summary..." />;
  }

  if (state.status === "error") {
    return <ErrorCard message="AI summary is unavailable right now. You can still review the standard details below." />;
  }

  const summary = state.data;
  const hasFitScore = summary.fitScore > 0;
  const hasUsefulMatchReason = isUsefulSummaryText(summary.matchReason);
  const hasCompactGridContent =
    Boolean(summary.salary) ||
    Boolean(summary.location) ||
    summary.topRequirements.length > 0 ||
    summary.applicationRequirements.length > 0 ||
    summary.writingRequirements.length > 0 ||
    summary.documentRequirements.length > 0 ||
    summary.responsibilities.length > 0;
  const hasRiskGridContent = summary.frictionPoints.length > 0 || summary.redFlags.length > 0;

  return (
    <div className="rounded-2xl border border-teal-200 bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-ink">AI summary</p>
        {hasFitScore ? (
          <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700">
            Fit score {summary.fitScore}
          </span>
        ) : null}
      </div>

      {isUsefulSummaryText(summary.summary) ? (
        <p className="mt-2 text-sm leading-5 text-slate-700">{summary.summary}</p>
      ) : null}

      {hasCompactGridContent ? (
        <div className="mt-3 grid items-start gap-2 md:grid-cols-2">
        {summary.salary ? (
          <CompactSummaryCard title="Salary">{summary.salary}</CompactSummaryCard>
        ) : null}
        {summary.location ? (
          <CompactSummaryCard title="Location">{summary.location}</CompactSummaryCard>
        ) : null}
        {summary.topRequirements.length > 0 ? (
          <CompactSummaryCard title="Top requirements">
            <CompactSummaryList items={summary.topRequirements} />
          </CompactSummaryCard>
        ) : null}
        {summary.applicationRequirements.length > 0 ? (
          <CompactSummaryCard title="Application requirements">
            <CompactSummaryList items={summary.applicationRequirements} />
          </CompactSummaryCard>
        ) : null}
        {summary.writingRequirements.length > 0 ? (
          <CompactSummaryCard title="Writing requirements">
            <CompactSummaryList items={summary.writingRequirements} />
          </CompactSummaryCard>
        ) : null}
        {summary.documentRequirements.length > 0 ? (
          <CompactSummaryCard title="Document requirements">
            <CompactSummaryList items={summary.documentRequirements} />
          </CompactSummaryCard>
        ) : null}
        {summary.responsibilities.length > 0 ? (
          <CompactSummaryCard title="Responsibilities">
            <CompactSummaryList items={summary.responsibilities} />
          </CompactSummaryCard>
        ) : null}
        </div>
      ) : null}

      {hasUsefulMatchReason ? (
        <CompactSummaryCard title="Match reason" className="mt-3">
          {summary.matchReason}
        </CompactSummaryCard>
      ) : null}

      {hasRiskGridContent ? (
        <div className="mt-3 grid items-start gap-2 md:grid-cols-2">
          {summary.frictionPoints.length > 0 ? (
            <CompactSummaryCard title="Friction points">
              <CompactSummaryList items={summary.frictionPoints} />
            </CompactSummaryCard>
          ) : null}
          {summary.redFlags.length > 0 ? (
            <CompactSummaryCard title="Red flags">
              <CompactSummaryList items={summary.redFlags} />
            </CompactSummaryCard>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function GreenhouseAiApplicationDraftPanel({
  job,
  detail,
  existingDraft,
  mode = "full",
}: {
  job: GreenhouseJobSummary;
  detail: GreenhouseJobDetail | null;
  existingDraft: GreenhouseApplicationDraft | null;
  mode?: "preview" | "full";
}) {
  return (
    <AiApplicationDraftPanel
      cacheKey={`greenhouse:${job.id}:${detail?.updatedAt ?? "draft"}:${mode}`}
      body={{
        source: "greenhouse",
        job,
        detail,
        existingDraft,
      }}
      mode={mode}
      loadingMessage={mode === "preview" ? "Generating AI draft preview..." : "Generating AI application draft..."}
      errorMessage={
        mode === "preview"
          ? "AI draft preview is unavailable right now. You can still review the standard details below."
          : "AI draft is unavailable right now. You can still review the current draft below."
      }
    />
  );
}

export function StoredJobAiApplicationDraftPanel({
  jobPostId,
  mode,
}: {
  jobPostId: string;
  mode: "preview" | "full";
}) {
  return (
    <AiApplicationDraftPanel
      cacheKey={`stored:${jobPostId}:${mode}`}
      body={{
        source: "stored",
        jobPostId,
      }}
      mode={mode}
      loadingMessage={mode === "preview" ? "Generating AI draft preview..." : "Generating AI application draft..."}
      errorMessage={
        mode === "preview"
          ? "AI draft preview is unavailable right now. You can still review the standard details below."
          : "AI draft is unavailable right now. You can still review the current draft below."
      }
    />
  );
}
