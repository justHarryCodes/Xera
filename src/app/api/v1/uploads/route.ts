import type { UploadTicket } from "@/lib/api/v1-types";
import { ApiError, handler, jsonBody, ok, preflight, requireMember } from "@/server/api/v1";
import { presignFor, UploadError, uploadSchema } from "@/server/uploads";

export const OPTIONS = preflight;

/** A presigned PUT for one image. The app uploads the file there, then sends `key` with the record. */
export const POST = handler(async (req) => {
  const user = await requireMember();
  const parsed = uploadSchema.safeParse(await jsonBody(req));
  if (!parsed.success) throw new ApiError(400, "INVALID", parsed.error.issues[0]?.message ?? "Check the file.");
  try {
    return ok<UploadTicket>(await presignFor(user, parsed.data));
  } catch (e) {
    if (e instanceof UploadError) throw new ApiError(e.status, e.status === 503 ? "UPLOADS_OFF" : e.status === 429 ? "RATE_LIMITED" : "FORBIDDEN", e.message);
    throw e;
  }
});
