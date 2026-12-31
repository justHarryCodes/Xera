import "server-only";
import { hash, verify } from "@node-rs/argon2";

/**
 * Argon2id with OWASP's recommended settings (19 MiB memory, 2 passes, 1 lane).
 * The stored value is a PHC string ("$argon2id$v=19$m=19456,t=2,p=1$salt$hash"), so the
 * settings travel with each hash and can be raised later without breaking old ones.
 */
const OPTIONS = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export const hashPassword = (password: string) => hash(password, OPTIONS);

export async function verifyPassword(stored: string, password: string): Promise<boolean> {
  try {
    return await verify(stored, password);
  } catch {
    return false; // malformed hash: treat as wrong, never as a crash
  }
}
