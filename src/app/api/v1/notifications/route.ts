import { NextRequest } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { parseBody, requireUser } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";

export async function GET(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const rows = await prisma.notification.findMany({ where: { userId: session.userId }, orderBy: { createdAt: "desc" }, take: 100 });
    return successResponse({
      notifications: rows.map((n) => ({ id: n.id, title: n.title, body: n.body, href: n.href, read: !!n.readAt, createdAt: n.createdAt.toISOString() })),
      unread: rows.filter((n) => !n.readAt).length,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

/** { all: true } marks everything read; { id } marks one. */
export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const body = await parseBody(req, z.object({ all: z.boolean().optional(), id: z.string().optional() }));
    await prisma.notification.updateMany({
      where: { userId: session.userId, readAt: null, ...(body.all ? {} : { id: body.id ?? "none" }) },
      data: { readAt: new Date() },
    });
    return successResponse({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
