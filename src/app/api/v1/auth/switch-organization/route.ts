import { NextRequest } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { AppError } from "@/lib/api/errors";
import { parseBody, requireUser, setSessionCookie } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";
import { createSessionToken } from "@/lib/auth/session";

/** Moves the current session to another workspace the user belongs to. The same revocable session row is kept. */
export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const { organizationId } = await parseBody(req, z.object({ organizationId: z.string().min(1) }));
    const membership = await prisma.organizationMembership.findUnique({
      where: { organizationId_userId: { organizationId, userId: session.userId } },
      include: { organization: true },
    });
    if (!membership) throw new AppError("ORGANIZATION_ACCESS_DENIED", "You do not belong to that workspace.", 403);
    if (session.sid) await prisma.userSession.update({ where: { id: session.sid }, data: { organizationId } });
    const token = await createSessionToken({
      userId: session.userId,
      organizationId,
      role: membership.role,
      email: session.email,
      name: session.name,
      sid: session.sid,
    });
    return setSessionCookie(successResponse({ token, organization: { id: organizationId, name: membership.organization.name, role: membership.role } }), token);
  } catch (err) {
    return handleApiError(err);
  }
}
