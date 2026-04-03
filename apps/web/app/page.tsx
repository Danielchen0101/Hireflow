export default function HomePage() {
  return (
    <section className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
      <div className="space-y-6">
        <span className="inline-flex rounded-full border border-accent/20 bg-accent/10 px-3 py-1 text-sm font-medium text-accent">
          MVP-first job automation
        </span>
        <div className="space-y-4">
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
            Apply to matched jobs with a simple, cheap local-first stack.
          </h1>
          <p className="max-w-2xl text-lg text-slate-600">
            JobPilot combines Next.js, Supabase, and a lightweight Python worker so users can
            manage profiles, track applications, and automate low-cost application workflows.
          </p>
        </div>
      </div>
      <div className="rounded-3xl border border-line bg-white/85 p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-ink">What this scaffold includes</h2>
        <ul className="mt-4 space-y-3 text-sm text-slate-600">
          <li>App Router + TypeScript + Tailwind setup</li>
          <li>Shared navigation for core product routes</li>
          <li>Room for Supabase auth, storage, and realtime next</li>
        </ul>
      </div>
    </section>
  );
}
