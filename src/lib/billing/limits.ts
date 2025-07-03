import { SubscriptionStatus } from "@prisma/client";
import prisma from "@/lib/prisma";
import { AppError } from "@/lib/api/errors";
import { LIMIT_LABEL, LimitKey, PLANS, isPlanKey, planOf, withinLimit } from "@/lib/plans";

export const monthStart = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1);
};

/** Usage is counted in the workspace (organization) the request is acting in. API keys count for the user. */
export async function usageOf(userId: string, organizationId: string): Promise<Record<LimitKey, number>> {
  const [subscriptions, imports, integrations, apiKeys] = await Promise.all([
    prisma.subscription.count({ where: { organizationId, status: { notIn: [SubscriptionStatus.CANCELLED, SubscriptionStatus.EXPIRED] } } }),
    prisma.importJob.count({ where: { organizationId, createdAt: { gte: monthStart() } } }),
    prisma.integrationConnection.count({ where: { organizationId, connectionStatus: { not: "DISCONNECTED" } } }),
    prisma.apiKey.count({ where: { userId, revokedAt: null } }),
  ]);
  return { subscriptions, imports, integrations, apiKeys };
}

/** Throws a 403 PLAN_LIMIT error when creating `adding` more of `key` would pass the plan's limit. Demo accounts are exempt. */
export async function assertWithinLimit(userId: string, organizationId: string, key: LimitKey, adding = 1) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { plan: true, isDemo: true } });
  if (!user || user.isDemo) return;
  const plan = isPlanKey(user.plan) ? user.plan : "free";
  const current = (await usageOf(userId, organizationId))[key];
  if (!withinLimit(plan, key, current + adding - 1)) {
    const max = PLANS[plan].limits[key];
    throw new AppError(
      "PLAN_LIMIT",
      `The ${planOf(plan).name} plan allows ${max} ${LIMIT_LABEL[key]}. Upgrade in Billing to add more.`,
      403,
      { limit: key, max }
    );
  }
}
