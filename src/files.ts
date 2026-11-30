import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

/**
 * Server-only access to the private photo bucket. The browser never sees the
 * endpoint or the keys: it asks this site's own routes for the picture, and the
 * server fetches the object and streams it back.
 */

/** True when every secret the bucket needs is present. */
export const storageConfigured = (): boolean =>
  Boolean(
    process.env.STORAGE_ENDPOINT_URL &&
      process.env.STORAGE_BUCKET &&
      process.env.STORAGE_ACCESS_KEY_ID &&
      process.env.STORAGE_SECRET_ACCESS_KEY
  );

/** Path-style addressing, as the bucket requires. */
const client = (): S3Client => {
  if (!storageConfigured()) throw new Error("photo storage is not configured");
  return new S3Client({
    endpoint: process.env.STORAGE_ENDPOINT_URL,
    region: process.env.STORAGE_REGION || "auto",
    credentials: {
      accessKeyId: process.env.STORAGE_ACCESS_KEY_ID as string,
      secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY as string,
    },
    forcePathStyle: true,
  });
};

const bucketName = (): string => process.env.STORAGE_BUCKET as string;

/** Stores one object exactly as it was received — no re-encoding, no stripping. */
export const putFile = async (
  key: string,
  bytes: Uint8Array,
  contentType: string
): Promise<void> => {
  await client().send(
    new PutObjectCommand({
      Bucket: bucketName(),
      Key: key,
      Body: bytes,
      ContentType: contentType,
      ContentLength: bytes.byteLength,
    })
  );
};

/** Reads one object back, or null when it does not exist. */
export const getFile = async (key: string): Promise<Uint8Array | null> => {
  try {
    const result = await client().send(
      new GetObjectCommand({ Bucket: bucketName(), Key: key })
    );
    if (!result.Body) return null;
    return await result.Body.transformToByteArray();
  } catch (error) {
    const name = error instanceof Error ? error.name : "UnknownError";
    if (name === "NoSuchKey" || name === "NotFound") return null;
    throw error;
  }
};

/** Removes one object. A missing object is not an error. */
export const deleteFile = async (key: string): Promise<void> => {
  await client().send(new DeleteObjectCommand({ Bucket: bucketName(), Key: key }));
};
