import { NextRequest } from "next/server";
import { z } from "zod";
import { clientInfo } from "@/lib/auth/session";
import { parseBody } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";
import { requestPasswordReset } from "@/lib/identity/service";

export async function POST(req: NextRequest) {
  try {
    const { email } = await parseBody(req, z.object({ email: z.string().trim().email().max(254) }));
    await requestPasswordReset(email, clientInfo(req));
    // Same answer whether or not the address has an account.
    return successResponse({ message: "If that address has an account, a reset link is on its way." });
  } catch (err) {
    return handleApiError(err);
  }
}
