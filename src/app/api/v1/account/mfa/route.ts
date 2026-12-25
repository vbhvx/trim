import { NextRequest } from "next/server";
import { requireUser } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";
import { mfaStatus } from "@/lib/identity/mfa";

export async function GET(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    return successResponse(await mfaStatus(session.userId));
  } catch (err) {
    return handleApiError(err);
  }
}
