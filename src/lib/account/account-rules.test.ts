import { describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { withinLimit, PLANS, isPlanKey, planOf, PLAN_ORDER } from "@/lib/plans";
import { passwordProblem } from "@/lib/auth/password";
import { decrypt, encrypt, hashToken, randomToken } from "@/lib/crypto";
import { RateLimitError, rateLimit, resetRateLimits } from "@/lib/rate-limit";
import { detectBrand, luhnValid } from "@/lib/billing/service";
import { searchArticles } from "@/lib/help-articles";
import { safeNext } from "@/lib/api/guard";
import { homeFor } from "@/lib/auth/guard";
import { proxy } from "@/proxy";

describe("plans", () => {
  it("has Free plus two paid tiers that differ only by usage limits", () => {
    expect(PLAN_ORDER).toEqual(["free", "plus", "pro"]);
    expect(PLANS.free.priceCents).toBe(0);
    expect(PLANS.plus.priceCents).toBeGreaterThan(0);
    expect(PLANS.pro.priceCents).toBeGreaterThan(PLANS.plus.priceCents);
    expect(PLANS.plus.limits.subscriptions!).toBeGreaterThan(PLANS.free.limits.subscriptions!);
    expect(PLANS.pro.limits.subscriptions).toBeNull();
    // Only usage limits exist on a plan: no feature flags to gate on.
    expect(Object.keys(PLANS.free.limits).sort()).toEqual(["apiKeys", "imports", "integrations", "subscriptions"]);
  });
  it("enforces limits and treats null as unlimited", () => {
    expect(withinLimit("free", "imports", 2)).toBe(true);
    expect(withinLimit("free", "imports", 3)).toBe(false);
    expect(withinLimit("pro", "subscriptions", 10_000)).toBe(true);
  });
  it("falls back to Free for unknown plan keys", () => {
    expect(isPlanKey("gold")).toBe(false);
    expect(planOf("gold").key).toBe("free");
  });
});

describe("password policy", () => {
  it("requires 8+ characters and rejects common or email-equal passwords", () => {
    expect(passwordProblem("short")).toMatch(/8 characters/);
    expect(passwordProblem("password1")).toMatch(/common/);
    expect(passwordProblem("someone@example.com", "someone@example.com")).toMatch(/email/);
    expect(passwordProblem("a long enough one")).toBeNull();
  });
});

describe("crypto", () => {
  it("hashes tokens deterministically without exposing them", () => {
    const t = randomToken();
    expect(hashToken(t)).toBe(hashToken(t));
    expect(hashToken(t)).not.toContain(t);
    expect(hashToken(t)).not.toBe(hashToken(`${t}x`));
  });
  it("encrypts and decrypts, and rejects tampering", () => {
    const sealed = encrypt("JBSWY3DPEHPK3PXP");
    expect(sealed).not.toContain("JBSWY3DP");
    expect(decrypt(sealed)).toBe("JBSWY3DPEHPK3PXP");
    expect(() => decrypt(sealed.slice(0, -2) + "AA")).toThrow();
  });
});

describe("rate limiting", () => {
  beforeEach(() => resetRateLimits());
  it("blocks after the limit within a window", () => {
    for (let i = 0; i < 3; i++) rateLimit("t", "k", 3, 60);
    expect(() => rateLimit("t", "k", 3, 60)).toThrow(RateLimitError);
    expect(() => rateLimit("t", "other", 3, 60)).not.toThrow();
  });
});

describe("simulated cards", () => {
  it("validates with Luhn and detects the brand", () => {
    expect(luhnValid("4242424242424242")).toBe(true);
    expect(luhnValid("4242424242424241")).toBe(false);
    expect(detectBrand("4242424242424242")).toBe("Visa");
    expect(detectBrand("5555555555554444")).toBe("Mastercard");
  });
});

describe("help search", () => {
  it("finds articles by every term and returns all for an empty query", () => {
    expect(searchArticles("").length).toBeGreaterThan(10);
    expect(searchArticles("recovery code").map((a) => a.id)).toContain("recovery");
    expect(searchArticles("zzzz")).toEqual([]);
  });
});

describe("safeNext and homeFor", () => {
  it("allows only same-site relative paths as a return address", () => {
    expect(safeNext("/subscriptions?x=1")).toBe("/subscriptions?x=1");
    expect(safeNext("//evil.com")).toBeNull();
    expect(safeNext("https://evil.com")).toBeNull();
    expect(safeNext("/\\evil.com")).toBeNull();
    expect(safeNext(undefined)).toBeNull();
  });
  it("sends unfinished onboarding to /onboarding and finished users to the dashboard", () => {
    expect(homeFor({ onboardedAt: null, isDemo: false })).toBe("/onboarding");
    expect(homeFor({ onboardedAt: new Date(), isDemo: false })).toBe("/dashboard");
    expect(homeFor({ onboardedAt: null, isDemo: true })).toBe("/dashboard");
  });
});

describe("proxy rules (Next 16 proxy.ts)", () => {
  const req = (path: string, init: { method?: string; cookie?: string; headers?: Record<string, string> } = {}) =>
    new NextRequest(`http://localhost:3001${path}`, {
      method: init.method ?? "GET",
      headers: { host: "localhost:3001", ...(init.cookie ? { cookie: init.cookie } : {}), ...init.headers },
    });

  it("sends a logged-out visitor on a protected page to login with a return path", () => {
    for (const path of ["/dashboard", "/subscriptions", "/billing", "/onboarding", "/settings", "/security"]) {
      const res = proxy(req(`${path}?tab=1`));
      expect(res.status, path).toBe(307);
      const loc = new URL(res.headers.get("location")!);
      expect(loc.pathname).toBe("/login");
      expect(loc.searchParams.get("next")).toBe(`${path}?tab=1`);
    }
  });
  it("leaves public pages alone for logged-out visitors", () => {
    for (const path of ["/", "/pricing", "/explore", "/about", "/contact", "/docs", "/login", "/signup", "/forgot-password"]) {
      expect(proxy(req(path)).status, path).toBe(200);
    }
  });
  it("lets a request with a session cookie through", () => {
    expect(proxy(req("/dashboard", { cookie: "trim_session_token=abc" })).status).toBe(200);
  });
  it("refuses cross-origin state-changing API calls but not same-origin or bearer calls", () => {
    expect(proxy(req("/api/v1/subscriptions", { method: "POST", headers: { origin: "https://evil.example" } })).status).toBe(403);
    expect(proxy(req("/api/v1/subscriptions", { method: "POST", headers: { origin: "http://localhost:3001" } })).status).toBe(200);
    expect(proxy(req("/api/v1/subscriptions", { method: "POST", headers: { origin: "https://evil.example", authorization: "Bearer tk_x" } })).status).toBe(200);
  });
});
