import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

export async function middleware(req: NextRequest) {
  // Link prefetches don't need a session refresh; skipping them keeps
  // navigation snappy and avoids racing token refreshes with the real request.
  if (
    req.headers.get("next-router-prefetch") ||
    req.headers.get("purpose") === "prefetch"
  ) {
    return NextResponse.next();
  }

  const res = NextResponse.next();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value, options }) => {
            // Next's cookie API expects the same shape as `cookie` package options.
            res.cookies.set(name, value, options as any);
          });
        },
      },
    }
  );

  // Initialize the session early so any refresh token flow can update cookies
  // on the response before it is committed.
  await supabase.auth.getSession();

  return res;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|txt)$).*)",
  ],
};

