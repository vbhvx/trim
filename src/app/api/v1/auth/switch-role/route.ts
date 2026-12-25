import { NextRequest } from "next/server";
import { z } from "zod";
import { authenticate, createSessionToken } from "@/lib/auth/session";
import { setSessionCookie } from "@/lib/api/guard";
import prisma from "@/lib/prisma";
import { jsonSuccess, handleApiError } from "@/lib/api-response";
import { Role } from "@prisma/client";

const SwitchRoleSchema = z.object({
  role: z.nativeEnum(Role),
});

export async function POST(request: NextRequest) {
  try {
    const session = await authenticate(request, undefined, { allowApiKey: false });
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
