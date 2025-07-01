import prisma from "@/lib/prisma";
import { PLANS, isPlanKey } from "@/lib/plans";
import { usageOf } from "@/lib/billing/limits";

export interface ChecklistItem {
  key: string;
  title: string;
  description: string;
  done: boolean;
  href: string;
}

const APPROVED_OR_BEYOND = ["APPROVED", "IN_PROGRESS", "IMPLEMENTED", "VERIFIED"] as const;

/** The launch checklist shown in onboarding step 4 and on the dashboard. Each item is derived from real data. */
export async function getChecklist(userId: string, organizationId: string): Promise<ChecklistItem[]> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const [imports, analyses, approved, keys] = await Promise.all([
    prisma.importJob.count({ where: { organizationId, status: { in: ["COMPLETED", "COMPLETED_WITH_ERRORS"] } } }),
    prisma.auditLog.count({ where: { organizationId, action: "OPTIMIZATION_ANALYSIS_EXECUTED" } }),
    prisma.recommendation.count({ where: { organizationId, status: { in: [...APPROVED_OR_BEYOND] } } }),
    prisma.apiKey.count({ where: { userId, revokedAt: null } }),
  ]);
  return [
    { key: "workspace", title: "Set up your workspace", description: "Name, currency and region for your spend analysis.", done: user.onboardingStep >= 3, href: "/settings" },
    { key: "verify", title: "Verify your email", description: "Needed for API keys and emailed codes.", done: !!user.emailVerifiedAt, href: "/profile" },
    { key: "import", title: "Import your first CSV", description: "Upload invoices or subscriptions exported from a vendor or card statement.", done: imports > 0, href: "/imports" },
    { key: "analysis", title: "Run a cost analysis", description: "Find duplicates, idle seats and billing mismatches.", done: analyses > 0, href: "/recommendations" },
    { key: "approve", title: "Approve a recommendation", description: "Turn a finding into a tracked saving.", done: approved > 0, href: "/recommendations" },
    { key: "apikey", title: "Create an API key", description: "Pull your spend data into other tools.", done: keys > 0, href: "/security#api-keys" },
  ];
}

export async function getOverview(userId: string, organizationId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const planKey = isPlanKey(user.plan) ? user.plan : "free";
  const [usage, checklist, unread, openThreads, activity, openRecs, vendors] = await Promise.all([
    usageOf(userId, organizationId),
    getChecklist(userId, organizationId),
    prisma.notification.count({ where: { userId, readAt: null } }),
    prisma.supportThread.count({ where: { userId, status: "OPEN" } }),
    prisma.activityEvent.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 6 }),
    prisma.recommendation.count({ where: { organizationId, status: { in: ["NEW", "UNDER_REVIEW"] } } }),
    prisma.vendor.count({ where: { organizationId } }),
  ]);
  return {
    plan: { key: planKey, name: PLANS[planKey].name, limits: PLANS[planKey].limits },
    usage,
    checklist,
    counts: { subscriptions: usage.subscriptions, vendors, openRecommendations: openRecs, unreadNotifications: unread, openConversations: openThreads },
    activity: activity.map((a) => ({ id: a.id, action: a.action, detail: a.detail, createdAt: a.createdAt.toISOString() })),
  };
}
