export const bookFolder = (bookId: string) => `books/${bookId}/`;

/** The exact files a buyer paid for, kept apart so later redraws cannot change them. */
export const orderFolder = (bookId: string, orderId: string) => `${bookFolder(bookId)}orders/${orderId}/`;

/** A drawing is kept as a full PNG for printing and a small WebP for screens. */
export const webVersion = (pngKey: string) => pngKey.replace(/\.png$/, ".webp");
export const drawingFiles = (pngKey: string | null) => (pngKey ? [pngKey, webVersion(pngKey)] : []);

/** Stable address for a private file. The route checks who is asking. */
export const fileUrl = (key: string) => `/api/files/${key}`;

const UUID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const VIEWABLE = new RegExp(`^books/(${UUID})/(?:photos|drawings)/${UUID}\\.(jpg|png|webp)$`);

/** The book a file belongs to, or undefined for anything that is not a picture of ours. */
export function parseFileKey(key: string) {
  const match = VIEWABLE.exec(key);
  if (!match) return undefined;
  const [, bookId, extension] = match;
  return { bookId, contentType: extension === "jpg" ? "image/jpeg" : `image/${extension}` };
}
