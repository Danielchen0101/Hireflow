import { Suspense } from "react";
import { AuthForm } from "./auth-form";

export default function LoginPage() {
  return (
    <section className="relative left-1/2 -my-10 flex min-h-[calc(100vh-4.5rem)] w-screen -translate-x-1/2 items-center justify-center overflow-hidden bg-slate-950 px-5 py-12 text-white sm:px-6 sm:py-14 lg:px-8">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_22%_10%,rgba(20,184,166,0.28),transparent_28rem),radial-gradient(circle_at_78%_12%,rgba(59,130,246,0.22),transparent_26rem),linear-gradient(180deg,#020617_0%,#07111f_48%,#020617_100%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-teal-300/70 to-transparent" />

      <div className="relative z-10 mx-auto flex w-full max-w-md flex-col items-center">
        <div className="mb-7 text-center sm:mb-8">
          <span className="inline-flex items-center gap-2 rounded-full border border-teal-300/20 bg-white/5 px-4 py-2 text-sm font-medium text-teal-100 shadow-lg shadow-teal-950/20 backdrop-blur">
            <span className="h-2 w-2 rounded-full bg-teal-300 shadow-[0_0_18px_rgba(94,234,212,0.9)]" />
            JobPilot
          </span>
          <h1 className="mt-5 text-3xl font-semibold tracking-[-0.04em] text-white sm:text-4xl">
            Welcome to JobPilot
          </h1>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-slate-300 sm:text-base">
            Sign in or create an account to keep your job search organized.
          </p>
        </div>

        <Suspense
          fallback={
            <div className="h-96 w-full rounded-[2rem] border border-white/10 bg-slate-900/75 shadow-2xl shadow-slate-950/60" />
          }
        >
          <AuthForm />
        </Suspense>
      </div>
    </section>
  );
}
