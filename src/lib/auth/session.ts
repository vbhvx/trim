import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { Role, UserStatus } from "@prisma/client";
import { Permission, hasPermission } from "./rbac";
import { signingSecretString } from "./secret";
import { hashToken } from "../crypto";
import prisma from "../prisma";

const signingKey = () => new TextEncoder().encode(signingSecretString());

export const SESSION_COOKIE_NAME = "trim_session_token";
export const MFA_COOKIE_NAME = "trim_mfa";
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 days
const MFA_WINDOW_SECONDS = 60 * 10; // time allowed to finish two-factor after the password
export const API_KEY_PREFIX = "tk_";

export interface SessionPayload {
  userId: string;
  organizationId: string;
  role: Role;
  email: string;
  name: string;
  /** Server-side session row id; absent when the caller authenticated with an API key. */
  sid?: string;
  via?: "cookie" | "apikey";
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export interface ClientInfo {
  userAgent?: string | null;
  ip?: string | null;
}

export function clientInfo(req: Request): ClientInfo {
  return {
    userAgent: req.headers.get("user-agent")?.slice(0, 300) ?? null,
    ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || null,
  };
}

/** Signs the cookie value. It only points at a server-side session row; the row decides whether it is still valid. */
export async function createSessionToken(payload: Omit<SessionPayload, "via">): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(signingKey());
}

/** Creates the revocable session row and the signed token that refers to it. */
export async function createSession(
  user: { id: string; email: string; name: string },
  membership: { organizationId: string; role: Role },
  info: ClientInfo = {}
): Promise<string> {
  const row = await prisma.userSession.create({
    data: {
      userId: user.id,
      organizationId: membership.organizationId,
      userAgent: info.userAgent ?? null,
      ip: info.ip ?? null,
      expiresAt: new Date(Date.now() + SESSION_DURATION_SECONDS * 1000),
    },
  });
  return createSessionToken({
    userId: user.id,
    organizationId: membership.organizationId,
    role: membership.role,
    email: user.email,
    name: user.name,
    sid: row.id,
  });
}

/** Valid only while the session row exists, is not revoked or expired, and the account is active. */
export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, signingKey(), { algorithms: ["HS256"] });
    const p = payload as unknown as SessionPayload & { purpose?: string };
    if (!p.userId || !p.sid || p.purpose) return null;
    const row = await prisma.userSession.findUnique({
      where: { id: p.sid },
      select: { userId: true, revokedAt: true, expiresAt: true, lastSeenAt: true, user: { select: { status: true } } },
    });
    if (!row || row.userId !== p.userId || row.revokedAt || row.expiresAt < new Date()) return null;
    if (row.user.status !== UserStatus.ACTIVE) return null;
    if (Date.now() - row.lastSeenAt.getTime() > 5 * 60_000) {
      await prisma.userSession.update({ where: { id: p.sid }, data: { lastSeenAt: new Date() } }).catch(() => undefined);
    }
    return { ...p, via: "cookie" };
  } catch {
    return null;
  }
}

/** API keys act as their creator inside the workspace they were made in. They stop when revoked, or when the account is not active or its email is unverified. */
async function verifyApiKey(raw: string): Promise<SessionPayload | null> {
  const key = await prisma.apiKey.findUnique({ where: { keyHash: hashToken(raw) }, include: { user: true } });
  if (!key || key.revokedAt || key.user.status !== UserStatus.ACTIVE || !key.user.emailVerifiedAt) return null;
  const membership = await prisma.organizationMembership.findUnique({
    where: { organizationId_userId: { organizationId: key.organizationId, userId: key.userId } },
  });
  if (!membership) return null;
  if (!key.lastUsedAt || Date.now() - key.lastUsedAt.getTime() > 60_000) {
    await prisma.apiKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } }).catch(() => undefined);
  }
  return { userId: key.userId, organizationId: key.organizationId, role: membership.role, email: key.user.email, name: key.user.name, via: "apikey" };
}

/** The signed-in session for server components and layouts (cookie only). */
export async function getSession(): Promise<SessionPayload | null> {
  try {
    const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
    return token ? await verifySessionToken(token) : null;
  } catch {
    return null;
  }
}

/**
 * Authenticates an API request: `Authorization: Bearer tk_...` (API key), `Bearer <session token>` or the
 * session cookie. Account and security endpoints pass `allowApiKey: false` so keys cannot manage keys.
 */
export async function getSessionFromRequest(
  request?: Request,
  opts: { allowApiKey?: boolean } = {}
): Promise<SessionPayload | null> {
  let token: string | undefined;

  const bearer = request?.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (bearer?.startsWith(API_KEY_PREFIX)) return opts.allowApiKey === false ? null : verifyApiKey(bearer);
  if (bearer) token = bearer;

  if (!token) {
    // A NextRequest carries its own cookies; otherwise fall back to the request-scoped cookie store.
    token = (request as { cookies?: { get(name: string): { value: string } | undefined } } | undefined)?.cookies?.get(SESSION_COOKIE_NAME)?.value;
  }
  if (!token) {
    try {
      token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
    } catch {
      // Cookies not accessible in current context
    }
  }

  if (!token) return null;
  return verifySessionToken(token);
}

export function getSessionCookieOptions() {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  };
}

/** Short-lived cookie that proves the password step passed while two-factor is still pending. */
export async function createMfaToken(userId: string): Promise<string> {
  return new SignJWT({ userId, purpose: "mfa" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MFA_WINDOW_SECONDS}s`)
    .sign(signingKey());
}

export async function readMfaToken(token: string | undefined): Promise<string | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, signingKey(), { algorithms: ["HS256"] });
    return payload.purpose === "mfa" && typeof payload.userId === "string" ? payload.userId : null;
  } catch {
    return null;
  }
}

export const mfaCookieOptions = () => ({
  name: MFA_COOKIE_NAME,
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/api/v1/auth",
  maxAge: MFA_WINDOW_SECONDS,
});

export class AuthError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode: number = 401, code: string = "UNAUTHORIZED") {
    super(message);
    this.name = "AuthError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export async function authenticate(
  request: Request,
  requiredPermission?: Permission,
  opts: { allowApiKey?: boolean } = {}
): Promise<SessionPayload> {
  const session = await getSessionFromRequest(request, opts);
  if (!session) {
    throw new AuthError("Authentication required", 401, "UNAUTHENTICATED");
  }

  // Verify membership in database to prevent revoked access or role spoofing
  const membership = await prisma.organizationMembership.findUnique({
    where: {
      organizationId_userId: {
        organizationId: session.organizationId,
        userId: session.userId,
      },
    },
  });

  if (!membership) {
    throw new AuthError(
      "User does not belong to the requested organization",
      403,
      "ORGANIZATION_ACCESS_DENIED"
    );
  }

  // Update session role if changed in DB
  const liveSession: SessionPayload = {
    ...session,
    role: membership.role,
  };

  if (requiredPermission && !hasPermission(liveSession.role, requiredPermission)) {
    throw new AuthError(
      `Forbidden: Role '${liveSession.role}' lacks permission '${requiredPermission}'`,
      403,
      "FORBIDDEN"
    );
  }

  return liveSession;
}

