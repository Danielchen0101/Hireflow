import { applyToJobAction, refreshMatchesAction, seedMockJobsAction } from "./actions";

export function SeedJobsButton() {
  return (
    <form action={seedMockJobsAction}>
      <button className="rounded-2xl bg-accent px-4 py-3 text-sm font-semibold text-white">
        Seed mock jobs
      </button>
    </form>
  );
}

export function RefreshMatchesButton() {
  return (
    <form action={refreshMatchesAction}>
      <button className="rounded-2xl border border-line bg-white px-4 py-3 text-sm font-semibold text-ink">
        Refresh matches
      </button>
    </form>
  );
}

export function ApplyButton({ jobPostId, disabled }: { jobPostId: string; disabled: boolean }) {
  return (
    <form action={applyToJobAction}>
      <input type="hidden" name="jobPostId" value={jobPostId} />
      <button
        disabled={disabled}
        className="rounded-2xl bg-accent px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        {disabled ? "Queued" : "Apply"}
      </button>
    </form>
  );
}
