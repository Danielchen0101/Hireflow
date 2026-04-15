import Link from "next/link";

const capabilities = [
  {
    title: "AI-assisted job matching",
    description: "Prioritize roles that line up with your resume, skills, and target locations.",
  },
  {
    title: "Application tracking",
    description: "Keep the roles you care about organized from discovery through follow-up.",
  },
  {
    title: "Auto-apply workflow",
    description: "Prepare repeatable steps for applications you choose to move forward with.",
  },
  {
    title: "Resume-based matching",
    description: "Use your resume context to compare opportunities more consistently.",
  },
  {
    title: "Clear status timeline",
    description: "See which roles are saved, in review, ready to apply, or waiting for follow-up.",
  },
];

const helpItems = [
  "Create an account",
  "Complete your profile",
  "Choose preferences",
  "Discover matches",
  "Track and manage applications",
];

const jobMarkets = ["Handshake", "Indeed", "LinkedIn"];

const faqs = [
  {
    question: "What does JobPilot do?",
    answer: "JobPilot helps organize job discovery, matching, application tracking, and application workflow prep.",
  },
  {
    question: "Who is it for?",
    answer: "It is designed for job seekers who want a calmer way to compare roles and keep applications moving.",
  },
  {
    question: "What does Try it now mean?",
    answer: "It opens the create-account flow so you can start setting up your profile and preferences.",
  },
  {
    question: "Does it support internships and full-time roles?",
    answer: "Yes. The product is framed around internships, new grad roles, and full-time opportunities.",
  },
  {
    question: "Is auto-apply fully automatic?",
    answer: "The auto-apply workflow is still evolving, so the current wording focuses on preparation and organization.",
  },
];

