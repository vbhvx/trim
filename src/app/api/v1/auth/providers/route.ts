import { successResponse } from "@/lib/api/response";
import { enabledProviders } from "@/lib/identity/oauth";

/**
 * Which extra sign-in buttons the login and signup pages show. OAuth providers appear only when their
 * credentials are configured. `demo` offers the seeded demo workspace outside production (or with DEMO_LOGIN=on).
 */
export async function GET() {
  const demo = process.env.DEMO_LOGIN === "on" || (process.env.NODE_ENV !== "production" && process.env.DEMO_LOGIN !== "off");
  return successResponse({ providers: enabledProviders(), demo });
}
