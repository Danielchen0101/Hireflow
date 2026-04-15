import Link from "next/link";
import { redirect } from "next/navigation";
import { hasSupabaseClientEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AppPage() {
  if (!hasSupabaseClientEnv()) {
    redirect("/login?next=/app");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/app");
  }

  return (
    <section className="relative left-1/2 -my-10 min-h-[calc(100vh-4.5rem)] w-screen -translate-x-1/2 overflow-hidden bg-slate-950 px-5 py-12 text-white sm:px-6 sm:py-16 lg:px-8">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_22%_10%,rgba(20,184,166,0.24),transparent_28rem),radial-gradient(circle_at_78%_12%,rgba(59,130,246,0.18),transparent_26rem),linear-gradient(180deg,#020617_0%,#07111f_48%,#020617_100%)]" />

      <div className="relative mx-auto w-full max-w-5xl">
        <div className="rounded-[2rem] border border-white/10 bg-slate-900/75 p-6 shadow-2xl shadow-slate-950/60 backdrop-blur sm:p-8 lg:p-10">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <span className="inline-flex rounded-full border border-teal-300/20 bg-teal-300/10 px-4 py-2 text-sm font-medium text-teal-100">
                Protected workspace
              </span>
              <h1 className="mt-6 max-w-3xl text-4xl font-semibold tracking-[-0.045em] text-white sm:text-5xl">
                Welcome to your JobPilot workspace.
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-7 text-slate-300 sm:text-lg sm:leading-8">
                You are authenticated. This page is only available after signing in.
              </p>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
              <p className="text-sm font-medium text-slate-400">Signed in as</p>
              <p className="mt-2 break-all text-base font-semibold text-white">
                {user.email ?? "Authenticated user"}
              </p>
            </div>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {[
              { href: "/dashboard", label: "Dashboard", description: "Review application activity." },
              { href: "/jobs", label: "Jobs", description: "Explore and manage matched roles." },
              { href: "/profile", label: "Profile", description: "Update your profile and preferences." },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 transition hover:border-teal-200/40 hover:bg-white/[0.07]"
              >
                <h2 className="text-lg font-semibold text-white">{item.label}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-300">{item.description}</p>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
