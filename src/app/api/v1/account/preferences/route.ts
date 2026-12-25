import { NextRequest } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { parseBody, requireUser } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";

const schema = z.object({
  notifyRecommendations: z.boolean().optional(),
  notifyInvoices: z.boolean().optional(),
  notifyWeeklyDigest: z.boolean().optional(),
});
const select = { notifyRecommendations: true, notifyInvoices: true, notifyWeeklyDigest: true } as const;

export async function GET(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    return successResponse({ preferences: await prisma.user.findUniqueOrThrow({ where: { id: session.userId }, select }) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const input = await parseBody(req, schema);
    return successResponse({ preferences: await prisma.user.update({ where: { id: session.userId }, data: input, select }) });
  } catch (err) {
    return handleApiError(err);
  }
}
