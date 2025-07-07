import { NextRequest } from "next/server";
import { z } from "zod";
import { clearSessionCookie, parseBody, requireUser } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";
import { deleteAccount } from "@/lib/identity/lifecycle";

/** Permanent deletion, confirmed with the password. Registered as POST so a stray GET can never delete anything. */
export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const { password } = await parseBody(req, z.object({ password: z.string().min(1).max(200) }));
    await deleteAccount(session.userId, password);
    return clearSessionCookie(successResponse({ message: "Account permanently deleted." }));
  } catch (err) {
    return handleApiError(err);
  }
}
