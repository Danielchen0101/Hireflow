"use client";

import { useFormStatus } from "react-dom";
import { applyToJobAction, refreshMatchesAction } from "./actions";

function SubmitButton({
  children,
  pendingLabel,
  className,
  disabled = false,
}: {
  children: string;
  pendingLabel: string;
  className: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();

  return (
    <button disabled={disabled || pending} className={className}>
      {pending ? pendingLabel : children}
    </button>
  );
}

export function RefreshMatchesButton({ returnTo }: { returnTo: string }) {
  return (
    <form action={refreshMatchesAction}>
      <input type="hidden" name="returnTo" value={returnTo} />
      <SubmitButton
        pendingLabel="Refreshing..."
        className="rounded-2xl border border-line bg-white px-4 py-3 text-sm font-semibold text-ink disabled:cursor-not-allowed disabled:opacity-60"
      >
        Refresh matches
      </SubmitButton>
    </form>
  );
}

export function ApplyButton({ jobPostId, disabled }: { jobPostId: string; disabled: boolean }) {
  return (
    <form action={applyToJobAction}>
      <input type="hidden" name="jobPostId" value={jobPostId} />
      <SubmitButton
        disabled={disabled}
        pendingLabel="Queueing..."
        className="rounded-2xl bg-accent px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        {disabled ? "Queued" : "Apply"}
      </SubmitButton>
    </form>
  );
}
