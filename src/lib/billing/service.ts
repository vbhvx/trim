import prisma from "@/lib/prisma";
import { AppError } from "@/lib/api/errors";
import { LIMIT_LABEL, LimitKey, PLANS, PLAN_ORDER, PlanKey, formatPrice, planOf } from "@/lib/plans";
import { notify, recordActivity } from "@/lib/identity/events";
import { usageOf } from "./limits";

/**
 * Billing is simulated. No payment provider is called and no money moves; "cards" keep only a brand, the last
 * four digits and an expiry, and "invoices" are records of what a real charge would have been.
 */

const PERIOD_MS = 30 * 24 * 60 * 60 * 1000;

export async function ensurePlanSubscription(userId: string) {
  return prisma.planSubscription.upsert({
    where: { userId },
    update: {},
    create: { userId, plan: "free", currentPeriodEnd: new Date(Date.now() + PERIOD_MS) },
  });
}

export function detectBrand(digits: string): string {
  if (/^4/.test(digits)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(digits)) return "Mastercard";
  if (/^3[47]/.test(digits)) return "Amex";
  return "Card";
}

export function luhnValid(digits: string): boolean {
  if (!/^\d{12,19}$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

async function setPlan(userId: string, plan: PlanKey) {
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { plan } }),
    prisma.planSubscription.upsert({
      where: { userId },
      update: { plan, cancelAtPeriodEnd: false, currentPeriodEnd: new Date(Date.now() + PERIOD_MS) },
      create: { userId, plan, currentPeriodEnd: new Date(Date.now() + PERIOD_MS) },
    }),
  ]);
}

/** A cancelled subscription drops to Free when its period ends. Applied lazily whenever billing is read. */
async function settle(userId: string) {
  const sub = await ensurePlanSubscription(userId);
  if (sub.cancelAtPeriodEnd && sub.currentPeriodEnd <= new Date()) {
    await setPlan(userId, "free");
    await recordActivity(userId, "billing.plan_ended", "Subscription ended; moved to Free");
  }
}

export async function getBilling(userId: string, organizationId: string) {
  await settle(userId);
  const [user, sub, cards, invoices, usage] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { plan: true } }),
    prisma.planSubscription.findUniqueOrThrow({ where: { userId } }),
    prisma.paymentCard.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
    prisma.billingInvoice.findMany({ where: { userId }, orderBy: { issuedAt: "desc" }, take: 50 }),
    usageOf(userId, organizationId),
  ]);
  return {
    plan: planOf(user.plan).key,
    subscription: { cancelAtPeriodEnd: sub.cancelAtPeriodEnd, currentPeriodEnd: sub.currentPeriodEnd.toISOString() },
    cards,
    invoices: invoices.map((i) => ({ ...i, issuedAt: i.issuedAt.toISOString() })),
    usage,
  };
}

