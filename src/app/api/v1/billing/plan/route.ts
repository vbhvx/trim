import { NextRequest } from "next/server";
import { z } from "zod";
import { parseBody, requireUser } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";
import { changePlan } from "@/lib/billing/service";

export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const { plan } = await parseBody(req, z.object({ plan: z.enum(["free", "plus", "pro"]) }));
    await changePlan(session.userId, plan, { organizationId: session.organizationId });
    return successResponse({ plan });
  } catch (err) {
    return handleApiError(err);
  }
}
