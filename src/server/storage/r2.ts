import "server-only";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../env";

let client: S3Client | undefined;

function r2() {
  const e = env();
  client ??= new S3Client({
    region: "auto",
    endpoint: `https://${e.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: e.R2_ACCESS_KEY_ID, secretAccessKey: e.R2_SECRET_ACCESS_KEY },
  });
  return client;
}

export async function presignUpload(opts: { bucket: string; key: string; contentType: string; size: number }) {
  return getSignedUrl(
    r2(),
    new PutObjectCommand({
      Bucket: opts.bucket,
      Key: opts.key,
      ContentType: opts.contentType,
      ContentLength: opts.size,
    }),
    { expiresIn: 300 },
  );
}

/** Short-lived read URL for private objects (verification documents). */
export async function presignDownload(bucket: string, key: string) {
  return getSignedUrl(r2(), new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn: 300 });
}

export function publicUrl(key: string) {
  // The sample data uses hosted stock photos; only that host passes through. Member keys are
  // checked against strict patterns before they're saved, so they never look like addresses.
  if (key.startsWith("https://images.pexels.com/")) return key;
  return `${env().R2_PUBLIC_BASE_URL}/${key}`;
}
