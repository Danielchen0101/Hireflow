import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { getSupabaseClientEnv, hasSupabaseClientEnv } from "@/lib/env";

type CookieToSet = {
  name: string;
  value: string;
  options?: Parameters<NextResponse["cookies"]["set"]>[2];
};

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({
    request,
  });

  const isLocalQaPreview =
    process.env.NODE_ENV !== "production" && request.nextUrl.searchParams.get("qaPreview") === "1";

  if (!hasSupabaseClientEnv() || isLocalQaPreview) {
    return response;
  }

  const { url, anonKey } = getSupabaseClientEnv();

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value));
        response = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isProtectedRoute = [
    "/app",
    "/dashboard",
    "/jobs",
    "/applications",
    "/profile",
    "/settings",
    "/onboarding",
  ].some((path) => request.nextUrl.pathname.startsWith(path));

  const isAuthRoute = request.nextUrl.pathname.startsWith("/login");

  if (!user && isProtectedRoute) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(redirectUrl);
  }

  if (user && isAuthRoute) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/dashboard";
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }

  return response;
}
