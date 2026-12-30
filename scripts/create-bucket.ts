/** Creates the local storage bucket if it does not exist yet. */
import { CreateBucketCommand, S3Client } from "@aws-sdk/client-s3";
import { env } from "@/lib/env";

const s3 = new S3Client({
  endpoint: env.S3_ENDPOINT, region: env.S3_REGION, forcePathStyle: true,
  credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
});
try {
  await s3.send(new CreateBucketCommand({ Bucket: env.S3_BUCKET }));
  console.log(`Created bucket "${env.S3_BUCKET}"`);
} catch (error) {
  if ((error as Error).name !== "BucketAlreadyOwnedByYou") throw error;
  console.log(`Bucket "${env.S3_BUCKET}" already exists`);
}
