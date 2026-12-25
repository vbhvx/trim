import { NextRequest } from "next/server";
import { requireUser } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";
import { revokeApiKey } from "@/lib/identity/apikeys";

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const params = await ctx.params;
  try {
    const session = await requireUser(req, { allowApiKey: false });
    await revokeApiKey(session.userId, params.id);
    return successResponse({ revoked: true });
  } catch (err) {
    return handleApiError(err);
  }
}
