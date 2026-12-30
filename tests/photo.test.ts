import sharp from "sharp";
import { expect, test } from "vitest";
import { cleanPhoto, PhotoError } from "@/lib/books/photo";

const blank = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: "#c92a2a" } });

test("removes location and other metadata", async () => {
  const photo = await blank(80, 40).jpeg().withExif({ IFD3: { GPSLatitudeRef: "N", GPSLatitude: "51/1 30/1 0/1" } }).toBuffer();
  expect((await sharp(photo).metadata()).exif).toBeDefined();
  expect((await sharp(await cleanPhoto(photo)).metadata()).exif).toBeUndefined();
});

test("applies camera rotation before dropping it", async () => {
  const photo = await blank(80, 40).withMetadata({ orientation: 6 }).jpeg().toBuffer();
  const { width, height } = await sharp(await cleanPhoto(photo)).metadata();
  expect([width, height]).toEqual([40, 80]);
});

test("shrinks large photos", async () => {
  const { width, height } = await sharp(await cleanPhoto(await blank(4000, 2000).png().toBuffer())).metadata();
  expect([width, height]).toEqual([1536, 768]);
});

test("rejects files that are not photos", async () => {
  await expect(cleanPhoto(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg' width='9' height='9'/>"))).rejects.toThrow(PhotoError);
  await expect(cleanPhoto(Buffer.from("not an image"))).rejects.toThrow(PhotoError);
  await expect(cleanPhoto(Buffer.alloc(10 * 1024 * 1024 + 1))).rejects.toThrow("10 MB");
});
