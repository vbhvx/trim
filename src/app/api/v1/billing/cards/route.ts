import { NextRequest } from "next/server";
import { z } from "zod";
import { parseBody, requireUser } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api/response";
import { addCard } from "@/lib/billing/service";

const schema = z.object({
  number: z.string().min(12).max(23),
  expMonth: z.number().int().min(1).max(12),
  expYear: z.number().int().min(2000).max(2100),
});

/** Simulated: the number is checked and discarded; only brand, last four and expiry are saved. */
export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const card = await addCard(session.userId, await parseBody(req, schema));
    return successResponse({ card: { id: card.id, brand: card.brand, last4: card.last4 } }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
