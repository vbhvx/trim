import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { requireUser } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";

export async function GET(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const rows = await prisma.activityEvent.findMany({ where: { userId: session.userId }, orderBy: { createdAt: "desc" }, take: 50 });
    return successResponse({ activity: rows.map((a) => ({ id: a.id, action: a.action, detail: a.detail, ip: a.ip, createdAt: a.createdAt.toISOString() })) });
  } catch (err) {
    return handleApiError(err);
  }
}
