import {
  S3Client,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
const endpoint = process.env.S3_ENDPOINT;
const s3 = new S3Client({
  endpoint,
  region: process.env.AWS_REGION || "us-east-1",
  forcePathStyle: !!endpoint,
});
const Bucket = process.env.S3_BUCKET;
export async function deleteObject(Key: string) {
  await s3.send(new DeleteObjectCommand({ Bucket, Key }));
}
export async function download(Key: string) {
  // Serve legacy objects through the same revocable ticket as MongoDB files.
  const object = await s3.send(new GetObjectCommand({ Bucket, Key }));
  if (!object.Body) throw Error("Attachment unavailable.");
  return {
    name: Key.split("/").pop() || "attachment",
    type: object.ContentType || "application/octet-stream",
    data: await object.Body.transformToByteArray(),
  };
}
