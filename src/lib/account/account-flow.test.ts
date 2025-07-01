import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import prisma from "@/lib/prisma";
import { resetRateLimits } from "@/lib/rate-limit";
import { totpAt } from "@/lib/totp";
import { decrypt } from "@/lib/crypto";
import { idParams, json, makeRequest, setCookies } from "./test-helpers";

import { POST as register } from "@/app/api/v1/auth/register/route";
import { POST as login } from "@/app/api/v1/auth/login/route";
import { POST as logout } from "@/app/api/v1/auth/logout/route";
import { GET as me, PATCH as patchMe } from "@/app/api/v1/auth/me/route";
import { POST as verifyEmail } from "@/app/api/v1/auth/verify-email/route";
import { POST as forgot } from "@/app/api/v1/auth/forgot-password/route";
import { POST as reset } from "@/app/api/v1/auth/reset-password/route";
import { POST as mfaVerify } from "@/app/api/v1/auth/mfa/verify/route";
import { POST as switchOrg } from "@/app/api/v1/auth/switch-organization/route";
import { POST as switchRole } from "@/app/api/v1/auth/switch-role/route";
import { POST as changePassword } from "@/app/api/v1/account/password/route";
import { GET as listSessions } from "@/app/api/v1/account/sessions/route";
import { DELETE as revokeSession } from "@/app/api/v1/account/sessions/[id]/route";
import { POST as totpBegin, PUT as totpConfirm } from "@/app/api/v1/account/mfa/totp/route";
import { POST as createKey, GET as listKeys } from "@/app/api/v1/account/api-keys/route";
import { DELETE as revokeKey } from "@/app/api/v1/account/api-keys/[id]/route";
import { PATCH as patchWorkspace } from "@/app/api/v1/account/workspace/route";
import { POST as deactivate } from "@/app/api/v1/account/deactivate/route";
import { POST as deleteAccount } from "@/app/api/v1/account/delete/route";
import { POST as changePlan } from "@/app/api/v1/billing/plan/route";
import { POST as addCard } from "@/app/api/v1/billing/cards/route";
import { GET as getBilling } from "@/app/api/v1/billing/route";
import { POST as cancelSub } from "@/app/api/v1/billing/cancel/route";
import { GET as getOverview } from "@/app/api/v1/account/overview/route";
import { POST as newThread } from "@/app/api/v1/support/threads/route";
import { GET as getNotifications } from "@/app/api/v1/notifications/route";
import { GET as costsSummary } from "@/app/api/v1/costs/summary/route";
import { GET as listSubscriptions, POST as createSubscription } from "@/app/api/v1/subscriptions/route";
import { POST as createImport } from "@/app/api/v1/imports/route";

const PASSWORD = "correct horse battery";
const created: string[] = [];
const createdOrgs: string[] = [];
let counter = 0;
const uniqueEmail = () => `flow-${Date.now()}-${counter++}@trim.test`;
const SESSION = "trim_session_token";

async function signUp(opts: { plan?: string; verified?: boolean } = {}) {
  const email = uniqueEmail();
  const res = await register(makeRequest("/api/v1/auth/register", { body: { email, password: PASSWORD, plan: opts.plan, name: "Pat Example" } }));
  const body = await json(res);
  expect(res.status, JSON.stringify(body)).toBe(201);
  const user = await prisma.user.findUniqueOrThrow({ where: { email }, include: { memberships: true } });
  created.push(user.id);
  createdOrgs.push(...user.memberships.map((m) => m.organizationId));
  const cookie = { [SESSION]: setCookies(res)[SESSION] };
  if (opts.verified) await verifyFromOutbox(email);
  return { email, user, orgId: user.memberships[0].organizationId, cookie, body };
}

async function verifyFromOutbox(email: string) {
  const mail = await prisma.devEmail.findFirstOrThrow({ where: { toEmail: email, subject: { contains: "Confirm" } }, orderBy: { createdAt: "desc" } });
  const token = new URL(mail.link!).searchParams.get("token")!;
  const res = await verifyEmail(makeRequest("/api/v1/auth/verify-email", { body: { token } }));
  expect(res.status).toBe(200);
  return token;
}

