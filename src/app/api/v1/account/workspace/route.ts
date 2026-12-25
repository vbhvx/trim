import { NextRequest } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { parseBody } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";
import { authenticate } from "@/lib/auth/session";
import { recordActivity } from "@/lib/identity/events";

const schema = z.object({
  name: z.string().trim().min(2, "Name the workspace").max(100).optional(),
  defaultCurrency: z.string().length(3).transform((c) => c.toUpperCase()).optional(),
  region: z.string().trim().max(60).optional(),
});

/** Edits the active workspace (organization). Needs the manage_organization permission (owners). */
export async function PATCH(req: NextRequest) {
  try {
    const session = await authenticate(req, "manage_organization", { allowApiKey: false });
    const input = await parseBody(req, schema);
    const org = await prisma.organization.update({ where: { id: session.organizationId }, data: input });
    await recordActivity(session.userId, "workspace.updated", org.name);
    return successResponse({ organization: { id: org.id, name: org.name, defaultCurrency: org.defaultCurrency, region: org.region } });
  } catch (err) {
    return handleApiError(err);
  }
}
