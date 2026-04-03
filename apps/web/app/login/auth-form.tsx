"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function AuthForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setMessage(null);

    const supabase = createClient();
    const redirectTo = searchParams.get("next") ?? "/dashboard";

    const result =
      mode === "sign-in"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password });

    if (result.error) {
      setMessage(result.error.message);
      setIsSubmitting(false);
      return;
    }

    if (mode === "sign-up") {
      setMessage("Account created. If email confirmation is enabled, verify your email before signing in.");
      setMode("sign-in");
      setIsSubmitting(false);
      return;
    }

    router.replace(redirectTo);
    router.refresh();
  }

  return (
    <div className="max-w-md rounded-3xl border border-line bg-white/90 p-6 shadow-sm">
      <div className="mb-6 flex gap-2 rounded-full bg-slate-100 p-1 text-sm font-semibold">
        <button
          type="button"
          onClick={() => setMode("sign-in")}
          className={`flex-1 rounded-full px-4 py-2 ${mode === "sign-in" ? "bg-white text-ink shadow-sm" : "text-slate-500"}`}
        >
          Sign in
        </button>
        <button
          type="button"
          onClick={() => setMode("sign-up")}
          className={`flex-1 rounded-full px-4 py-2 ${mode === "sign-up" ? "bg-white text-ink shadow-sm" : "text-slate-500"}`}
        >
          Sign up
        </button>
      </div>
      <form className="space-y-4" onSubmit={handleSubmit}>
        <div className="space-y-2">
          <label className="text-sm font-medium text-ink" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-2xl border border-line px-4 py-3 outline-none placeholder:text-slate-400"
            required
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-ink" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Minimum 6 characters"
            className="w-full rounded-2xl border border-line px-4 py-3 outline-none placeholder:text-slate-400"
            minLength={6}
            required
          />
        </div>
        {message ? <p className="text-sm text-slate-600">{message}</p> : null}
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-2xl bg-accent px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {isSubmitting ? "Working..." : mode === "sign-in" ? "Continue" : "Create account"}
        </button>
      </form>
    </div>
  );
}