const doLogin = (email: string, password = PASSWORD, extra: object = {}) =>
  login(makeRequest("/api/v1/auth/login", { body: { email, password, ...extra } }));

describe.skipIf(!process.env.TEST_DATABASE_URL)("account flow (database)", () => {
  beforeAll(async () => {
    // The vitest config points DATABASE_URL at TEST_DATABASE_URL; make sure that really is what this run uses.
    expect(process.env.DATABASE_URL).toBe(process.env.TEST_DATABASE_URL);
  });
  beforeEach(() => resetRateLimits());
  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: { in: created } } });
    await prisma.organization.deleteMany({ where: { id: { in: createdOrgs } } });
    await prisma.devEmail.deleteMany({ where: { toEmail: { endsWith: "@trim.test" } } });
    await prisma.$disconnect();
  });

  describe("sign up, verification and login", () => {
    it("creates an account with its own workspace, logs in at once, sends a non-blocking verification email and keeps the chosen plan", async () => {
      const { email, user, cookie, body, orgId } = await signUp({ plan: "plus" });
      expect(user.emailVerifiedAt).toBeNull();
      expect(user.passwordHash).not.toContain(PASSWORD);
      expect(user.plan).toBe("plus");
      expect(user.onboardedAt).toBeNull();
      expect(user.memberships[0].role).toBe("ORGANIZATION_OWNER");
      expect(body.data.organization.id).toBe(orgId);
      const meBody = (await json(await me(makeRequest("/api/v1/auth/me", { cookies: cookie })))).data;
      expect(meBody.user.email).toBe(email);
      expect(meBody.currentOrganization.role).toBe("ORGANIZATION_OWNER");
      expect(await prisma.devEmail.count({ where: { toEmail: email, subject: { contains: "Confirm" } } })).toBe(1);
      expect(await prisma.billingInvoice.count({ where: { userId: user.id } })).toBe(1);
      expect((await prisma.paymentCard.findMany({ where: { userId: user.id } }))[0].last4).toBe("4242");
    });

    it("rejects weak passwords and duplicate emails", async () => {
      const weak = await register(makeRequest("/api/v1/auth/register", { body: { email: uniqueEmail(), password: "short" } }));
      expect(weak.status).toBe(422);
      const { email } = await signUp();
      const dup = await register(makeRequest("/api/v1/auth/register", { body: { email, password: PASSWORD } }));
      expect(dup.status).toBe(409);
    });

    it("stores verification tokens hashed, accepts them once, and marks the email verified", async () => {
      const { email, user } = await signUp();
      const mail = await prisma.devEmail.findFirstOrThrow({ where: { toEmail: email } });
      const token = new URL(mail.link!).searchParams.get("token")!;
      expect(await prisma.authToken.findFirst({ where: { tokenHash: token } })).toBeNull();
      expect((await verifyEmail(makeRequest("/api/v1/auth/verify-email", { body: { token } }))).status).toBe(200);
      expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).emailVerifiedAt).not.toBeNull();
      expect((await verifyEmail(makeRequest("/api/v1/auth/verify-email", { body: { token } }))).status).toBe(400);
    });

    it("gives the same answer for a wrong password and an unknown email", async () => {
      const { email } = await signUp();
      const wrong = await doLogin(email, "not the password");
      const unknown = await doLogin("nobody@trim.test", "whatever password");
      expect(wrong.status).toBe(401);
      expect(unknown.status).toBe(401);
      expect((await json(wrong)).error.message).toBe((await json(unknown)).error.message);
    });

    it("rate limits repeated failed logins", async () => {
      const { email } = await signUp();
      let last = 0;
      for (let i = 0; i < 12; i++) last = (await doLogin(email, "bad password here")).status;
      expect(last).toBe(429);
    });

    it("the seeded demo account still logs in with its documented credentials and skips onboarding", async () => {
      const res = await doLogin("owner@acme.com", "password123");
      expect(res.status).toBe(200);
      const data = (await json(res)).data;
      expect(data.organization.name).toBe("Acme Corporation");
      expect(data.token).toBeTruthy();
      const user = await prisma.user.findUniqueOrThrow({ where: { email: "owner@acme.com" } });
      expect(user.isDemo).toBe(true);
      expect(user.onboardedAt).not.toBeNull();
    });
  });

  describe("switching your own role", () => {
    it("is refused for a real account, so a member cannot promote themselves, and the stored role is unchanged", async () => {
      const { user, orgId, cookie } = await signUp();
      await prisma.organizationMembership.update({
        where: { organizationId_userId: { organizationId: orgId, userId: user.id } },
        data: { role: "ANALYST_VIEWER" },
      });
      const res = await switchRole(makeRequest("/api/v1/auth/switch-role", { cookies: cookie, body: { role: "ORGANIZATION_OWNER" } }));
      expect(res.status).toBe(403);
      const after = await prisma.organizationMembership.findUniqueOrThrow({ where: { organizationId_userId: { organizationId: orgId, userId: user.id } } });
      expect(after.role).toBe("ANALYST_VIEWER");
    });

    it("is refused without a session", async () => {
      const res = await switchRole(makeRequest("/api/v1/auth/switch-role", { body: { role: "ORGANIZATION_OWNER" } }));
      expect(res.status).toBe(401);
    });

    it("still works on the demo account while demo mode is on", async () => {
      const res = await doLogin("owner@acme.com", "password123");
      expect(res.status).toBe(200);
      const cookie = { [SESSION]: setCookies(res)[SESSION] };
      const owner = await prisma.user.findUniqueOrThrow({ where: { email: "owner@acme.com" }, include: { memberships: true } });
      const before = owner.memberships[0].role;
      try {
        const sw = await switchRole(makeRequest("/api/v1/auth/switch-role", { cookies: cookie, body: { role: "ANALYST_VIEWER" } }));
        expect(sw.status).toBe(200);
      } finally {
        await prisma.organizationMembership.update({
          where: { organizationId_userId: { organizationId: owner.memberships[0].organizationId, userId: owner.id } },
          data: { role: before },
        });
      }
    });
  });

  describe("sessions, logout and the existing API", () => {
    it("logout revokes the server-side session so the old cookie stops working", async () => {
      const { cookie } = await signUp();
      expect((await me(makeRequest("/api/v1/auth/me", { cookies: cookie }))).status).toBe(200);
      await logout(makeRequest("/api/v1/auth/logout", { method: "POST", cookies: cookie }));
      expect((await me(makeRequest("/api/v1/auth/me", { cookies: cookie }))).status).toBe(401);
    });

    it("a session token also works as a Bearer header while valid, and dies with its session", async () => {
      const { cookie } = await signUp();
      const token = cookie[SESSION];
      expect((await costsSummary(makeRequest("/api/v1/costs/summary", { headers: { authorization: `Bearer ${token}` } }))).status).toBe(200);
      await logout(makeRequest("/api/v1/auth/logout", { method: "POST", cookies: cookie }));
      expect((await costsSummary(makeRequest("/api/v1/costs/summary", { headers: { authorization: `Bearer ${token}` } }))).status).toBe(401);
    });

    it("lists devices and revokes another session", async () => {
      const { email, cookie } = await signUp();
      const second = { [SESSION]: setCookies(await doLogin(email))[SESSION] };
      const list = (await json(await listSessions(makeRequest("/api/v1/account/sessions", { cookies: cookie })))).data.sessions;
      expect(list).toHaveLength(2);
      expect(list.filter((s: any) => s.current)).toHaveLength(1);
      const other = list.find((s: any) => !s.current);
      const res = await revokeSession(makeRequest(`/api/v1/account/sessions/${other.id}`, { method: "DELETE", cookies: cookie }), idParams(other.id));
      expect(res.status).toBe(200);
      expect((await me(makeRequest("/api/v1/auth/me", { cookies: second }))).status).toBe(401);
      expect((await me(makeRequest("/api/v1/auth/me", { cookies: cookie }))).status).toBe(200);
    });

    it("switching workspace keeps the same revocable session", async () => {
      const a = await signUp();
      const b = await signUp();
      const joined = await prisma.organizationMembership.create({ data: { organizationId: b.orgId, userId: a.user.id, role: "ANALYST_VIEWER" } });
      expect(joined).toBeTruthy();
      const res = await switchOrg(makeRequest("/api/v1/auth/switch-organization", { body: { organizationId: b.orgId }, cookies: a.cookie }));
      expect(res.status).toBe(200);
      const next = { [SESSION]: setCookies(res)[SESSION] };
      expect((await json(await me(makeRequest("/api/v1/auth/me", { cookies: next })))).data.currentOrganization.id).toBe(b.orgId);
      const denied = await switchOrg(makeRequest("/api/v1/auth/switch-organization", { body: { organizationId: "00000000-0000-0000-0000-000000000000" }, cookies: a.cookie }));
      expect(denied.status).toBe(403);
    });
  });

  describe("password recovery and change", () => {
    it("does not reveal whether an email exists, resets by single-use link and signs out everywhere", async () => {
      const { email, cookie } = await signUp();
      const known = await forgot(makeRequest("/api/v1/auth/forgot-password", { body: { email } }));
      const unknown = await forgot(makeRequest("/api/v1/auth/forgot-password", { body: { email: "ghost@trim.test" } }));
      expect(known.status).toBe(200);
      expect(await json(known)).toMatchObject({ success: true, data: await json(unknown).then((j) => j.data) });
      expect(await prisma.devEmail.count({ where: { toEmail: "ghost@trim.test" } })).toBe(0);

      const mail = await prisma.devEmail.findFirstOrThrow({ where: { toEmail: email, subject: { contains: "Reset" } } });
      const token = new URL(mail.link!).searchParams.get("token")!;
      expect((await reset(makeRequest("/api/v1/auth/reset-password", { body: { token, password: "short" } }))).status).toBe(422);
      expect((await reset(makeRequest("/api/v1/auth/reset-password", { body: { token, password: "a brand new password" } }))).status).toBe(200);
      expect((await reset(makeRequest("/api/v1/auth/reset-password", { body: { token, password: "another new password" } }))).status).toBe(400);

      expect((await me(makeRequest("/api/v1/auth/me", { cookies: cookie }))).status).toBe(401);
      expect((await doLogin(email)).status).toBe(401);
      expect((await doLogin(email, "a brand new password")).status).toBe(200);
    });

    it("change password needs the current password and signs out other devices", async () => {
      const { email, cookie } = await signUp();
      const other = { [SESSION]: setCookies(await doLogin(email))[SESSION] };
      const bad = await changePassword(makeRequest("/api/v1/account/password", { body: { currentPassword: "wrong one", newPassword: "yet another one" }, cookies: cookie }));
      expect(bad.status).toBe(403);
      const ok = await changePassword(makeRequest("/api/v1/account/password", { body: { currentPassword: PASSWORD, newPassword: "yet another one" }, cookies: cookie }));
      expect(ok.status).toBe(200);
      expect((await me(makeRequest("/api/v1/auth/me", { cookies: other }))).status).toBe(401);
      expect((await me(makeRequest("/api/v1/auth/me", { cookies: cookie }))).status).toBe(200);
    });
  });

  describe("two-factor", () => {
    it("is off by default, turns on with an authenticator code, then asks for a code after the password", async () => {
      const { email, user, cookie } = await signUp({ verified: true });
      expect((await doLogin(email)).status).toBe(200);

      const setup = (await json(await totpBegin(makeRequest("/api/v1/account/mfa/totp", { method: "POST", cookies: cookie })))).data;
      const stored = (await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).totpSecretEnc!;
      expect(stored).not.toContain(setup.secret);
      expect(decrypt(stored)).toBe(setup.secret);

      expect((await totpConfirm(makeRequest("/api/v1/account/mfa/totp", { method: "PUT", body: { code: "000000" }, cookies: cookie }))).status).toBe(422);
      const confirm = await json(await totpConfirm(makeRequest("/api/v1/account/mfa/totp", { method: "PUT", body: { code: totpAt(setup.secret, Date.now()) }, cookies: cookie })));
      const recovery: string[] = confirm.data.recoveryCodes;
      expect(recovery).toHaveLength(10);
      const rows = await prisma.recoveryCode.findMany({ where: { userId: user.id } });
      expect(rows.every((r) => !recovery.includes(r.codeHash))).toBe(true);

      resetRateLimits();
      const step1 = await doLogin(email);
      expect((await json(step1)).data.mfaRequired).toBe(true);
      expect(setCookies(step1)[SESSION]).toBeUndefined();
      const mfaCookie = { trim_mfa: setCookies(step1).trim_mfa };

      expect((await mfaVerify(makeRequest("/api/v1/auth/mfa/verify", { body: { method: "totp", code: "123456" }, cookies: mfaCookie }))).status).toBe(401);
      const viaRecovery = await mfaVerify(makeRequest("/api/v1/auth/mfa/verify", { body: { method: "recovery", code: recovery[0] }, cookies: mfaCookie }));
      expect(viaRecovery.status).toBe(200);
      expect(setCookies(viaRecovery)[SESSION]).toBeTruthy();
      expect((await mfaVerify(makeRequest("/api/v1/auth/mfa/verify", { body: { method: "recovery", code: recovery[0] }, cookies: mfaCookie }))).status).toBe(401);
    });

    it("refuses the code step without the short-lived cookie", async () => {
      const res = await mfaVerify(makeRequest("/api/v1/auth/mfa/verify", { body: { method: "totp", code: "123456" } }));
      expect(res.status).toBe(401);
    });
  });

  describe("API keys and verified email", () => {
    it("needs a verified email to create a key; the key then works on data endpoints and stops when revoked", async () => {
      const { cookie, email } = await signUp();
      const denied = await createKey(makeRequest("/api/v1/account/api-keys", { body: { name: "ci" }, cookies: cookie }));
      expect(denied.status).toBe(403);
      expect((await json(denied)).error.code).toBe("EMAIL_NOT_VERIFIED");

      await verifyFromOutbox(email);
      const made = await json(await createKey(makeRequest("/api/v1/account/api-keys", { body: { name: "ci" }, cookies: cookie })));
      const key: string = made.data.key;
      expect(key.startsWith("tk_")).toBe(true);
      const stored = await prisma.apiKey.findUniqueOrThrow({ where: { id: made.data.id } });
      expect(stored.keyHash).not.toContain(key);

      const bearer = { authorization: `Bearer ${key}` };
      expect((await costsSummary(makeRequest("/api/v1/costs/summary", { headers: bearer }))).status).toBe(200);
      // account and security endpoints refuse API keys
      expect((await listKeys(makeRequest("/api/v1/account/api-keys", { headers: bearer }))).status).toBe(401);

      expect((await revokeKey(makeRequest(`/api/v1/account/api-keys/${made.data.id}`, { method: "DELETE", cookies: cookie }), idParams(made.data.id))).status).toBe(200);
      expect((await costsSummary(makeRequest("/api/v1/costs/summary", { headers: bearer }))).status).toBe(401);
    });

    it("the Free plan allows 1 API key", async () => {
      const { cookie } = await signUp({ verified: true });
      expect((await createKey(makeRequest("/api/v1/account/api-keys", { body: { name: "one" }, cookies: cookie }))).status).toBe(201);
      const second = await createKey(makeRequest("/api/v1/account/api-keys", { body: { name: "two" }, cookies: cookie }));
      expect(second.status).toBe(403);
      expect((await json(second)).error.code).toBe("PLAN_LIMIT");
    });
  });

  describe("plans, limits and simulated billing", () => {
    async function fillSubscriptions(orgId: string, n: number) {
      const vendor = await prisma.vendor.create({ data: { organizationId: orgId, name: "Test vendor", category: "General SaaS" } });
      for (let i = 0; i < n; i++) {
        await prisma.subscription.create({ data: { organizationId: orgId, vendorId: vendor.id, productName: `Tool ${i}`, planName: "Std", billingInterval: "MONTHLY", billingCurrency: "USD", expectedAmount: 10 } });
      }
      return vendor.id;
    }
    const newSub = (cookie: Record<string, string>, vendorId: string, name: string) =>
      createSubscription(makeRequest("/api/v1/subscriptions", { body: { vendorId, productName: name, expectedAmount: 5 }, cookies: cookie }));

    it("enforces the Free subscription limit with a clear message, and lifts it after upgrading with a card", async () => {
      const { cookie, orgId } = await signUp();
      const vendorId = await fillSubscriptions(orgId, 15);
      const blocked = await newSub(cookie, vendorId, "Over the limit");
      expect(blocked.status).toBe(403);
      const err = (await json(blocked)).error;
      expect(err.code).toBe("PLAN_LIMIT");
      expect(err.message).toMatch(/Free plan allows 15/);

      expect((await changePlan(makeRequest("/api/v1/billing/plan", { body: { plan: "plus" }, cookies: cookie }))).status).toBe(402);
      expect((await addCard(makeRequest("/api/v1/billing/cards", { body: { number: "4242 4242 4242 4241", expMonth: 12, expYear: 2099 }, cookies: cookie }))).status).toBe(422);
      expect((await addCard(makeRequest("/api/v1/billing/cards", { body: { number: "4242 4242 4242 4242", expMonth: 12, expYear: 2099 }, cookies: cookie }))).status).toBe(201);
      expect((await changePlan(makeRequest("/api/v1/billing/plan", { body: { plan: "plus" }, cookies: cookie }))).status).toBe(200);
      expect((await newSub(cookie, vendorId, "Now allowed")).status).toBe(201);

      const billing = (await json(await getBilling(makeRequest("/api/v1/billing", { cookies: cookie })))).data;
      expect(billing.plan).toBe("plus");
      expect(billing.invoices).toHaveLength(1);
      expect(billing.cards[0]).not.toHaveProperty("number");
      expect(billing.usage.subscriptions).toBe(16);

      await cancelSub(makeRequest("/api/v1/billing/cancel", { method: "POST", body: {}, cookies: cookie }));
      const after = (await json(await getBilling(makeRequest("/api/v1/billing", { cookies: cookie })))).data;
      expect(after.plan).toBe("plus");
      expect(after.subscription.cancelAtPeriodEnd).toBe(true);
    });

    it("limits CSV imports per month on Free", async () => {
      const { cookie, orgId } = await signUp();
      for (let i = 0; i < 3; i++) await prisma.importJob.create({ data: { organizationId: orgId, sourceType: "CSV_SUBSCRIPTIONS", originalFileName: `f${i}.csv`, status: "COMPLETED" } as any });
      const res = await createImport(makeRequest("/api/v1/imports", { body: { sourceType: "CSV_SUBSCRIPTIONS", fileName: "x.csv", csvContent: "Vendor,Product\nA,B" }, cookies: cookie }));
      expect(res.status).toBe(403);
      expect((await json(res)).error.code).toBe("PLAN_LIMIT");
    });

    it("blocks downgrades that would exceed the lower plan's limits", async () => {
      const { cookie, orgId } = await signUp({ plan: "plus" });
      await fillSubscriptions(orgId, 20);
      const res = await changePlan(makeRequest("/api/v1/billing/plan", { body: { plan: "free" }, cookies: cookie }));
      expect(res.status).toBe(409);
    });
  });

  describe("onboarding, overview, workspace and support", () => {
    it("steps advance one at a time and finishing needs every step", async () => {
      const { cookie } = await signUp();
      const patch = (body: object) => patchMe(makeRequest("/api/v1/auth/me", { method: "PATCH", body, cookies: cookie }));
      expect((await patch({ onboardingStep: 2 })).status).toBe(409);
      expect((await patch({ onboarded: true })).status).toBe(409);
      expect((await patch({ onboardingStep: 1, name: "Pat Example", jobTitle: "Head of finance", company: "Example Co" })).status).toBe(200);
      expect((await patch({ onboardingStep: 2, theme: "dark", spendFocus: "AI" })).status).toBe(200);
      const ws = await patchWorkspace(makeRequest("/api/v1/account/workspace", { method: "PATCH", body: { name: "Example Co", defaultCurrency: "inr", region: "India" }, cookies: cookie }));
      expect(ws.status).toBe(200);
      expect((await json(ws)).data.organization.defaultCurrency).toBe("INR");
      expect((await patch({ onboardingStep: 3 })).status).toBe(200);
      const done = await json(await patch({ onboarded: true }));
      expect(done.data.user.onboardedAt).toBeTruthy();
    });

    it("only an owner can edit workspace settings", async () => {
      const { cookie, user, orgId } = await signUp();
      await prisma.organizationMembership.update({ where: { organizationId_userId: { organizationId: orgId, userId: user.id } }, data: { role: "ANALYST_VIEWER" } });
      const res = await patchWorkspace(makeRequest("/api/v1/account/workspace", { method: "PATCH", body: { name: "Hijack" }, cookies: cookie }));
      expect(res.status).toBe(403);
    });

    it("the overview carries the launch checklist, plan usage and the welcome notification", async () => {
      const { cookie } = await signUp();
      const data = (await json(await getOverview(makeRequest("/api/v1/account/overview", { cookies: cookie })))).data;
      expect(data.checklist.map((c: any) => c.key)).toEqual(["workspace", "verify", "import", "analysis", "approve", "apikey"]);
      expect(data.checklist.every((c: any) => c.done === false)).toBe(true);
      expect(data.plan.key).toBe("free");
      expect(data.usage).toEqual({ subscriptions: 0, imports: 0, integrations: 0, apiKeys: 0 });
      expect(data.counts.unreadNotifications).toBeGreaterThan(0);
      const list = (await json(await getNotifications(makeRequest("/api/v1/notifications", { cookies: cookie })))).data.notifications;
      expect(list[0].title).toMatch(/welcome/i);
    });

    it("a support request opens a thread with an acknowledgement from the team", async () => {
      const { cookie } = await signUp();
      const res = await newThread(makeRequest("/api/v1/support/threads", { body: { subject: "Import question", body: "My CSV fails to parse" }, cookies: cookie }));
      expect(res.status).toBe(201);
      const thread = await prisma.supportThread.findFirstOrThrow({ where: { subject: "Import question" }, include: { messages: true } });
      expect(thread.messages.some((m) => m.fromTeam)).toBe(true);
    });

    it("existing role permissions still apply: a viewer cannot create subscriptions, an owner can list them", async () => {
      const { cookie, user, orgId } = await signUp();
      expect((await listSubscriptions(makeRequest("/api/v1/subscriptions", { cookies: cookie }))).status).toBe(200);
      await prisma.organizationMembership.update({ where: { organizationId_userId: { organizationId: orgId, userId: user.id } }, data: { role: "ANALYST_VIEWER" } });
      const vendor = await prisma.vendor.create({ data: { organizationId: orgId, name: "V", category: "x" } });
      const res = await createSubscription(makeRequest("/api/v1/subscriptions", { body: { vendorId: vendor.id, productName: "T", expectedAmount: 1 }, cookies: cookie }));
      expect(res.status).toBe(403);
    });
  });

  describe("lifecycle: deactivation and deletion need the password", () => {
    it("deactivate: wrong password refused; right password signs out everywhere, stops API keys, and login offers reactivation", async () => {
      const { email, cookie } = await signUp({ verified: true });
      const key = (await json(await createKey(makeRequest("/api/v1/account/api-keys", { body: { name: "k" }, cookies: cookie })))).data.key;
      const second = { [SESSION]: setCookies(await doLogin(email))[SESSION] };

      expect((await deactivate(makeRequest("/api/v1/account/deactivate", { body: { password: "wrong" }, cookies: cookie }))).status).toBe(403);
      expect((await me(makeRequest("/api/v1/auth/me", { cookies: cookie }))).status).toBe(200);

      expect((await deactivate(makeRequest("/api/v1/account/deactivate", { body: { password: PASSWORD }, cookies: cookie }))).status).toBe(200);
      expect((await me(makeRequest("/api/v1/auth/me", { cookies: cookie }))).status).toBe(401);
      expect((await me(makeRequest("/api/v1/auth/me", { cookies: second }))).status).toBe(401);
      expect((await costsSummary(makeRequest("/api/v1/costs/summary", { headers: { authorization: `Bearer ${key}` } }))).status).toBe(401);

      const blocked = await doLogin(email);
      expect(blocked.status).toBe(403);
      expect((await json(blocked)).error.code).toBe("ACCOUNT_DEACTIVATED");
      expect(setCookies(blocked)[SESSION]).toBeUndefined();
      expect((await doLogin(email, PASSWORD, { reactivate: true })).status).toBe(200);
      expect((await prisma.user.findUniqueOrThrow({ where: { email } })).status).toBe("ACTIVE");
    });

    it("delete: needs the password, then removes the account, keys and the workspace it alone owned", async () => {
      const { user, cookie, orgId } = await signUp();
      await prisma.vendor.create({ data: { organizationId: orgId, name: "Doomed", category: "x" } });
      expect((await deleteAccount(makeRequest("/api/v1/account/delete", { body: { password: "nope" }, cookies: cookie }))).status).toBe(403);
      expect(await prisma.user.count({ where: { id: user.id } })).toBe(1);

      expect((await deleteAccount(makeRequest("/api/v1/account/delete", { body: { password: PASSWORD }, cookies: cookie }))).status).toBe(200);
      expect(await prisma.user.count({ where: { id: user.id } })).toBe(0);
      expect(await prisma.userSession.count({ where: { userId: user.id } })).toBe(0);
      expect(await prisma.organization.count({ where: { id: orgId } })).toBe(0);
      expect(await prisma.vendor.count({ where: { organizationId: orgId } })).toBe(0);
    });

    it("delete keeps a shared workspace and hands ownership to the remaining member", async () => {
      const owner = await signUp();
      const other = await signUp();
      await prisma.organizationMembership.create({ data: { organizationId: owner.orgId, userId: other.user.id, role: "ADMIN" } });
      expect((await deleteAccount(makeRequest("/api/v1/account/delete", { body: { password: PASSWORD }, cookies: owner.cookie }))).status).toBe(200);
      expect(await prisma.organization.count({ where: { id: owner.orgId } })).toBe(1);
      const m = await prisma.organizationMembership.findUniqueOrThrow({ where: { organizationId_userId: { organizationId: owner.orgId, userId: other.user.id } } });
      expect(m.role).toBe("ORGANIZATION_OWNER");
    });

    it("the seeded demo account cannot be deactivated or deleted", async () => {
      const res = await doLogin("owner@acme.com", "password123");
      const cookie = { [SESSION]: setCookies(res)[SESSION] };
      expect((await deactivate(makeRequest("/api/v1/account/deactivate", { body: { password: "password123" }, cookies: cookie }))).status).toBe(403);
      expect((await deleteAccount(makeRequest("/api/v1/account/delete", { body: { password: "password123" }, cookies: cookie }))).status).toBe(403);
    });
  });
});
