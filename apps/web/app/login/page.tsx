import { PageShell } from "@/components/page-shell";
import { AuthForm } from "./auth-form";

export default function LoginPage() {
  return (
    <PageShell
      eyebrow="Auth"
      title="Sign in to JobPilot"
      description="Supabase email/password auth is wired here, and protected routes will redirect unauthenticated users back to this page."
    >
      <AuthForm />
    </PageShell>
  );
}
