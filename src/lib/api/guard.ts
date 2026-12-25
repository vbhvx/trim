import { NextRequest, NextResponse } from "next/server";
import { ZodType } from "zod";
import { AppError } from "./errors";
import {
  MFA_COOKIE_NAME,
  SessionPayload,
  getSessionCookieOptions,
  getSessionFromRequest,
  mfaCookieOptions,
} from "@/lib/auth/session";

/** Account and security endpoints: the browser session only. API keys are refused here. */
export async function requireUser(req: NextRequest, opts: { allowApiKey?: boolean } = {}): Promise<SessionPayload> {
  const session = await getSessionFromRequest(req, opts);
  if (!session?.userId) throw new AppError("UNAUTHORIZED", "Authentication required", 401);
  return session;
}

export async function parseBody<T>(req: Request, schema: ZodType<T, any, any>): Promise<T> {
  let raw: unknown = {};
  try {
    raw = await req.json();
  } catch {
    /* an empty body fails validation below with a clear message */
  }
  return schema.parse(raw);
}

export function setSessionCookie(res: NextResponse, token: string) {
  res.cookies.set({ ...getSessionCookieOptions(), value: token });
  res.cookies.set({ ...mfaCookieOptions(), value: "", maxAge: 0 });
  return res;
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set({ ...getSessionCookieOptions(), value: "", maxAge: 0 });
  return res;
}

export function setMfaCookie(res: NextResponse, token: string) {
  res.cookies.set({ ...mfaCookieOptions(), value: token });
  return res;
}

export const mfaCookieOf = (req: NextRequest) => req.cookies.get(MFA_COOKIE_NAME)?.value;

/** Only same-site relative paths are allowed as a post-login destination. */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return null;
  return next;
}
