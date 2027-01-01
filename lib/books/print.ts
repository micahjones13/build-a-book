import "server-only";
import { createHash } from "node:crypto";
import { inArray } from "drizzle-orm";
import sharp from "sharp";
import { z } from "zod";
import { db } from "@/db";
import { illustrations } from "@/db/schema";
import { renderPdf, type PrintFile } from "@/lib/print/documents";
import { PRINT_PIXELS } from "@/lib/print/format";
import { env } from "@/lib/env";
import { UserError } from "@/lib/errors";
import { deleteFolder, fileExists, getFile, putFile, signedUrl } from "@/lib/storage";
import { change } from "./commands";
import { bookFolder } from "./files";
import type { FullBook } from "./queries";

// Raise this when the layout changes, so files made the old way are not reused.
const LAYOUT_VERSION = 1;

const printFile = z.enum(["book", "interior", "cover"]) satisfies z.ZodType<PrintFile>;

/** A download link for a PDF of a finished book. */
export async function preparePdf(userId: string, bookId: string, wanted: unknown) {
  const file = printFile.parse(wanted);
  return change(userId, bookId, ["ready"], async (book) => {
    if (!canDownload(book)) throw new UserError("You can download your book once you've ordered and approved it.");
    return signedUrl(await makePdf(book, file), 300, `${slug(book.title ?? "")}${file === "book" ? "" : `-${file}`}.pdf`);
  });
}

/** With no shop there is nothing to buy first. */
export const canDownload = (book: { canDownload: boolean }) => book.canDownload || env.ORDER_MODE === "off";

/** Makes the PDF, or reuses the last one if nothing changed. Returns where it is stored. */
export async function makePdf(book: FullBook, file: PrintFile) {
  const { title, dedication } = book;
  const words = {
    title: title ?? "",
    dedication,
    names: book.cast.map((c) => c.name),
    pages: book.pages.map((p) => ({ text: p.text, picture: p.selectedIllustrationId })),
  };
  const version = createHash("sha256").update(JSON.stringify([LAYOUT_VERSION, words])).digest("hex").slice(0, 32);
  const folder = `${bookFolder(book.id)}print/${file}/`;
  const key = `${folder}${version}.pdf`;
  if (!(await fileExists(key))) {
    const [cover, ...pictures] = await loadPictures(book, file);
    const scenes = file === "cover" ? [] : pictures.map((picture, i) => ({ text: book.pages[i + 1].text, picture }));
    const pdf = await renderPdf(file, { ...words, cover, scenes });
    await deleteFolder(folder); // out-of-date copies
    await putFile(key, pdf, "application/pdf");
  }
  return key;
}

/** The chosen picture for the cover and each page, as JPEGs sized for where they will be used. */
async function loadPictures(book: FullBook, file: PrintFile) {
  const wanted = file === "cover" ? book.pages.slice(0, 1) : book.pages;
  const rows = await db.query.illustrations.findMany({ where: inArray(illustrations.id, wanted.map((p) => p.selectedIllustrationId!)) });
  const pixels = file === "book" ? 1024 : PRINT_PIXELS;
  const pictures: Buffer[] = [];
  // One at a time: a full-size picture takes about 20 MB while it is open.
  for (const page of wanted) {
    const png = await getFile(rows.find((r) => r.id === page.selectedIllustrationId)!.imageKey);
    pictures.push(await sharp(png).resize(pixels, pixels, { kernel: "lanczos3" }).jpeg({ quality: 92, chromaSubsampling: "4:4:4" }).toBuffer());
  }
  return pictures;
}

const slug = (title: string) =>
  title.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "my-book";
