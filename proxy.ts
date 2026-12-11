import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Keeps the Supabase session fresh: refreshes an expiring access token and
 * writes the new auth cookies on the request (for this render) and the response
 * (for the browser). Server Components can't set cookies themselves.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        },
      },
    },
  );

  // Validates the JWT and triggers a refresh when needed. Don't remove.
  await supabase.auth.getClaims();

  return response;
}

export const config = {
  matcher: [
    // Only pages that can show account state; skip static files, images, the
    // store redirect and API routes.
    "/((?!_next/static|_next/image|go/|api/|icon.svg|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif)$).*)",
  ],
};
