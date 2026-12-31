import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Role } from "@/generated/prisma/enums";
import { env } from "./env";
import { allow } from "./redis";
import { presignUpload, publicUrl } from "./storage/r2";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;

/** Which roles may upload what, and to which bucket. */
const KINDS = {
  avatar: { roles: null, private: false },
  portfolio: { roles: ["ARTISAN", "CONTRACTOR"], private: false },
  product: { roles: ["VENDOR"], private: false },
  logo: { roles: ["VENDOR", "CONTRACTOR"], private: false },
  job: { roles: ["CLIENT", "CONTRACTOR"], private: false }, // photos on job posts
  document: { roles: ["ARTISAN", "CONTRACTOR", "VENDOR"], private: true },
} as const;
export type UploadKind = keyof typeof KINDS;

export const uploadSchema = z.object({
  kind: z.enum(Object.keys(KINDS) as [UploadKind, ...UploadKind[]]),
  contentType: z.enum(Object.keys(TYPES) as [keyof typeof TYPES, ...(keyof typeof TYPES)[]]),
  size: z.number().int().positive().max(MAX_UPLOAD_BYTES, "Max file size is 5 MB"),
});

export class UploadError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** A presigned PUT. The client uploads the file there, then saves `key` on the record. */
export async function presignFor(user: { id: string; role: Role | null }, input: z.infer<typeof uploadSchema>) {
  const rule = KINDS[input.kind];
  if (rule.roles && !(user.role && (rule.roles as readonly string[]).includes(user.role))) throw new UploadError(403, "Not allowed");
  if (!(await allow(`upload:${user.id}`, 60, 3600))) throw new UploadError(429, "You've uploaded a lot of photos in the last hour. Try again later.");
  const bucket = rule.private ? env().R2_PRIVATE_BUCKET : env().R2_PUBLIC_BUCKET;
  if (!env().R2_ACCOUNT_ID || !env().R2_ACCESS_KEY_ID || !bucket) throw new UploadError(503, "Image uploads aren't configured yet (R2 settings missing).");
  const key = `${input.kind}/${user.id}/${randomUUID()}.${TYPES[input.contentType]}`;
  const uploadUrl = await presignUpload({ bucket, key, contentType: input.contentType, size: input.size });
  return { uploadUrl, key, publicUrl: rule.private ? "" : publicUrl(key) };
}
