import { NextRequest } from "next/server";
import { readMfaToken } from "@/lib/auth/session";
import { mfaCookieOf } from "@/lib/api/guard";
import { errorResponse, handleApiError, successResponse } from "@/lib/api/response";
import { sendEmailOtp } from "@/lib/identity/mfa";

export async function POST(req: NextRequest) {
  try {
    const userId = await readMfaToken(mfaCookieOf(req));
    if (!userId) return errorResponse("Your sign-in expired. Log in again.", 401, "MFA_EXPIRED");
    await sendEmailOtp(userId);
    return successResponse({ sent: true });
  } catch (err) {
    return handleApiError(err);
  }
}
