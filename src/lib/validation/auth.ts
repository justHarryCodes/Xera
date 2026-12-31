import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address").max(254));

export const codeSchema = z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code");

// The most-used passwords (and their Nigerian favourites). Kept short: length does most of the work.
const COMMON = new Set([
  "password", "password1", "password123", "12345678", "123456789", "1234567890", "qwerty123", "qwertyuiop",
  "11111111", "00000000", "iloveyou", "abcd1234", "abc12345", "letmein1", "welcome1", "admin123",
  "nigeria1", "nigeria123", "lagos123", "xera", "xera1", "xera123", "xera1234", "passw0rd", "p@ssw0rd",
]);

export const PASSWORD_MIN = 8;
export const PASSWORD_HINT = `At least ${PASSWORD_MIN} characters. A short sentence is easy to remember and hard to guess.`;

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters`)
  .max(128, "Use 128 characters or fewer")
  .refine((p) => !COMMON.has(p.toLowerCase()), "That password is too common. Pick another.")
  .refine((p) => new Set(p).size > 2, "That password is too easy to guess");

/** Rejects a password that contains the email's name part (ada@… → "ada2024!"). */
const notFromEmail = (v: { email: string; password: string }) => {
  const name = v.email.split("@")[0];
  return name.length < 4 || !v.password.toLowerCase().includes(name);
};

export const signUpSchema = z
  .object({ email: emailSchema, password: passwordSchema })
  .refine(notFromEmail, { message: "Don't use your email in your password", path: ["password"] });

export const signUpVerifySchema = z.object({
  email: emailSchema,
  code: codeSchema,
  signupId: z.string().regex(/^[A-Za-z0-9_-]{20,64}$/, "Start again"),
});

// Sign-in doesn't apply the strength rules: it only checks what's stored.
export const signInSchema = z.object({ email: emailSchema, password: z.string().min(1, "Enter your password").max(128) });

export const forgotSchema = z.object({ email: emailSchema });

export const resetSchema = z
  .object({ email: emailSchema, code: codeSchema, password: passwordSchema })
  .refine(notFromEmail, { message: "Don't use your email in your password", path: ["password"] });
