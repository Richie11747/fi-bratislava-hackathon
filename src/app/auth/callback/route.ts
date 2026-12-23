import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth/roles";
import { finishSignIn } from "@/lib/auth/finish-sign-in";

/** Landing of OAuth and of the e-mail link Supabase sends when Resend is not set up: exchanges the one-time code for a session cookie. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const target = await finishSignIn(supabase, data.user, next);
      return NextResponse.redirect(new URL(target, origin));
    }
  }
  return NextResponse.redirect(new URL("/login?error=callback", origin));
}
