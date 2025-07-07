import { NextRequest } from "next/server";
import { requireUser } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";
import { getBilling } from "@/lib/billing/service";

export async function GET(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    return successResponse(await getBilling(session.userId, session.organizationId));
  } catch (err) {
    return handleApiError(err);
  }
}
