import { NextRequest } from "next/server";
import { z } from "zod";
import { clientInfo } from "@/lib/auth/session";
import { parseBody, requireUser } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";
import { changePassword } from "@/lib/identity/service";

const schema = z.object({ currentPassword: z.string().min(1).max(200), newPassword: z.string().min(1).max(200) });

export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const { currentPassword, newPassword } = await parseBody(req, schema);
    await changePassword(session.userId, currentPassword, newPassword, session.sid, clientInfo(req));
    return successResponse({ message: "Password changed. Other devices were signed out." });
  } catch (err) {
    return handleApiError(err);
  }
}
