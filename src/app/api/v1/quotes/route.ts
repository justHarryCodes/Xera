import type { MyQuoteItem } from "@/lib/api/v1-types";
import { myQuoteItem } from "@/server/api/job-item";
import { handler, ok, preflight, requireMember } from "@/server/api/v1";
import { myQuotes } from "@/server/quotes";

export const OPTIONS = preflight;

/** My quotes as a pro, newest first, with where each one stands. */
export const GET = handler(async () => {
  const user = await requireMember();
  return ok<MyQuoteItem[]>((await myQuotes(user.id)).map(myQuoteItem));
});
