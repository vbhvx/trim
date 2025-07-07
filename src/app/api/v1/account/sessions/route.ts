import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { requireUser } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";

export async function GET(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const rows = await prisma.userSession.findMany({
      where: { userId: session.userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastSeenAt: "desc" },
    });
    return successResponse({
      sessions: rows.map((s) => ({
        id: s.id,
        device: s.userAgent ?? "Unknown device",
        ip: s.ip,
        createdAt: s.createdAt.toISOString(),
        lastSeenAt: s.lastSeenAt.toISOString(),
        current: s.id === session.sid,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
