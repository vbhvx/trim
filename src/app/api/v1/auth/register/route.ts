import { NextRequest } from "next/server";
import { z } from "zod";
import { clientInfo } from "@/lib/auth/session";
import { parseBody, setSessionCookie } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";
import { rateLimit } from "@/lib/rate-limit";
import { signUp } from "@/lib/identity/service";

const registerSchema = z.object({
  name: z.string().trim().max(100).optional(),
  email: z.string().trim().email("Invalid email address").max(254),
  password: z.string().min(1, "Password is required").max(200),
  plan: z.string().optional(),
  organizationName: z.string().trim().max(100).optional(),
  defaultCurrency: z.string().length(3).default("USD"),
  timezone: z.string().max(64).default("UTC"),
});

export async function POST(req: NextRequest) {
  try {
    const info = clientInfo(req);
    rateLimit("signup-ip", info.ip || "unknown", 10, 3600);
    const data = await parseBody(req, registerSchema);
    const { user, token, organization } = await signUp(data, info);
    return setSessionCookie(successResponse({ token, user, organization }, 201), token);
  } catch (err) {
    return handleApiError(err);
  }
}
