import { NextRequest } from "next/server";
import { requireUser } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";
import { removeCard, setDefaultCard } from "@/lib/billing/service";

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const params = await ctx.params;
  try {
    const session = await requireUser(req, { allowApiKey: false });
    await setDefaultCard(session.userId, params.id);
    return successResponse({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const params = await ctx.params;
  try {
    const session = await requireUser(req, { allowApiKey: false });
    await removeCard(session.userId, params.id);
    return successResponse({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
