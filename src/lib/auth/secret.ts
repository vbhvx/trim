const DEV_FALLBACK_SECRET = "trim-platform-default-secret-key-32-chars-long!!";

/** The one place the signing secret is read. The fallback only applies outside production (dev and tests). */
export function signingSecretString(): string {
  const secret = process.env.APP_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") throw new Error("APP_SECRET must be set in production");
  return DEV_FALLBACK_SECRET;
}
