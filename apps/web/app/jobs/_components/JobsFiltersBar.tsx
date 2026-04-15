"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  majorFilterOptions,
  jobTypeFilterOptions,
  stateFilterOptions,
  workModeFilterOptions,
} from "@/lib/job-filters";
import { getJobMajorLabel } from "@/lib/job-major-classifier";
import type { JobMajorSlug, JobsFilterDefaults, JobsFilters } from "@/lib/types";

type JobsFiltersBarProps = {
  filters: JobsFilters;
  defaults: JobsFilterDefaults;
  embedded?: boolean;
  preservedSearchParams?: Record<string, string>;
};

export function JobsFiltersBar({
  filters,
  defaults,
  embedded = false,
  preservedSearchParams = {},
}: JobsFiltersBarProps) {
  const [selectedMajors, setSelectedMajors] = useState<JobMajorSlug[]>(filters.majors);
  const serializedFilterMajors = filters.majors.join(",");

  useEffect(() => {
    setSelectedMajors(filters.majors);
  }, [serializedFilterMajors, filters.majors]);

  const selectedMajorLabels = selectedMajors.map((major) => getJobMajorLabel(major));
  const compactMajorLabels = selectedMajorLabels.slice(0, 3);
  const remainingMajorCount = Math.max(selectedMajorLabels.length - compactMajorLabels.length, 0);
  const encodedMajors = useMemo(
    () => (selectedMajors.length > 0 ? selectedMajors.join(",") : "all"),
    [selectedMajors],
  );

  const buildFiltersHref = (majors: string[]) => {
    const searchParams = new URLSearchParams();

    for (const [key, value] of Object.entries(preservedSearchParams)) {
      if (value) {
        searchParams.set(key, value);
      }
    }

    if (majors.length === 0) {
      searchParams.set("majors", "all");
    } else {
      for (const major of majors) {
        searchParams.append("majors", major);
      }
    }

    searchParams.set("state", filters.state);
    searchParams.set("workMode", filters.workMode);
    searchParams.set("jobType", filters.jobType);
    searchParams.set("majorsMode", "custom");

    return `/jobs?${searchParams.toString()}`;
  };

  const resetHref = buildFiltersHref(defaults.majors);
  const containerClassName = embedded ? "space-y-0" : "rounded-3xl border border-line bg-white/95 p-5 shadow-sm";
  const toggleMajor = (major: JobMajorSlug) => {
    setSelectedMajors((currentMajors) =>
      currentMajors.includes(major)
        ? currentMajors.filter((currentMajor) => currentMajor !== major)
        : [...currentMajors, major],
    );
  };

  return (
    <section className={containerClassName}>
      <div className="space-y-1">
        <h2 className="text-base font-semibold text-ink">Jobs Filters</h2>
        <p className="text-sm text-slate-600">Choose one or more majors and we&apos;ll match related roles automatically.</p>
      </div>

      <form method="get" className="mt-4 space-y-4">
        {Object.entries(preservedSearchParams).map(([key, value]) => (
          <input key={key} type="hidden" name={key} value={value} />
        ))}
        <input type="hidden" name="majorsMode" value="custom" />
        <input type="hidden" name="majors" value={encodedMajors} />
        <div className="space-y-4">
          <fieldset className="space-y-3 text-sm">
            <legend className="text-sm font-semibold text-ink">Major</legend>

            <details className="group rounded-2xl border border-line bg-slate-50/70">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 marker:content-none">
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                    Selected majors
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {selectedMajors.length === 0 ? (
                      <span className="rounded-full border border-dashed border-line bg-white px-2.5 py-1 text-xs text-slate-500">
                        All majors
                      </span>
                    ) : (
                      <>
                        {compactMajorLabels.map((label) => (
                          <span
                            key={label}
                            className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600"
                          >
                            {label}
                          </span>
                        ))}
                        {remainingMajorCount > 0 ? (
                          <span className="rounded-full border border-dashed border-line bg-white px-2.5 py-1 text-xs text-slate-500">
                            +{remainingMajorCount} more
                          </span>
                        ) : null}
                      </>
                    )}
                  </div>
                </div>
                      <span className="text-xs font-semibold text-slate-500 transition group-open:rotate-180">⌄</span>
              </summary>

              <div className="border-t border-line px-4 py-3">
                <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                  {majorFilterOptions.map((option) => (
                    <label
                      key={option.value}
                      className="flex items-center gap-2 rounded-2xl border border-line bg-white px-3 py-2 text-sm text-ink"
                    >
                      <input
                        type="checkbox"
                        checked={selectedMajors.includes(option.value)}
                        onChange={() => toggleMajor(option.value)}
                        className="h-4 w-4 rounded border-line text-accent"
                      />
                      <span className="min-w-0 truncate">{option.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </details>

            <div className="flex flex-wrap gap-2">
              {selectedMajors.length === 0 ? (
                <span className="rounded-full border border-dashed border-line bg-white px-3 py-1 text-xs text-slate-500">
                  All majors
                </span>
              ) : (
                selectedMajors.map((major) => (
                  <button
                    key={major}
                    type="button"
                    onClick={() => setSelectedMajors((currentMajors) => currentMajors.filter((value) => value !== major))}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600"
                  >
                    {getJobMajorLabel(major)} ×
                  </button>
                ))
              )}
            </div>

            <div className="flex flex-wrap gap-3 text-xs">
              <button
                type="button"
                onClick={() => setSelectedMajors([])}
                className="font-medium text-slate-500 underline-offset-4 hover:underline"
              >
                Clear majors
              </button>
              <Link href={resetHref} className="font-medium text-slate-500 underline-offset-4 hover:underline">
                Use profile defaults
              </Link>
            </div>
          </fieldset>

          <label className="space-y-2 text-sm">
            <span className="font-semibold text-ink">State</span>
            <select
              name="state"
              defaultValue={filters.state}
              className="w-full rounded-2xl border border-line bg-white px-4 py-3 text-sm text-ink outline-none"
            >
              {stateFilterOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-2 text-sm">
            <span className="font-semibold text-ink">Work mode</span>
            <select
              name="workMode"
              defaultValue={filters.workMode}
              className="w-full rounded-2xl border border-line bg-white px-4 py-3 text-sm text-ink outline-none"
            >
              {workModeFilterOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-2 text-sm">
            <span className="font-semibold text-ink">Job type</span>
            <select
              name="jobType"
              defaultValue={filters.jobType}
              className="w-full rounded-2xl border border-line bg-white px-4 py-3 text-sm text-ink outline-none"
            >
              {jobTypeFilterOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="space-y-3 border-t border-line pt-4">
          <button
            type="submit"
            className="w-full rounded-2xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white"
          >
            Apply filters
          </button>
          <Link
            href={resetHref}
            className="flex w-full items-center justify-center rounded-2xl border border-line bg-white px-4 py-2.5 text-sm font-semibold text-ink"
          >
            Reset to profile defaults
          </Link>
          <p className="text-xs leading-5 text-slate-500">
            Defaults use {defaults.profileFieldsUsed.join(", ") || "fallback All values"}.
          </p>
        </div>
      </form>
    </section>
  );
}