export default function HomePage() {
  return (
    <div className="relative left-1/2 -my-10 min-h-[calc(100vh-4.5rem)] w-screen -translate-x-1/2 overflow-hidden bg-slate-950 text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_8%,rgba(20,184,166,0.30),transparent_30rem),radial-gradient(circle_at_84%_4%,rgba(59,130,246,0.24),transparent_28rem),radial-gradient(circle_at_50%_42%,rgba(15,118,110,0.14),transparent_34rem),linear-gradient(180deg,#020617_0%,#07111f_45%,#020617_100%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-teal-300/70 to-transparent" />

      <section id="home" className="relative scroll-mt-24 px-5 py-14 sm:px-6 sm:py-16 md:py-20 lg:px-8 lg:py-20 xl:py-28">
        <div className="mx-auto grid w-full max-w-7xl gap-10 md:gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(360px,0.95fr)] lg:items-center xl:gap-16">
          <div className="space-y-6 sm:space-y-7 lg:space-y-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-300/20 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-teal-100 shadow-lg shadow-teal-950/20 backdrop-blur sm:px-4 sm:py-2 sm:text-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-300 shadow-[0_0_18px_rgba(94,234,212,0.9)] sm:h-2 sm:w-2" />
              JobPilot
            </div>
            <div className="space-y-4 sm:space-y-5">
              <h1 className="max-w-5xl text-[clamp(2.55rem,10vw,4.6rem)] font-semibold leading-[0.95] tracking-[-0.055em] text-white lg:text-[clamp(4.2rem,6vw,6.35rem)]">
                Navigate your job search with an AI co-pilot.
              </h1>
              <p className="max-w-2xl text-base leading-7 text-slate-300 sm:text-lg sm:leading-8 lg:max-w-xl xl:max-w-2xl xl:text-xl xl:leading-9">
                JobPilot helps job seekers find relevant roles, compare matches, track applications,
                and prepare repeatable application workflows from one focused workspace.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                href="/login?mode=sign-up&next=/dashboard"
                className="inline-flex items-center justify-center rounded-full bg-teal-300 px-5 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-teal-500/20 hover:bg-teal-200 sm:px-6 lg:px-7 lg:py-3.5"
              >
                Try it now
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white backdrop-blur hover:border-teal-200/60 hover:bg-white/10 sm:px-6 lg:px-7 lg:py-3.5"
              >
                Login
              </Link>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[33rem] lg:max-w-none">
            <div className="absolute -inset-4 rounded-[2rem] bg-teal-400/10 blur-3xl sm:-inset-6 lg:-inset-8" />
            <div className="relative rounded-[1.5rem] border border-white/10 bg-slate-900/75 p-3 shadow-2xl shadow-slate-950/60 backdrop-blur sm:rounded-[1.75rem] sm:p-4 xl:p-5">
              <div className="rounded-[1.15rem] border border-white/10 bg-slate-950/80 p-4 sm:rounded-[1.35rem] sm:p-5 xl:p-6">
                <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
                  <div>
                    <p className="text-xs font-medium text-teal-200 sm:text-sm">Match queue</p>
                    <p className="mt-1 text-[0.7rem] text-slate-400 sm:text-xs">Resume-aware opportunities</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-teal-300/10 px-2.5 py-1 text-[0.65rem] font-medium text-teal-100 sm:px-3 sm:text-xs">
                    Live view
                  </span>
                </div>

                <div className="mt-4 space-y-3 sm:mt-5">
                  {[
                    ["Growth Analyst Intern", "92% match", "Review"],
                    ["Software Engineer Intern", "88% match", "Track"],
                    ["Data Operations Associate", "81% match", "Prepare"],
                  ].map(([role, match, status]) => (
                    <div
                      key={role}
                      className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 transition hover:border-teal-200/30 hover:bg-white/[0.07] sm:p-4"
                    >
                      <div className="flex items-start justify-between gap-3 sm:gap-4">
                        <div>
                          <h2 className="text-xs font-semibold text-white sm:text-sm">{role}</h2>
                          <p className="mt-1 text-[0.7rem] text-slate-400 sm:text-xs">
                            {match} based on resume signals
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full border border-white/10 px-2.5 py-1 text-[0.65rem] text-slate-200 sm:px-3 sm:text-xs">
                          {status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 text-center text-[0.7rem] text-slate-400 sm:mt-5 sm:gap-3 sm:text-xs">
                  {["Discover", "Match", "Track"].map((step) => (
                    <div key={step} className="rounded-2xl border border-white/10 bg-white/[0.03] px-2 py-3 sm:px-3 sm:py-4">
                      <p className="font-semibold text-slate-100">{step}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="relative scroll-mt-24 border-t border-white/10 px-5 py-12 sm:px-6 sm:py-14 md:py-16 lg:px-8 xl:py-20">
        <div className="mx-auto grid w-full max-w-7xl gap-8 lg:grid-cols-[0.85fr_1.15fr] xl:gap-12">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-teal-200 sm:text-sm sm:tracking-[0.3em]">
              Features
            </p>
            <h2 className="mt-4 text-[clamp(1.9rem,6vw,3rem)] font-semibold leading-tight tracking-[-0.035em] text-white">
              A focused layer for the messy parts of job searching.
            </h2>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base sm:leading-7">
              JobPilot is built to help users find jobs, match roles against their resume, track application
              progress, and organize selected auto-apply workflows without turning the homepage into an
              internal dashboard.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
            {capabilities.map((item) => (
              <article
                key={item.title}
                className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 shadow-lg shadow-slate-950/20 backdrop-blur sm:p-6 xl:p-7"
              >
                <div className="mb-4 h-9 w-9 rounded-2xl bg-gradient-to-br from-teal-300 to-sky-400 shadow-lg shadow-teal-950/30 sm:mb-5 sm:h-10 sm:w-10" />
                <h3 className="text-base font-semibold text-white sm:text-lg">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-300 sm:mt-3">{item.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="relative scroll-mt-24 border-t border-white/10 px-5 py-12 sm:px-6 sm:py-14 md:py-16 lg:px-8 xl:py-20">
        <div className="mx-auto grid w-full max-w-7xl gap-4 lg:grid-cols-2 lg:gap-6">
          <div className="rounded-[1.75rem] border border-white/10 bg-white/[0.04] p-6 backdrop-blur sm:rounded-[2rem] sm:p-8 xl:p-10">
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-teal-200 sm:text-sm sm:tracking-[0.3em]">
              How it works
            </p>
            <h2 className="mt-4 text-[clamp(1.85rem,5.6vw,2.75rem)] font-semibold leading-tight tracking-[-0.035em] text-white">
              Start with your profile, then keep the search moving.
            </h2>
            <p className="mt-4 text-sm leading-6 text-slate-300 sm:text-base sm:leading-7">
              Use JobPilot as a calm command center for preferences, matches, and application progress.
            </p>
          </div>
          <div className="grid gap-3">
            {helpItems.map((item, index) => (
              <div
                key={item}
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-900/60 p-3.5 backdrop-blur sm:gap-4 sm:p-4 xl:p-5"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-300/10 text-xs font-semibold text-teal-100 sm:h-9 sm:w-9 sm:text-sm">
                  0{index + 1}
                </span>
                <p className="text-sm font-medium text-slate-100 sm:text-base">{item}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="markets" className="relative scroll-mt-24 border-t border-white/10 px-5 py-12 sm:px-6 sm:py-14 md:py-16 lg:px-8 xl:py-20">
        <div className="mx-auto w-full max-w-7xl rounded-[1.75rem] border border-teal-200/10 bg-gradient-to-br from-teal-400/10 via-slate-900/80 to-sky-500/10 p-6 backdrop-blur sm:rounded-[2rem] sm:p-8 lg:p-10 xl:p-12">
          <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center xl:gap-12">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.26em] text-teal-200 sm:text-sm sm:tracking-[0.3em]">
                Supported job markets
              </p>
              <h2 className="mt-4 text-[clamp(1.9rem,6vw,3rem)] font-semibold leading-tight tracking-[-0.035em] text-white">
                Track opportunities from the job boards you already use.
              </h2>
              <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base sm:leading-7">
                Built for opportunities discovered on Handshake, Indeed, and LinkedIn. Track and manage
                jobs from Handshake, Indeed, and LinkedIn in a single JobPilot workspace.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
              {jobMarkets.map((market) => (
                <div
                  key={market}
                  className="rounded-3xl border border-white/10 bg-white/[0.06] p-5 text-center shadow-lg shadow-slate-950/20 sm:p-6 xl:p-8"
                >
                  <p className="text-base font-semibold text-white sm:text-lg xl:text-xl">{market}</p>
                  <p className="mt-2 text-[0.7rem] uppercase tracking-[0.2em] text-slate-400 sm:text-xs sm:tracking-[0.22em]">
                    Job source
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="faq" className="relative scroll-mt-24 border-t border-white/10 px-5 py-12 sm:px-6 sm:py-14 md:py-16 lg:px-8 xl:py-20">
        <div className="mx-auto grid w-full max-w-7xl gap-8 lg:grid-cols-[0.8fr_1.2fr] xl:gap-12">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-teal-200 sm:text-sm sm:tracking-[0.3em]">
              FAQ
            </p>
            <h2 className="mt-4 text-[clamp(1.9rem,6vw,3rem)] font-semibold leading-tight tracking-[-0.035em] text-white">
              Quick answers for new visitors.
            </h2>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base sm:leading-7">
              A short overview of what JobPilot is, who it is for, and what to expect from the public preview.
            </p>
          </div>
          <div className="grid gap-3">
            {faqs.map((item) => (
              <article
                key={item.question}
                className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 shadow-lg shadow-slate-950/20 backdrop-blur sm:p-6"
              >
                <h3 className="text-base font-semibold text-white sm:text-lg">{item.question}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-300">{item.answer}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="relative border-t border-white/10 px-5 py-14 text-center sm:px-6 sm:py-16 md:py-20 lg:px-8 xl:py-24">
        <p className="text-xs font-semibold uppercase tracking-[0.26em] text-teal-200 sm:text-sm sm:tracking-[0.3em]">
          Ready when you are
        </p>
        <h2 className="mx-auto mt-4 max-w-4xl text-[clamp(2rem,7vw,4.25rem)] font-semibold leading-tight tracking-[-0.045em] text-white">
          Bring structure to your next job search.
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base sm:leading-7 lg:text-lg lg:leading-8">
          Start with your profile, then use JobPilot to organize better-fit roles and application progress.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:mt-8 sm:flex-row">
          <Link
            href="/login?mode=sign-up&next=/dashboard"
            className="inline-flex items-center justify-center rounded-full bg-teal-300 px-5 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-teal-500/20 hover:bg-teal-200 sm:px-6 lg:px-7 lg:py-3.5"
          >
            Try it now
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white hover:border-teal-200/60 hover:bg-white/10 sm:px-6 lg:px-7 lg:py-3.5"
          >
            Login
          </Link>
        </div>
      </section>
    </div>
  );
}
