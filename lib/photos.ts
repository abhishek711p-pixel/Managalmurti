import "server-only";
import sharp from "sharp";
import { addPhotos } from "./store";

export const MAX_PHOTOS = 5;
const MAX_BYTES = 5 * 1024 * 1024;

/* Re-encodes every upload to WebP. A file that is not really a picture fails here. */
export async function storePhotos(files: File[]): Promise<{ saved: string[] } | { error: string }> {
  const ready: { name: string; data: Buffer }[] = [];
  for (const file of files) {
    if (file.size > MAX_BYTES) return { error: `${file.name} is over 5 MB. Choose a smaller photo.` };
    try {
      const data = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 60_000_000 })
        .rotate()
        .resize(1400, 1400, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer();
      ready.push({ name: `${crypto.randomUUID()}.webp`, data });
    } catch {
      return { error: `${file.name} could not be read as a photo. Use a JPG, PNG or WebP file.` };
    }
  }
  await addPhotos(ready);
  return { saved: ready.map((r) => r.name) };
}
