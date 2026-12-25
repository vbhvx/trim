import { randomBytes } from "node:crypto";
import prisma from "@/lib/prisma";
import { AppError } from "@/lib/api/errors";
import { ClientInfo } from "@/lib/auth/session";
import { decrypt, encrypt, hashToken } from "@/lib/crypto";
import { rateLimit } from "@/lib/rate-limit";
import { otpMail, sendMail } from "@/lib/mail";
import { generateTotpSecret, totpUri, verifyTotp } from "@/lib/totp";
import { finishLogin } from "./service";
import { requireVerifiedEmail, confirmIdentity } from "./service";
import { recordActivity } from "./events";
import { issueOtp, verifyOtp } from "./tokens";

export type MfaMethod = "totp" | "email" | "recovery";

const hashRecovery = (code: string) => hashToken(`recovery:${code.trim().toLowerCase()}`);

function newRecoveryCodes(): string[] {
  return Array.from({ length: 10 }, () => {
    const hex = randomBytes(5).toString("hex");
    return `${hex.slice(0, 5)}-${hex.slice(5)}`;
  });
}

async function storeRecoveryCodes(userId: string): Promise<string[]> {
  const codes = newRecoveryCodes();
  await prisma.$transaction([
    prisma.recoveryCode.deleteMany({ where: { userId } }),
    prisma.recoveryCode.createMany({ data: codes.map((c) => ({ userId, codeHash: hashRecovery(c) })) }),
  ]);
  return codes;
}

export async function mfaStatus(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const recoveryRemaining = user.totpEnabledAt
    ? await prisma.recoveryCode.count({ where: { userId, usedAt: null } })
    : 0;
  return { totp: !!user.totpEnabledAt, emailOtp: user.emailOtpEnabled, recoveryRemaining };
}

/** Starts authenticator setup. The secret is saved encrypted but is inert until a code confirms it. */
export async function beginTotpSetup(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.isDemo) throw new AppError("DEMO_LOCKED", "The demo account cannot be changed.", 403);
  if (user.totpEnabledAt) throw new AppError("CONFLICT", "Authenticator app is already on.", 409);
  const secret = generateTotpSecret();
  await prisma.user.update({ where: { id: userId }, data: { totpSecretEnc: encrypt(secret) } });
  return { secret, uri: totpUri(secret, user.email) };
}

/** Returns the one step a code matched, refusing a step that was already used. */
const usedSteps = new Map<string, number>();
function acceptStep(userId: string, step: number | null): boolean {
  if (step === null) return false;
  if ((usedSteps.get(userId) ?? -1) >= step) return false;
  usedSteps.set(userId, step);
  return true;
}

export async function confirmTotpSetup(userId: string, code: string): Promise<string[]> {
  rateLimit("totp-setup", userId, 10, 600);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.totpSecretEnc || user.totpEnabledAt) throw new AppError("CONFLICT", "Start setup again.", 409);
  if (!acceptStep(userId, verifyTotp(decrypt(user.totpSecretEnc), code))) {
    throw new AppError("INVALID_CODE", "That code is not right. Check your authenticator app and try again.", 422);
  }
  await prisma.user.update({ where: { id: userId }, data: { totpEnabledAt: new Date() } });
  await recordActivity(userId, "mfa.totp_enabled");
  return storeRecoveryCodes(userId);
}

export async function regenerateRecoveryCodes(userId: string, password: string): Promise<string[]> {
  await confirmIdentity(userId, password);
  const status = await mfaStatus(userId);
  if (!status.totp) throw new AppError("CONFLICT", "Turn on the authenticator app first.", 409);
  await recordActivity(userId, "mfa.recovery_regenerated");
  return storeRecoveryCodes(userId);
}

export async function disableTotp(userId: string, password: string) {
  await confirmIdentity(userId, password);
  await prisma.user.update({ where: { id: userId }, data: { totpSecretEnc: null, totpEnabledAt: null } });
  await prisma.recoveryCode.deleteMany({ where: { userId } });
  await recordActivity(userId, "mfa.totp_disabled");
}

export async function setEmailOtp(userId: string, enabled: boolean) {
  if (enabled) await requireVerifiedEmail(userId, "turn on emailed codes");
  await prisma.user.update({ where: { id: userId }, data: { emailOtpEnabled: enabled } });
  await recordActivity(userId, enabled ? "mfa.email_enabled" : "mfa.email_disabled");
}

export async function sendEmailOtp(userId: string) {
  await requireVerifiedEmail(userId, "receive emailed codes");
  rateLimit("otp-send", userId, 5, 600);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.emailOtpEnabled) throw new AppError("CONFLICT", "Emailed codes are not turned on.", 409);
  await sendMail(otpMail(user.email, await issueOtp(userId)));
}

/** Completes a login that stopped at two-factor. 5 tries per 10 minutes per user across all methods. */
export async function completeMfa(userId: string, method: MfaMethod, code: string, info: ClientInfo) {
  rateLimit("mfa", userId, 5, 600);
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError("INVALID_CODE", "That code is not valid. Check it and try again.", 401);

  let good = false;
  if (method === "totp" && user.totpEnabledAt && user.totpSecretEnc) {
    good = acceptStep(userId, verifyTotp(decrypt(user.totpSecretEnc), code));
  } else if (method === "email" && user.emailOtpEnabled) {
    good = await verifyOtp(userId, code);
  } else if (method === "recovery") {
    const used = await prisma.recoveryCode.updateMany({
      where: { userId, codeHash: hashRecovery(code), usedAt: null },
      data: { usedAt: new Date() },
    });
    good = used.count === 1;
    if (good) await recordActivity(userId, "mfa.recovery_used");
  }
  if (!good) throw new AppError("INVALID_CODE", "That code is not valid. Check it and try again.", 401);
  return finishLogin(user, info);
}
