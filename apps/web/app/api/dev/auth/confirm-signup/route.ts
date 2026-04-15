import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

type ConfirmSignupRequestBody = {
  userId?: string;
  email?: string;
  password?: string;
};

function isDevQaAuthEnabled() {
  return process.env.NODE_ENV !== "production";
}

export async function POST(request: Request) {
  if (!isDevQaAuthEnabled()) {
    return NextResponse.json({ ok: false, error: "Not found." }, { status: 404 });
  }

  let body: ConfirmSignupRequestBody;

  try {
    body = (await request.json()) as ConfirmSignupRequestBody;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body.password?.trim() || (!body.userId?.trim() && !body.email?.trim())) {
    return NextResponse.json(
      { ok: false, error: "User id or email and password are required." },
      { status: 400 },
    );
  }

  try {
    const admin = createAdminClient();

    const { error } = body.userId?.trim()
      ? await admin.auth.admin.updateUserById(body.userId, {
          password: body.password,
          email_confirm: true,
        })
      : await admin.auth.admin.createUser({
          email: body.email,
          password: body.password,
          email_confirm: true,
        });

    if (error) {
      return NextResponse.json({ ok: false, error: "Dev signup confirmation failed." }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, error: "Dev signup confirmation is unavailable." }, { status: 503 });
  }
}
