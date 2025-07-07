import { NextRequest } from "next/server";
import { z } from "zod";
import { parseBody, requireUser } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";
import { getThread, reply, setStatus } from "@/lib/support/service";

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const params = await ctx.params;
  try {
    const session = await requireUser(req, { allowApiKey: false });
    return successResponse({ thread: await getThread(session.userId, params.id) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const params = await ctx.params;
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const { body } = await parseBody(req, z.object({ body: z.string().trim().min(1).max(4000) }));
    await reply(session.userId, params.id, body);
    return successResponse({ ok: true }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const params = await ctx.params;
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const { status } = await parseBody(req, z.object({ status: z.enum(["OPEN", "CLOSED"]) }));
    await setStatus(session.userId, params.id, status);
    return successResponse({ status });
  } catch (err) {
    return handleApiError(err);
  }
}
