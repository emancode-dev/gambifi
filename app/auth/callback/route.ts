import { NextResponse, type NextRequest } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";

// Exchanges the email-link code for a session cookie, then returns to `next` (a same-site path).
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? "/hub";
  // only allow local paths, never another site
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/hub";
  if (code) {
    const sb = await getServerSupabase();
    if (sb) {
      const { error } = await sb.auth.exchangeCodeForSession(code);
      if (error) return NextResponse.redirect(`${origin}/login?error=link`);
    }
  }
  return NextResponse.redirect(`${origin}${next}`);
}
