import "server-only";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";

/**
 * Client IP for rate limiting. Anyone can send these headers, so only the one the host sets is
 * trusted: Cloudflare's `cf-connecting-ip` when TRUST_CLOUDFLARE=1 (the site sits behind Cloudflare),
 * otherwise the first X-Forwarded-For hop, which hosts like Vercel overwrite.
 */
export function clientIp(req: NextRequest) {
  const cf = process.env.TRUST_CLOUDFLARE === "1" ? req.headers.get("cf-connecting-ip") : null;
  return (
    cf ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    "unknown"
  );
}

/**
 * One-off error text for the page after a form action redirects. The text rides in a short-lived
 * cookie only this server sets, never in the address, so nobody can craft a link that shows
 * their own words on our pages. The address only carries `?error=1`.
 */
export const FLASH_COOKIE = "flash";

export async function setFlashError(message: string) {
  (await cookies()).set(FLASH_COOKIE, message.slice(0, 200), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 30, secure: process.env.NODE_ENV === "production" });
}

/** The flash text, when the address says there was an error. Anything else in the address is ignored. */
export async function flashError(errorParam: string | undefined): Promise<string | null> {
  if (errorParam !== "1") return null;
  return (await cookies()).get(FLASH_COOKIE)?.value ?? "That didn't work. Please try again.";
}
