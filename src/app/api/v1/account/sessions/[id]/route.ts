import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { AppError } from "@/lib/api/errors";
import { requireUser } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";
import { recordActivity } from "@/lib/identity/events";

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const params = await ctx.params;
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const res = await prisma.userSession.updateMany({ where: { id: params.id, userId: session.userId, revokedAt: null }, data: { revokedAt: new Date() } });
    if (res.count !== 1) throw new AppError("NOT_FOUND", "Session not found", 404);
    await recordActivity(session.userId, "session.revoked");
    return successResponse({ revoked: true, current: params.id === session.sid });
  } catch (err) {
    return handleApiError(err);
  }
}
