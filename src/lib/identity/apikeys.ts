import prisma from "@/lib/prisma";
import { AppError } from "@/lib/api/errors";
import { API_KEY_PREFIX } from "@/lib/auth/session";
import { hashToken, randomToken } from "@/lib/crypto";
import { assertWithinLimit } from "@/lib/billing/limits";
import { recordActivity } from "./events";
import { requireVerifiedEmail } from "./service";

export async function listApiKeys(userId: string) {
  const keys = await prisma.apiKey.findMany({ where: { userId, revokedAt: null }, orderBy: { createdAt: "desc" } });
  return keys.map((k) => ({ id: k.id, name: k.name, prefix: k.prefix, lastUsedAt: k.lastUsedAt?.toISOString() ?? null, createdAt: k.createdAt.toISOString() }));
}

/** Creating a key needs a verified email. The plaintext key is returned once and only its hash is kept. */
export async function createApiKey(userId: string, organizationId: string, name: string) {
  await requireVerifiedEmail(userId, "create API keys");
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { isDemo: true } });
  if (user.isDemo) throw new AppError("DEMO_LOCKED", "The demo account cannot create API keys.", 403);
  await assertWithinLimit(userId, organizationId, "apiKeys");
  const raw = `${API_KEY_PREFIX}${randomToken(24)}`;
  const key = await prisma.apiKey.create({ data: { userId, organizationId, name, prefix: raw.slice(0, 10), keyHash: hashToken(raw) } });
  await recordActivity(userId, "apikey.created", name);
  return { id: key.id, name: key.name, prefix: key.prefix, key: raw };
}

export async function revokeApiKey(userId: string, id: string) {
  const res = await prisma.apiKey.updateMany({ where: { id, userId, revokedAt: null }, data: { revokedAt: new Date() } });
  if (res.count !== 1) throw new AppError("NOT_FOUND", "API key not found", 404);
  await recordActivity(userId, "apikey.revoked");
}
