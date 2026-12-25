import { NextRequest } from "next/server";
import { z } from "zod";
import { clientInfo, readMfaToken } from "@/lib/auth/session";
import { mfaCookieOf, parseBody, setSessionCookie } from "@/lib/api/guard";
import { errorResponse, handleApiError, successResponse } from "@/lib/api/response";
import { completeMfa } from "@/lib/identity/mfa";

const schema = z.object({ method: z.enum(["totp", "email", "recovery"]), code: z.string().min(1).max(64) });

export async function POST(req: NextRequest) {
  try {
    const userId = await readMfaToken(mfaCookieOf(req));
    if (!userId) return errorResponse("Your sign-in expired. Log in again.", 401, "MFA_EXPIRED");
    const { method, code } = await parseBody(req, schema);
    const result = await completeMfa(userId, method, code, clientInfo(req));
    if (result.status !== "ok") return errorResponse("Could not sign in", 400);
    return setSessionCookie(successResponse({ user: result.user }), result.token);
  } catch (err) {
    return handleApiError(err);
  }
}
