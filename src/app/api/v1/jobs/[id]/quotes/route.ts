import type { QuoteBody, QuoteItem } from "@/lib/api/v1-types";
import { quoteSchema } from "@/lib/validation/engagement";
import { quoteItem } from "@/server/api/job-item";
import { ApiError, handler, jsonBody, ok, preflight, requireMember } from "@/server/api/v1";
import { myQuoteOn, QuoteError, sendQuote } from "@/server/quotes";

export const OPTIONS = preflight;

/** Send my quote for this job, or update it while the customer hasn't decided. Body: QuoteBody. */
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireMember();
  const raw = (await jsonBody(req)) as Partial<QuoteBody>;
  const parsed = quoteSchema.safeParse({ ...raw, priceNaira: raw.priceNaira != null ? String(raw.priceNaira) : "" });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    throw new ApiError(400, "INVALID", parsed.error.issues[0]?.message ?? "Check the quote.", { fieldErrors });
  }
  const { id } = await params;
  try {
    await sendQuote(user.id, user.role, id, parsed.data);
    return ok<QuoteItem>(quoteItem((await myQuoteOn(user.id, id))!), { status: 201 });
  } catch (e) {
    if (e instanceof QuoteError) throw new ApiError(400, "CANNOT_QUOTE", e.message);
    throw e;
  }
});
