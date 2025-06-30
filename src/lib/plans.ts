export type PlanKey = "free" | "plus" | "pro";
export type LimitKey = "subscriptions" | "imports" | "integrations" | "apiKeys";

export interface Plan {
  key: PlanKey;
  name: string;
  priceCents: number;
  blurb: string;
  /** null means unlimited. `imports` is per calendar month. Limits are usage limits only, never feature gates. */
  limits: Record<LimitKey, number | null>;
  features: string[];
}

export const PLANS: Record<PlanKey, Plan> = {
  free: {
    key: "free",
    name: "Free",
    priceCents: 0,
    blurb: "Audit a small stack with CSV imports.",
    limits: { subscriptions: 15, imports: 3, integrations: 1, apiKeys: 1 },
    features: ["15 tracked subscriptions", "3 CSV imports a month", "1 integration", "1 API key", "Recommendations and verified savings"],
  },
  plus: {
    key: "plus",
    name: "Plus",
    priceCents: 4900,
    blurb: "For a team with a growing SaaS and AI bill.",
    limits: { subscriptions: 150, imports: 30, integrations: 5, apiKeys: 5 },
    features: ["150 tracked subscriptions", "30 CSV imports a month", "5 integrations", "5 API keys", "Everything in Free"],
  },
  pro: {
    key: "pro",
    name: "Pro",
    priceCents: 14900,
    blurb: "No limits on what you track, plus API automation.",
    limits: { subscriptions: null, imports: null, integrations: null, apiKeys: 25 },
    features: ["Unlimited subscriptions", "Unlimited CSV imports", "Unlimited integrations", "25 API keys", "Priority support"],
  },
};

export const PLAN_ORDER: PlanKey[] = ["free", "plus", "pro"];

export function isPlanKey(v: unknown): v is PlanKey {
  return typeof v === "string" && v in PLANS;
}

export const planOf = (key: string): Plan => (isPlanKey(key) ? PLANS[key] : PLANS.free);

export const LIMIT_LABEL: Record<LimitKey, string> = {
  subscriptions: "tracked subscriptions",
  imports: "CSV imports this month",
  integrations: "integrations",
  apiKeys: "API keys",
};

/** Pure check used by the services and the unit tests. */
export function withinLimit(plan: PlanKey, key: LimitKey, current: number): boolean {
  const max = PLANS[plan].limits[key];
  return max === null || current < max;
}

export const formatPrice = (cents: number) => (cents === 0 ? "$0" : `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`);
