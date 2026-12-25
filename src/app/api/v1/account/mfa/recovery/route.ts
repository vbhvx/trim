import { NextRequest } from "next/server";
import { z } from "zod";
import { parseBody, requireUser } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";
import { regenerateRecoveryCodes } from "@/lib/identity/mfa";

export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const { password } = await parseBody(req, z.object({ password: z.string().min(1).max(200) }));
    return successResponse({ recoveryCodes: await regenerateRecoveryCodes(session.userId, password) });
  } catch (err) {
    return handleApiError(err);
  }
}
