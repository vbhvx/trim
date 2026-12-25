import { NextRequest } from "next/server";
import { requireUser } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";
import { getChecklist, getOverview } from "@/lib/account/overview";

export async function GET(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    if (req.nextUrl.searchParams.get("only") === "checklist") {
      return successResponse({ checklist: await getChecklist(session.userId, session.organizationId) });
    }
    return successResponse(await getOverview(session.userId, session.organizationId));
  } catch (err) {
    return handleApiError(err);
  }
}
