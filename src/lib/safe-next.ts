/**
 * Where to send someone after sign-in: only a path on this site. Refuses other sites in all the
 * forms browsers accept: "//evil.com", "/\evil.com", and tabs or newlines browsers strip ("/\t/evil.com").
 */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || next.length > 300) return null;
  if (!next.startsWith("/") || next.startsWith("//")) return null;
  if (/[\\\u0000-\u001f\u007f]/.test(next)) return null;
  return next;
}