async function nextInvoiceNumber(): Promise<string> {
  const n = await prisma.billingInvoice.count();
  return `SIM-${String(n + 1).padStart(5, "0")}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

export async function changePlan(userId: string, target: PlanKey, opts: { simulatedCardIfMissing?: boolean; organizationId?: string } = {}) {
  await settle(userId);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { plan: true, isDemo: true } });
  if (user.isDemo) throw new AppError("DEMO_LOCKED", "The demo account cannot change plans.", 403);
  const current = planOf(user.plan).key;
  if (current === target) throw new AppError("CONFLICT", `You are already on the ${PLANS[target].name} plan.`, 409);

  const isDowngrade = PLAN_ORDER.indexOf(target) < PLAN_ORDER.indexOf(current);
  if (isDowngrade && opts.organizationId) {
    const usage = await usageOf(userId, opts.organizationId);
    for (const key of Object.keys(PLANS[target].limits) as LimitKey[]) {
      const max = PLANS[target].limits[key];
      if (key !== "imports" && max !== null && usage[key] > max) {
        throw new AppError("PLAN_LIMIT", `Remove ${usage[key] - max} of your ${LIMIT_LABEL[key]} before moving to ${PLANS[target].name} (limit ${max}).`, 409);
      }
    }
  }

  const price = PLANS[target].priceCents;
  if (price > 0) {
    let card = await prisma.paymentCard.findFirst({ where: { userId, isDefault: true } });
    if (!card && opts.simulatedCardIfMissing) {
      card = await prisma.paymentCard.create({ data: { userId, brand: "Visa", last4: "4242", expMonth: 12, expYear: new Date().getFullYear() + 3, isDefault: true } });
    }
    if (!card) throw new AppError("NO_CARD", "Add a payment card before choosing a paid plan.", 402);
    await prisma.billingInvoice.create({
      data: { userId, number: await nextInvoiceNumber(), plan: target, amountCents: price, description: `${PLANS[target].name} plan, simulated charge to ${card.brand} ending ${card.last4}` },
    });
  }
  await setPlan(userId, target);
  await recordActivity(userId, "billing.plan_changed", `${PLANS[current].name} to ${PLANS[target].name}`);
  await notify(userId, "Plan updated", `You are now on the ${PLANS[target].name} plan (${formatPrice(price)}/month, simulated).`, "/billing");
}

export async function cancelSubscription(userId: string) {
  await settle(userId);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { plan: true } });
  if (user.plan === "free") throw new AppError("CONFLICT", "The Free plan has nothing to cancel.", 409);
  await prisma.planSubscription.update({ where: { userId }, data: { cancelAtPeriodEnd: true } });
  await recordActivity(userId, "billing.cancelled", "Ends at period end");
}

export async function resumeSubscription(userId: string) {
  await settle(userId);
  const sub = await prisma.planSubscription.findUniqueOrThrow({ where: { userId } });
  if (!sub.cancelAtPeriodEnd) throw new AppError("CONFLICT", "Nothing to resume.", 409);
  await prisma.planSubscription.update({ where: { userId }, data: { cancelAtPeriodEnd: false } });
  await recordActivity(userId, "billing.resumed");
}

export async function addCard(userId: string, input: { number: string; expMonth: number; expYear: number }) {
  const digits = input.number.replace(/[\s-]/g, "");
  if (!luhnValid(digits)) throw new AppError("INVALID_CARD", "That card number is not valid.", 422);
  const now = new Date();
  if (input.expYear < now.getFullYear() || (input.expYear === now.getFullYear() && input.expMonth < now.getMonth() + 1)) {
    throw new AppError("INVALID_CARD", "That card has expired.", 422);
  }
  const first = (await prisma.paymentCard.count({ where: { userId } })) === 0;
  return prisma.paymentCard.create({
    data: { userId, brand: detectBrand(digits), last4: digits.slice(-4), expMonth: input.expMonth, expYear: input.expYear, isDefault: first },
  });
}

export async function setDefaultCard(userId: string, cardId: string) {
  const card = await prisma.paymentCard.findFirst({ where: { id: cardId, userId } });
  if (!card) throw new AppError("NOT_FOUND", "Card not found", 404);
  await prisma.$transaction([
    prisma.paymentCard.updateMany({ where: { userId }, data: { isDefault: false } }),
    prisma.paymentCard.update({ where: { id: cardId }, data: { isDefault: true } }),
  ]);
}

export async function removeCard(userId: string, cardId: string) {
  const card = await prisma.paymentCard.findFirst({ where: { id: cardId, userId } });
  if (!card) throw new AppError("NOT_FOUND", "Card not found", 404);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { plan: true } });
  const others = await prisma.paymentCard.count({ where: { userId, id: { not: cardId } } });
  if (user.plan !== "free" && others === 0) {
    throw new AppError("CONFLICT", "Cancel or change your paid plan before removing your only card.", 409);
  }
  await prisma.paymentCard.delete({ where: { id: cardId } });
  if (card.isDefault) {
    const next = await prisma.paymentCard.findFirst({ where: { userId }, orderBy: { createdAt: "asc" } });
    if (next) await prisma.paymentCard.update({ where: { id: next.id }, data: { isDefault: true } });
  }
}
