import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { readMfaToken } from "@/lib/auth/session";
import { mfaCookieOf } from "@/lib/api/guard";
import { errorResponse, handleApiError, successResponse } from "@/lib/api/response";

/** Which second factors the half-signed-in user can use. Needs the short-lived mfa cookie from the password step. */
export async function GET(req: NextRequest) {
  try {
    const userId = await readMfaToken(mfaCookieOf(req));
    if (!userId) return errorResponse("Your sign-in expired. Log in again.", 401, "MFA_EXPIRED");
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { totpEnabledAt: true, emailOtpEnabled: true, emailVerifiedAt: true } });
    const methods: string[] = [];
    if (user?.totpEnabledAt) methods.push("totp");
    if (user?.emailOtpEnabled && user.emailVerifiedAt) methods.push("email");
    methods.push("recovery");
    return successResponse({ methods });
  } catch (err) {
    return handleApiError(err);
  }
}
