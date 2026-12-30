import sharp from "sharp";
import { UserError } from "@/lib/errors";

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const MAX_EDGE = 1536;

export class PhotoError extends UserError {}

/**
 * Checks an upload by its contents (not its claimed type) and re-encodes it.
 * Re-encoding drops all metadata, including GPS location.
 */
export async function cleanPhoto(input: Buffer): Promise<Buffer> {
  if (input.length > MAX_PHOTO_BYTES) throw new PhotoError("Please choose a photo under 10 MB.");
  try {
    const image = sharp(input, { limitInputPixels: 50_000_000 });
    const { format } = await image.metadata();
    if (!["jpeg", "png", "webp"].includes(format ?? "")) throw new Error("unsupported format");
    return await image
      .rotate() // apply the camera's orientation before the metadata is dropped
      .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 90 })
      .toBuffer();
  } catch {
    throw new PhotoError("We couldn't read that file. Please use a JPEG, PNG or WebP photo.");
  }
}
