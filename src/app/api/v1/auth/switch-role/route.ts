import { NextRequest } from "next/server";
import { z } from "zod";
import { authenticate, createSessionToken } from "@/lib/auth/session";
import { setSessionCookie } from "@/lib/api/guard";
import prisma from "@/lib/prisma";
import { jsonSuccess, handleApiError } from "@/lib/api-response";
import { Role } from "@prisma/client";
import { AppError } from "@/lib/api/errors";

const SwitchRoleSchema = z.object({
  role: z.nativeEnum(Role),
});

export async function POST(request: NextRequest) {
  try {
    const session = await authenticate(request, undefined, { allowApiKey: false });

    // Switching your own role is a demo-only feature (it lets visitors try each permission level).
    // For a real account it would let any member promote themselves to owner, so it is refused:
    // roles for real accounts are only changed through the team management endpoints.
    const demoEnabled = process.env.DEMO_LOGIN === "on" || (process.env.NODE_ENV !== "production" && process.env.DEMO_LOGIN !== "off");
    const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { isDemo: true } });
    if (!user?.isDemo || !demoEnabled) {
      throw new AppError("FORBIDDEN", "Switching your own role is only available on the demo account.", 403);
    }

    const body = await request.json();
    const { role } = SwitchRoleSchema.parse(body);

    // Update the membership role in the database for the active user
    await prisma.organizationMembership.update({
      where: {
        organizationId_userId: {
          organizationId: session.organizationId,
          userId: session.userId,
        },
      },
      data: { role },
    });

    const { via: _via, ...claims } = session;
    const token = await createSessionToken({ ...claims, role });
    return setSessionCookie(jsonSuccess({ message: `Role successfully switched to ${role}`, token, newRole: role }), token);
  } catch (err) {
    return handleApiError(err);
  }
}
