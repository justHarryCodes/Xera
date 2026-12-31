import "server-only";
import { Resend } from "resend";
import { unlink } from "@/lib/unlink";
import { env } from "../env";

let client: Resend | undefined;

/**
 * Short transactional email (booking updates). In development without a
 * Resend key it prints to the server log instead. Never throws: a failed
 * notification must not undo the booking change that triggered it.
 */
export async function notify(to: string, subject: string, lines: string[], link?: { label: string; path: string }) {
  const { RESEND_API_KEY, EMAIL_FROM, APP_URL } = env();
  const url = link ? `${APP_URL}${link.path}` : null;
  // Lines can quote what members wrote: keep any address in them from becoming a link.
  const safe = lines.map(unlink);
  if (!RESEND_API_KEY) {
    console.info(`\n[dev] Email to ${to}: ${subject}\n  ${lines.join("\n  ")}${url ? `\n  ${url}` : ""}\n`);
    return;
  }
  try {
    client ??= new Resend(RESEND_API_KEY);
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
    await client.emails.send({
      from: EMAIL_FROM,
      to,
      subject: unlink(subject),
      text: [...safe, url ? `${link!.label}: ${url}` : ""].join("\n\n"),
      html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px">
        ${safe.map((l) => `<p style="margin:0 0 12px;color:#222">${esc(l)}</p>`).join("")}
        ${url ? `<p style="margin:20px 0"><a href="${esc(url)}" style="background:#f5b82e;color:#0b2e59;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:bold">${esc(link!.label)}</a></p>` : ""}
        <p style="color:#888;font-size:12px">Xera</p></div>`,
    });
  } catch (e) {
    console.error("[notify] email failed", e);
  }
}
