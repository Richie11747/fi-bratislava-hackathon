import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isDemoMode, isSupabaseConfigured } from "@/lib/env";
import { clearDemoSession } from "@/lib/demo/auth";

/** POST only, so a link or prefetch can never sign the user out. */
export async function POST(request: NextRequest) {
  if (isDemoMode()) await clearDemoSession();
  else if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  return NextResponse.redirect(new URL("/", request.nextUrl.origin), { status: 303 });
}
