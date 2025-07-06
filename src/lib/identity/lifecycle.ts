import { Role, UserStatus } from "@prisma/client";
import prisma from "@/lib/prisma";
import { AppError } from "@/lib/api/errors";
import { recordActivity } from "./events";
import { confirmIdentity, revokeAllSessions } from "./service";

async function assertNotDemo(userId: string) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { isDemo: true } });
  if (u?.isDemo) throw new AppError("DEMO_LOCKED", "The demo account cannot be deactivated or deleted.", 403);
}

/** Password confirmed. Signs out everywhere and stops API keys (they check status); all data is kept. */
export async function deactivateAccount(userId: string, password: string) {
  await assertNotDemo(userId);
  await confirmIdentity(userId, password);
  await prisma.user.update({ where: { id: userId }, data: { status: UserStatus.DEACTIVATED, deactivatedAt: new Date() } });
  await revokeAllSessions(userId);
  await recordActivity(userId, "account.deactivated");
}

/**
 * Password confirmed. Removes the account, its API keys, sessions and personal records for good.
 *
 * Workspaces (organizations) hold company data, so they are handled per membership:
 *  - sole member: the workspace and everything in it (vendors, subscriptions, invoices, imports...) is deleted;
 *  - other members remain: the workspace stays. If the leaver was its only owner, the longest-standing admin
 *    (else the longest-standing member) becomes owner. Savings verifications they signed are re-attributed to
 *    that successor so the audit trail keeps its subject.
 */
export async function deleteAccount(userId: string, password: string) {
  await assertNotDemo(userId);
  await confirmIdentity(userId, password);
  await prisma.$transaction(async (tx) => {
    const mine = await tx.organizationMembership.findMany({ where: { userId } });
    for (const m of mine) {
      const others = await tx.organizationMembership.findMany({
        where: { organizationId: m.organizationId, userId: { not: userId } },
        orderBy: { createdAt: "asc" },
      });
      if (others.length === 0) {
        await tx.organization.delete({ where: { id: m.organizationId } });
        continue;
      }
      let successor = others.find((o) => o.role === Role.ORGANIZATION_OWNER);
      if (!successor) {
        successor = others.find((o) => o.role === Role.ADMIN) ?? others[0];
        await tx.organizationMembership.update({ where: { id: successor.id }, data: { role: Role.ORGANIZATION_OWNER } });
      }
      await tx.recommendationOutcome.updateMany({
        where: { verifiedById: userId, recommendation: { organizationId: m.organizationId } },
        data: { verifiedById: successor.userId },
      });
    }
    await tx.user.delete({ where: { id: userId } });
  });
}
