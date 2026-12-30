import "server-only";
import { DeleteObjectsCommand, GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, NotFound, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "./env";

const s3 = new S3Client({
  endpoint: env.S3_ENDPOINT,
  region: env.S3_REGION,
  forcePathStyle: true,
  credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
});
const Bucket = env.S3_BUCKET;

export async function putFile(key: string, body: Buffer, contentType: string) {
  await s3.send(new PutObjectCommand({ Bucket, Key: key, Body: body, ContentType: contentType }));
}

export async function getFile(key: string): Promise<Buffer> {
  const { Body } = await s3.send(new GetObjectCommand({ Bucket, Key: key }));
  if (!Body) throw new Error(`Empty file: ${key}`);
  return Buffer.from(await Body.transformToByteArray());
}

export async function fileExists(key: string) {
  try {
    await s3.send(new HeadObjectCommand({ Bucket, Key: key }));
    return true;
  } catch (error) {
    if (error instanceof NotFound) return false;
    throw error;
  }
}

/** Files are private. Outside services, such as the printer, get a link that expires. */
export function signedUrl(key: string, expiresInSeconds = 300, downloadAs?: string) {
  const ResponseContentDisposition = downloadAs && `attachment; filename="${downloadAs}"`;
  return getSignedUrl(s3, new GetObjectCommand({ Bucket, Key: key, ResponseContentDisposition }), { expiresIn: expiresInSeconds });
}

export async function deleteFiles(keys: string[]) {
  // S3 accepts at most 1000 keys per request.
  for (let i = 0; i < keys.length; i += 1000) {
    const Objects = keys.slice(i, i + 1000).map((Key) => ({ Key }));
    const { Errors } = await s3.send(new DeleteObjectsCommand({ Bucket, Delete: { Objects, Quiet: true } }));
    if (Errors?.length) throw new Error(`Could not delete ${Errors.length} file(s)`);
  }
}

export async function copyFile(from: string, to: string) {
  await putFile(to, await getFile(from), "application/pdf");
}

/** Deletes everything under a prefix, such as "books/<id>/". */
export async function deleteFolder(prefix: string) {
  if (!prefix.endsWith("/")) throw new Error("A folder prefix must end with a slash");
  for (;;) {
    // Always the first page: earlier results are gone by the next loop.
    const { Contents = [] } = await s3.send(new ListObjectsV2Command({ Bucket, Prefix: prefix }));
    if (Contents.length === 0) return;
    await deleteFiles(Contents.map((file) => file.Key!));
  }
}
