import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { z } from "zod";

const callbackSchema = z.object({
  code: z.string().min(1).optional(),
  token_hash: z.string().min(1).optional(),
  type: z
    .enum(["signup", "email", "recovery", "invite", "magiclink", "email_change"])
    .optional(),
  next: z.string().optional(),
});

function getLoginRedirect(request: NextRequest, error: string) {
  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/login";
  loginUrl.search = "";
  loginUrl.searchParams.set("error", error);
  return NextResponse.redirect(loginUrl);
}

export async function GET(request: NextRequest) {
  const parsed = callbackSchema.safeParse({
    code: request.nextUrl.searchParams.get("code") ?? undefined,
    token_hash: request.nextUrl.searchParams.get("token_hash") ?? undefined,
    type: request.nextUrl.searchParams.get("type") ?? undefined,
    next: request.nextUrl.searchParams.get("next") ?? undefined,
  });

  if (!parsed.success || (!parsed.data.code && !parsed.data.token_hash)) {
    const hasExpiredLink =
      request.nextUrl.searchParams.get("error_code") === "otp_expired";
    return getLoginRedirect(
      request,
      hasExpiredLink ? "email_link_expired" : "auth_callback",
    );
  }

  if (parsed.data.token_hash && !parsed.data.type) {
    return getLoginRedirect(request, "auth_callback");
  }

  const sessionResponse = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const cookie of cookiesToSet) {
            sessionResponse.cookies.set(cookie.name, cookie.value, cookie.options);
          }
        },
      },
    },
  );

  const { error } = parsed.data.code
    ? await supabase.auth.exchangeCodeForSession(parsed.data.code)
    : await supabase.auth.verifyOtp({
        token_hash: parsed.data.token_hash!,
        type: parsed.data.type!,
      });

  if (error) {
    return getLoginRedirect(request, "email_link_expired");
  }

  const requestedNext = parsed.data.next;
  const safeNext =
    parsed.data.type === "recovery"
      ? "/reset-password"
      : requestedNext &&
          requestedNext.startsWith("/") &&
          !requestedNext.startsWith("//") &&
          !requestedNext.includes("\\")
        ? requestedNext
        : "/dashboard";
  const redirectUrl = new URL(safeNext, request.nextUrl.origin);
  if (redirectUrl.origin !== request.nextUrl.origin) {
    redirectUrl.pathname = "/dashboard";
    redirectUrl.search = "";
  }

  const redirectResponse = NextResponse.redirect(redirectUrl);
  for (const cookie of sessionResponse.cookies.getAll()) {
    redirectResponse.cookies.set(cookie);
  }
  return redirectResponse;
}
