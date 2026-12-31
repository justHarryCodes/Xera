import type { QuoteActionBody, QuoteActionResult } from "@/lib/api/v1-types";
import { QUOTE_ACTION_SIDE, type QuoteAction } from "@/lib/jobs";
import { ApiError, handler, jsonBody, ok, preflight, requireMember } from "@/server/api/v1";
import { actOnQuote, QuoteError } from "@/server/quotes";

export const OPTIONS = preflight;

/** The poster shortlists, declines or accepts (which books the pro); the pro withdraws. Body: QuoteActionBody. */
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireMember();
  const { action } = (await jsonBody(req)) as Partial<QuoteActionBody>;
  if (!action || !(action in QUOTE_ACTION_SIDE)) throw new ApiError(400, "INVALID", "Unknown action.");
  try {
    return ok<QuoteActionResult>(await actOnQuote(user.id, (await params).id, action as QuoteAction));
  } catch (e) {
    if (e instanceof QuoteError) throw new ApiError(400, "CANNOT_CHANGE", e.message);
    throw e;
  }
});
