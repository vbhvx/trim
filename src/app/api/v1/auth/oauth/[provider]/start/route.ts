import { NextRequest, NextResponse } from "next/server";
import { safeNext } from "@/lib/api/guard";
import { appUrl } from "@/lib/mail";
import { authorizeUrl, isProvider, newState, providerConfigured } from "@/lib/identity/oauth";

export async function GET(req: NextRequest, ctx: { params: Promise<{ provider: string }> }) {
  const params = await ctx.params;
  if (!isProvider(params.provider) || !providerConfigured(params.provider)) {
    return NextResponse.redirect(`${appUrl()}/login?error=oauth_unavailable`);
  }
  const state = newState();
  const next = safeNext(req.nextUrl.searchParams.get("next")) ?? "/dashboard";
  const res = NextResponse.redirect(authorizeUrl(params.provider, state));
  const opts = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/api/v1/auth/oauth", maxAge: 600 };
  res.cookies.set({ ...opts, name: "trim_oauth_state", value: state });
  res.cookies.set({ ...opts, name: "trim_oauth_next", value: next });
  return res;
}
