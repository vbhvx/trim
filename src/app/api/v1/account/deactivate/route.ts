import { NextRequest } from "next/server";
import { z } from "zod";
import { clearSessionCookie, parseBody, requireUser } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";
import { deactivateAccount } from "@/lib/identity/lifecycle";

export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const { password } = await parseBody(req, z.object({ password: z.string().min(1).max(200) }));
    await deactivateAccount(session.userId, password);
    return clearSessionCookie(successResponse({ message: "Account deactivated. Log in any time to reactivate it." }));
  } catch (err) {
    return handleApiError(err);
  }
}
