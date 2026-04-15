"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { hasSupabaseClientEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";

const lookingForOptions = [
  "Internships",
  "New grad roles",
  "Full-time roles",
  "Exploring options",
];

async function confirmDevSignup(userId: string, password: string) {
  const response = await fetch("/api/dev/auth/confirm-signup", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      userId,
      password,
    }),
  });

  const payload = (await response.json().catch(() => null)) as { ok?: boolean } | null;
  return response.ok && payload?.ok === true;
}

export function AuthForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<"sign-in" | "sign-up">(
    searchParams.get("mode") === "sign-up" ? "sign-up" : "sign-in",
  );
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [lookingFor, setLookingFor] = useState(lookingForOptions[0]);
  const [message, setMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function switchMode(nextMode: "sign-in" | "sign-up") {
    setMode(nextMode);
    setMessage(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setMessage(null);

    if (mode === "sign-up" && password !== confirmPassword) {
      setMessage("Passwords do not match.");
      setIsSubmitting(false);
      return;
    }

    if (!hasSupabaseClientEnv()) {
      setMessage("Auth is not configured yet. Add the Supabase public URL and anon key to the project env.");
      setIsSubmitting(false);
      return;
    }

    const supabase = createClient();
    const redirectTo = searchParams.get("next") ?? "/dashboard";

    const result =
      mode === "sign-in"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({
            email,
            password,
            options: {
              emailRedirectTo: `${window.location.origin}/dashboard`,
              data: {
                full_name: fullName,
                looking_for: lookingFor,
              },
            },
          });

    if (result.error) {
      setMessage(result.error.message);
      setIsSubmitting(false);
      return;
    }

    if (mode === "sign-up" && result.data.session) {
      router.replace(redirectTo);
      router.refresh();
      return;
    }

    if (mode === "sign-up") {
      if (
        result.data.user?.id &&
        (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
      ) {
        const confirmed = await confirmDevSignup(result.data.user.id, password);

        if (confirmed) {
          const signInResult = await supabase.auth.signInWithPassword({ email, password });

          if (!signInResult.error) {
            router.replace(redirectTo);
            router.refresh();
            return;
          }
        }
      }

      setMessage("Account created. If email confirmation is enabled, verify your email before signing in.");
      setMode("sign-in");
      setIsSubmitting(false);
      return;
    }

    router.replace(redirectTo);
    router.refresh();
  }

  const isSignUp = mode === "sign-up";

  return (
    <div className="w-full rounded-[2rem] border border-white/10 bg-slate-900/75 p-4 shadow-2xl shadow-slate-950/60 backdrop-blur sm:p-5">
      <div className="rounded-[1.5rem] border border-white/10 bg-slate-950/85 p-5 sm:p-6">
        <div className="mb-6 grid grid-cols-2 rounded-full border border-white/10 bg-white/[0.04] p-1 text-sm font-semibold text-slate-300">
          <button
            type="button"
            onClick={() => switchMode("sign-in")}
            className={`rounded-full px-4 py-2.5 transition ${
              mode === "sign-in" ? "bg-teal-300 text-slate-950 shadow-lg shadow-teal-500/20" : "hover:text-white"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => switchMode("sign-up")}
            className={`rounded-full px-4 py-2.5 transition ${
              isSignUp ? "bg-teal-300 text-slate-950 shadow-lg shadow-teal-500/20" : "hover:text-white"
            }`}
          >
            Sign up
          </button>
        </div>

        <div className="mb-6 space-y-1 text-center">
          <h2 className="text-2xl font-semibold tracking-[-0.035em] text-white">
            {isSignUp ? "Create your account" : "Log in to your workspace"}
          </h2>
          <p className="text-sm leading-6 text-slate-400">
            {isSignUp
              ? "Set up the basics JobPilot needs to personalize your start."
              : "Use your email and password to continue."}
          </p>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          {isSignUp ? (
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-100" htmlFor="full-name">
                Full name
              </label>
              <input
                id="full-name"
                type="text"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="Your name"
                className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-teal-200/60 focus:bg-white/[0.06] focus:ring-4 focus:ring-teal-300/10"
                autoComplete="name"
                required
              />
            </div>
          ) : null}

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-100" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-teal-200/60 focus:bg-white/[0.06] focus:ring-4 focus:ring-teal-300/10"
              autoComplete="email"
              required
            />
          </div>

          {isSignUp ? (
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-100" htmlFor="looking-for">
                What are you looking for?
              </label>
              <select
                id="looking-for"
                value={lookingFor}
                onChange={(event) => setLookingFor(event.target.value)}
                className="w-full rounded-2xl border border-white/10 bg-slate-900 px-4 py-3 text-sm text-white outline-none transition focus:border-teal-200/60 focus:ring-4 focus:ring-teal-300/10"
              >
                {lookingForOptions.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-100" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-teal-200/60 focus:bg-white/[0.06] focus:ring-4 focus:ring-teal-300/10"
              autoComplete={isSignUp ? "new-password" : "current-password"}
              minLength={6}
              required
            />
          </div>

          {isSignUp ? (
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-100" htmlFor="confirm-password">
                Confirm password
              </label>
              <input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Re-enter your password"
                className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-teal-200/60 focus:bg-white/[0.06] focus:ring-4 focus:ring-teal-300/10"
                autoComplete="new-password"
                minLength={6}
                required
              />
            </div>
          ) : null}

          <p className="min-h-5 text-sm text-slate-300" aria-live="polite">
            {message}
          </p>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-2xl bg-teal-300 px-4 py-3.5 text-sm font-semibold text-slate-950 shadow-lg shadow-teal-500/20 transition hover:bg-teal-200 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Working..." : isSignUp ? "Create account" : "Continue"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          {isSignUp ? "Already have an account?" : "New to JobPilot?"}{" "}
          <button
            type="button"
            onClick={() => switchMode(isSignUp ? "sign-in" : "sign-up")}
            className="font-semibold text-teal-200 hover:text-teal-100"
          >
            {isSignUp ? "Log in" : "Create account"}
          </button>
        </p>
      </div>
    </div>
  );
}
