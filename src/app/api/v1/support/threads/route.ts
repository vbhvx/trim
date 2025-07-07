import { NextRequest } from "next/server";
import { z } from "zod";
import { parseBody, requireUser } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";
import { createThread, listThreads } from "@/lib/support/service";

const schema = z.object({ subject: z.string().trim().min(3, "Add a subject").max(120), body: z.string().trim().min(5, "Describe the problem").max(4000) });

export async function GET(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    return successResponse({ threads: await listThreads(session.userId) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const { subject, body } = await parseBody(req, schema);
    return successResponse({ id: await createThread(session.userId, subject, body) }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
