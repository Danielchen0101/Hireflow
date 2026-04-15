"use client";

import { useEffect, useRef, useState } from "react";

const DEFAULT_WHAT = "software engineer intern";
const DEFAULT_WHERE = "New York, NY";
const INDEED_SCRIPT_ID = "indeed-publisher-plugin-script";
const INDEED_SCRIPT_SRC = "https://plugins.indeed.com/publisher-plugin/main.js";
const INDEED_SEARCH_LIMIT = 10;

const partnerAppId = process.env.NEXT_PUBLIC_INDEED_PARTNER_APP_ID;
const placementId = process.env.NEXT_PUBLIC_INDEED_PLACEMENT_ID;

type PluginStatus = "missing-config" | "loading" | "ready" | "error";

type IndeedPluginEventDetail = {
  type?: string;
  payload?: {
    success?: boolean;
  };
};

function readSearchValue(value: string | null, fallback: string) {
  const trimmed = value?.trim();

  return trimmed ? trimmed : fallback;
}

export function IndeedJobsPanel({
  what: preferredWhat,
  where: preferredWhere,
}: {
  what?: string;
  where?: string;
}) {
  const pluginRootRef = useRef<HTMLDivElement>(null);
  const [pluginStatus, setPluginStatus] = useState<PluginStatus>(
    partnerAppId && placementId ? "loading" : "missing-config",
  );
  const [pluginMessage, setPluginMessage] = useState<string | null>(
    partnerAppId && placementId ? "Loading Indeed jobs..." : null,
  );

  const what = readSearchValue(preferredWhat ?? null, DEFAULT_WHAT);
  const where = readSearchValue(preferredWhere ?? null, DEFAULT_WHERE);
  const isConfigured = Boolean(partnerAppId && placementId);

  useEffect(() => {
    const pluginRoot = pluginRootRef.current;

    if (!isConfigured || !pluginRoot) {
      setPluginStatus("missing-config");
      setPluginMessage(null);
      return;
    }

    setPluginStatus("loading");
    setPluginMessage("Loading Indeed jobs...");
    pluginRoot.innerHTML = "";

    const handlePluginEvent = (event: Event) => {
      const { detail } = event as CustomEvent<IndeedPluginEventDetail>;

      if (detail?.type !== "load") {
        return;
      }

      if (detail.payload?.success) {
        console.info("[IndeedJobsPanel] Indeed jobs rendered successfully.", { what, where });
        setPluginStatus("ready");
        setPluginMessage(null);
        return;
      }

      console.warn("[IndeedJobsPanel] Indeed jobs failed to render.", { what, where, detail });
      setPluginStatus("error");
      setPluginMessage("Indeed jobs could not be loaded right now.");
    };

    pluginRoot.addEventListener("indeed-plugin-event", handlePluginEvent as EventListener);

    const existingScript = document.getElementById(INDEED_SCRIPT_ID);
    if (existingScript) {
      existingScript.remove();
    }

    const script = document.createElement("script");
    script.id = INDEED_SCRIPT_ID;
    script.src = INDEED_SCRIPT_SRC;
    script.defer = true;
    script.crossOrigin = "anonymous";
    script.onload = () => {
      console.info("[IndeedJobsPanel] Indeed publisher plugin script loaded.", { what, where });
    };
    script.onerror = () => {
      console.error("[IndeedJobsPanel] Failed to load Indeed publisher plugin script.");
      setPluginStatus("error");
      setPluginMessage("Indeed jobs script failed to load.");
    };

    document.body.appendChild(script);

    return () => {
      pluginRoot.removeEventListener("indeed-plugin-event", handlePluginEvent as EventListener);
      pluginRoot.innerHTML = "";
    };
  }, [isConfigured, what, where]);

  return (
    <section className="rounded-3xl border border-line bg-white/90 p-6 shadow-sm">
      <div className="space-y-2">
        <h2 className="text-xl font-semibold text-ink">Indeed Jobs</h2>
        <p className="max-w-3xl text-sm text-slate-600">
          Browse matching jobs and continue on Indeed to apply.
        </p>
        <p className="text-xs text-slate-500">
          Search: {what} {where ? `• ${where}` : ""}
        </p>
      </div>

      {!isConfigured ? (
        <div className="mt-4 rounded-2xl border border-dashed border-line bg-slate-50/80 p-4 text-sm text-slate-600">
          <p className="font-medium text-ink">Indeed integration not configured yet.</p>
          <p className="mt-2">
            Add <code>NEXT_PUBLIC_INDEED_PARTNER_APP_ID</code> and{" "}
            <code>NEXT_PUBLIC_INDEED_PLACEMENT_ID</code> to render official Indeed jobs here.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {pluginStatus === "loading" ? (
            <p className="text-sm text-slate-500" aria-live="polite">
              {pluginMessage}
            </p>
          ) : null}

          {pluginStatus === "error" ? (
            <p
              className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
              role="alert"
            >
              {pluginMessage}
            </p>
          ) : null}

          <div
            ref={pluginRootRef}
            className="min-h-24 overflow-hidden rounded-2xl"
            data-indeed-plugin-type="job-search"
            data-indeed-partner-app-id={partnerAppId}
            data-indeed-placement-id={placementId}
            data-indeed-search-limit={INDEED_SEARCH_LIMIT}
            data-indeed-search-what={what}
            data-indeed-search-where={where}
          />
        </div>
      )}
    </section>
  );
}
