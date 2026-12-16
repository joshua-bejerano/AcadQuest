import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";
import { check } from "./domain.ts";
const endpoint = process.env.S3_ENDPOINT;
const s3 = new S3Client({
  endpoint,
  region: process.env.AWS_REGION || "us-east-1",
  forcePathStyle: !!endpoint,
});
const Bucket = process.env.S3_BUCKET;
export async function upload(file?: Express.Multer.File) {
  check(Bucket, "Private storage is not configured");
  check(
    file &&
      file.mimetype === "application/pdf" &&
      file.buffer.subarray(0, 5).toString() === "%PDF-",
    "Select a PDF up to 8 MB",
  );
  const Key = randomUUID() + ".pdf";
  await s3.send(
    new PutObjectCommand({
      Bucket,
      Key,
      Body: file.buffer,
      ContentType: "application/pdf",
      ContentDisposition: 'attachment; filename="course.pdf"',
    }),
  );
  return Key;
}
export async function download(Key: string) {
  return getSignedUrl(s3, new GetObjectCommand({ Bucket, Key }), {
    expiresIn: 60,
  });
}
