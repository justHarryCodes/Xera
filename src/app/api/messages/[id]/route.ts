import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth/dal";
import { getConversation, markRead, threadMessages } from "@/server/messages";

/** Polling: messages newer than ?after=ISO in a conversation the user belongs to. Marks them read. */
export async function GET(req: Request, ctx: RouteContext<"/api/messages/[id]">) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in" }, { status: 401 });
  const { id } = await ctx.params;
  if (!(await getConversation(user.id, id))) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const raw = new URL(req.url).searchParams.get("after");
  const after = raw ? new Date(raw) : undefined;
  if (after && Number.isNaN(after.getTime())) return NextResponse.json({ error: "Bad 'after'" }, { status: 400 });

  const messages = await threadMessages(id, after);
  if (messages.length) await markRead(user.id, id);
  return NextResponse.json({ messages }, { headers: { "Cache-Control": "no-store" } });
}
