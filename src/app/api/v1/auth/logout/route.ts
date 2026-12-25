import { NextRequest } from "next/server";
import { clearSessionCookie } from "@/lib/api/guard";
import { successResponse } from "@/lib/api/response";
import { getSessionFromRequest } from "@/lib/auth/session";
import { logoutSession } from "@/lib/identity/service";

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req, { allowApiKey: false });
  await logoutSession(session?.sid).catch(() => undefined);
  return clearSessionCookie(successResponse({ message: "Logged out successfully" }));
}
