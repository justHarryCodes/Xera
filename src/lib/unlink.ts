const ZWSP = "​";

/**
 * Member-written text (job titles, names, message previews) goes into our emails, and mail apps
 * like Gmail turn anything that looks like a web or email address into a link. A scammer could post
 * "Pay at www.fake-xera.com" and have our own email deliver a clickable link. This puts an invisible
 * zero-width space inside addresses ("www.x.com", "http://", "a@b.com") so they read the same but
 * mail apps no longer detect them. Our own links (the button) are added separately and stay links.
 */
export function unlink(text: string): string {
  return text
    .replace(/:\/\//g, `:${ZWSP}//`)
    .replace(/\.(?=[a-z0-9])/gi, (dot, i: number, s: string) => (/[a-z]/i.test(s[i + 1] ?? "") || /[a-z]/i.test(s[i - 1] ?? "") ? `.${ZWSP}` : dot))
    .replace(/@(?=\S)/g, `@${ZWSP}`);
}
