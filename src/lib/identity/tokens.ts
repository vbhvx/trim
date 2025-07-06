import { randomInt } from "node:crypto";
import { AuthTokenType, Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { hashToken, randomToken } from "@/lib/crypto";

type Db = Prisma.TransactionClient | typeof prisma;

const TTL_SECONDS: Record<AuthTokenType, number> = {
  EMAIL_VERIFY: 60 * 60 * 24,
  PASSWORD_RESET: 60 * 60,
  EMAIL_OTP: 60 * 10,
};

/** Issues a single-use link token. Older unused tokens of the same type are invalidated. */
export async function issueToken(userId: string, type: AuthTokenType, db: Db = prisma): Promise<string> {
  const raw = randomToken(32);
  await db.authToken.updateMany({ where: { userId, type, usedAt: null }, data: { usedAt: new Date() } });
  await db.authToken.create({
    data: { userId, type, tokenHash: hashToken(`${type}:${raw}`), expiresAt: new Date(Date.now() + TTL_SECONDS[type] * 1000) },
  });
  return raw;
}

/** Consumes a link token exactly once. Returns the user id, or null if unknown, used or expired. */
export async function consumeToken(raw: string, type: AuthTokenType): Promise<string | null> {
  if (!raw || raw.length > 200) return null;
  const claimed = await prisma.authToken.updateMany({
    where: { tokenHash: hashToken(`${type}:${raw}`), type, usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  });
  if (claimed.count !== 1) return null;
  const row = await prisma.authToken.findUnique({ where: { tokenHash: hashToken(`${type}:${raw}`) } });
  return row?.userId ?? null;
}

/** Emailed 6-digit code, stored hashed and bound to the user. */
export async function issueOtp(userId: string): Promise<string> {
  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  await prisma.authToken.updateMany({ where: { userId, type: "EMAIL_OTP", usedAt: null }, data: { usedAt: new Date() } });
  await prisma.authToken.create({
    data: {
      userId,
      type: "EMAIL_OTP",
      tokenHash: hashToken(`otp:${userId}:${code}`),
      expiresAt: new Date(Date.now() + TTL_SECONDS.EMAIL_OTP * 1000),
    },
  });
  return code;
}

export async function verifyOtp(userId: string, code: string): Promise<boolean> {
  const clean = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(clean)) return false;
  const claimed = await prisma.authToken.updateMany({
    where: { userId, type: "EMAIL_OTP", tokenHash: hashToken(`otp:${userId}:${clean}`), usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  });
  return claimed.count === 1;
}
