import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const s3 = new S3Client({
  region: process.env.AWS_REGION ?? 'us-east-1',
  endpoint: process.env.S3_ENDPOINT,
  forcePathStyle: !!process.env.S3_ENDPOINT, // for MinIO/localstack
});

const BUCKET = process.env.S3_BUCKET ?? 'mowo-assets';

// ── Bucket layout ──
// avatars/{userId}/avatar-{timestamp}.png
// rooms/{roomId}/assets/{assetId}/{filename}
// rooms/{roomId}/versions/{versionNo}/thumb-512.png

export function avatarKey(userId: string): string {
  return `avatars/${userId}/avatar-${Date.now()}.png`;
}

export function assetKey(roomId: string, assetId: string, filename: string): string {
  return `rooms/${roomId}/assets/${assetId}/${filename}`;
}

export function thumbnailKey(roomId: string, versionNo: number): string {
  return `rooms/${roomId}/versions/${versionNo}/thumb-512.png`;
}

export async function createPresignedPut(key: string, contentType: string, maxBytes: number): Promise<string> {
  const command = new PutObjectCommand({
    Bucket: BUCKET,
    Key: key,
    ContentType: contentType,
    ContentLength: maxBytes,
  });
  return getSignedUrl(s3, command, { expiresIn: 900 }); // 15min
}

export async function createPresignedGet(key: string, expiresInSec = 3600): Promise<string> {
  const command = new GetObjectCommand({ Bucket: BUCKET, Key: key });
  return getSignedUrl(s3, command, { expiresIn: expiresInSec });
}

export async function uploadBuffer(key: string, body: Buffer, contentType: string): Promise<void> {
  await s3.send(new PutObjectCommand({
    Bucket: BUCKET,
    Key: key,
    Body: body,
    ContentType: contentType,
    CacheControl: 'public, max-age=31536000, immutable',
  }));
}

export async function deleteObject(key: string): Promise<void> {
  await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
}

export function publicUrl(key: string): string {
  if (process.env.CDN_BASE_URL) {
    return `${process.env.CDN_BASE_URL}/${key}`;
  }
  return `https://${BUCKET}.s3.amazonaws.com/${key}`;
}

export { s3, BUCKET };
