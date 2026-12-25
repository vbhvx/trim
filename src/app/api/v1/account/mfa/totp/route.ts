import { NextRequest } from "next/server";
import { z } from "zod";
import { parseBody, requireUser } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";
import { beginTotpSetup, confirmTotpSetup, disableTotp } from "@/lib/identity/mfa";

/** POST starts setup (returns the secret and otpauth URI), PUT confirms with a code, DELETE turns it off. */
export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    return successResponse(await beginTotpSetup(session.userId));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const { code } = await parseBody(req, z.object({ code: z.string().min(1).max(16) }));
    return successResponse({ recoveryCodes: await confirmTotpSetup(session.userId, code) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const { password } = await parseBody(req, z.object({ password: z.string().min(1).max(200) }));
    await disableTotp(session.userId, password);
    return successResponse({ disabled: true });
  } catch (err) {
    return handleApiError(err);
  }
}
