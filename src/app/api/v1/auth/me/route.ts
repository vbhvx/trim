import { NextRequest } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { AppError } from "@/lib/api/errors";
import { parseBody, requireUser } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";
import { authenticate } from "@/lib/auth/session";
import { recordActivity } from "@/lib/identity/events";
import { PLANS, isPlanKey } from "@/lib/plans";

const profileSelect = {
  id: true,
  email: true,
  name: true,
  isDemo: true,
  onboardedAt: true,
  onboardingStep: true,
  emailVerifiedAt: true,
  plan: true,
  theme: true,
  locale: true,
  timezone: true,
  company: true,
  jobTitle: true,
  spendFocus: true,
  notifyRecommendations: true,
  notifyInvoices: true,
  notifyWeeklyDigest: true,
  passwordSet: true,
  totpEnabledAt: true,
  emailOtpEnabled: true,
  createdAt: true,
} as const;

const updateProfileSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100).optional(),
  company: z.string().trim().max(100).optional(),
  jobTitle: z.string().trim().max(100).optional(),
  spendFocus: z.enum(["SAAS", "AI", "BOTH"]).optional(),
  theme: z.enum(["system", "light", "dark"]).optional(),
  locale: z.string().min(2).max(16).optional(),
  timezone: z.string().min(1).max(64).optional(),
  notifyRecommendations: z.boolean().optional(),
  notifyInvoices: z.boolean().optional(),
  notifyWeeklyDigest: z.boolean().optional(),
  /** Number of onboarding steps completed so far. Can advance one step at a time. */
  onboardingStep: z.number().int().min(0).max(3).optional(),
  onboarded: z.boolean().optional(),
});

/** The signed-in user, their active workspace and every workspace they belong to. Also used by API-key callers. */
export async function GET(req: NextRequest) {
  try {
    const session = await authenticate(req);
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { ...profileSelect, memberships: { include: { organization: true }, orderBy: { createdAt: "asc" } } },
    });
    if (!user) throw new AppError("NOT_FOUND", "User not found", 404);
    const { memberships, ...profile } = user;
    const current = memberships.find((m) => m.organizationId === session.organizationId);
    const planKey = isPlanKey(profile.plan) ? profile.plan : "free";
    return successResponse({
      user: { ...profile, planName: PLANS[planKey].name },
      currentOrganization: current
        ? { id: current.organization.id, name: current.organization.name, defaultCurrency: current.organization.defaultCurrency, region: current.organization.region, role: current.role }
        : null,
      availableOrganizations: memberships.map((m) => ({ id: m.organization.id, name: m.organization.name, role: m.role })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const input = await parseBody(req, updateProfileSchema);
    const current = await prisma.user.findUnique({ where: { id: session.userId }, select: { onboardedAt: true, onboardingStep: true, isDemo: true } });
    if (!current) throw new AppError("NOT_FOUND", "User not found", 404);

    if (input.onboardingStep !== undefined && !current.onboardedAt && input.onboardingStep > current.onboardingStep + 1) {
      throw new AppError("STEP_LOCKED", "Finish the earlier steps first.", 409);
    }
    if (input.onboarded && !current.onboardedAt && !current.isDemo && current.onboardingStep < 3) {
      throw new AppError("STEP_LOCKED", "Finish every setup step before launching.", 409);
    }

    const { onboarded, onboardingStep, ...fields } = input;
    const user = await prisma.user.update({
      where: { id: session.userId },
      data: {
        ...fields,
        ...(onboardingStep !== undefined && !current.onboardedAt ? { onboardingStep: Math.max(onboardingStep, current.onboardingStep) } : {}),
        ...(onboarded && !current.onboardedAt ? { onboardedAt: new Date() } : {}),
      },
      select: profileSelect,
    });
    if (onboarded && !current.onboardedAt) await recordActivity(session.userId, "onboarding.finished");
    return successResponse({ user });
  } catch (err) {
    return handleApiError(err);
  }
}
