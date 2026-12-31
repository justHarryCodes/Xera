import "server-only";
import { Resend } from "resend";
import { env } from "../env";
import type { OtpPurpose } from "../auth/otp-service";

let client: Resend | undefined;

const COPY: Record<OtpPurpose, { subject: string; heading: string; intro: string; ignore: string }> = {
  signup: {
    subject: "Confirm your email for Xera",
    heading: "Confirm your email",
    intro: "Enter this code to finish creating your Xera account:",
    ignore: "If you didn't try to create an account, ignore this email. Nothing happens without the code.",
  },
  reset: {
    subject: "Reset your Xera password",
    heading: "Reset your password",
    intro: "Enter this code to choose a new password:",
    ignore: "If you didn't ask to reset your password, ignore this email. Your password stays the same.",
  },
};

function mailer() {
  const { RESEND_API_KEY } = env();
  client ??= new Resend(RESEND_API_KEY);
  return client;
}

/** True when emails go to the server console (development only; production refuses). */
function devConsole() {
  const { RESEND_API_KEY, NODE_ENV } = env();
  if (RESEND_API_KEY) return false;
  if (NODE_ENV === "production") throw new Error("RESEND_API_KEY is not set");
  return true;
}

/**
 * The only place a code leaves the server. It is never in the subject (so it doesn't show
 * on a locked phone), never in an API response, and only printed to the server's own
 * console in development when no email key is set.
 */
export async function sendOtpEmail(email: string, code: string, ttlSeconds: number, purpose: OtpPurpose) {
  const c = COPY[purpose];
  if (devConsole()) {
    console.info(`\n[dev] ${purpose} code for ${email}: ${code} (valid ${ttlSeconds}s)\n`);
    return;
  }
  const minutes = ttlSeconds >= 120 ? `${Math.round(ttlSeconds / 60)} minutes` : `${ttlSeconds} seconds`;
  const { error } = await mailer().emails.send({
    from: env().EMAIL_FROM,
    to: email,
    subject: c.subject,
    text: `${c.intro} ${code}\n\nIt expires in ${minutes} and works once.\n\n${c.ignore}`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;padding:24px">
        <h2 style="margin:0 0 16px">${c.heading}</h2>
        <p style="color:#333">${c.intro}</p>
        <p style="font-size:32px;letter-spacing:8px;font-weight:bold;margin:16px 0">${code}</p>
        <p style="color:#555">It expires in <b>${minutes}</b> and works once. Xera will never ask you for it.</p>
        <p style="color:#888;font-size:12px">${c.ignore}</p>
      </div>`,
  });
  if (error) throw new Error(`Resend failed: ${error.message}`);
}

/** Someone tried to sign up with an email that already has an account: tell the owner. */
export async function sendAccountExistsEmail(email: string) {
  if (devConsole()) {
    console.info(`\n[dev] account-exists notice for ${email}\n`);
    return;
  }
  const app = env().APP_URL;
  const { error } = await mailer().emails.send({
    from: env().EMAIL_FROM,
    to: email,
    subject: "You already have a Xera account",
    text: `Someone tried to create a Xera account with this email, but you already have one.\n\nSign in: ${app}/login\nForgot your password? ${app}/login?mode=forgot\n\nIf this wasn't you, you can ignore this email.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;padding:24px">
        <h2 style="margin:0 0 16px">You already have an account</h2>
        <p style="color:#333">Someone tried to create a Xera account with this email, but you already have one.</p>
        <p><a href="${app}/login">Sign in</a> · <a href="${app}/login?mode=forgot">Reset your password</a></p>
        <p style="color:#888;font-size:12px">If this wasn't you, you can ignore this email. No account was changed.</p>
      </div>`,
  });
  if (error) throw new Error(`Resend failed: ${error.message}`);
}
