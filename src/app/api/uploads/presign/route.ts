import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth/dal";
import { presignFor, UploadError, uploadSchema } from "@/server/uploads";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const parsed = uploadSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
  try {
    const { uploadUrl, key } = await presignFor(user, parsed.data);
    // The client PUTs the file to uploadUrl, then saves `key` on the record.
    return NextResponse.json({ uploadUrl, key });
  } catch (e) {
    if (e instanceof UploadError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
