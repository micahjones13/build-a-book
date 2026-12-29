import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import sharp from "sharp";
import { beforeAll, expect, test } from "vitest";
import { renderPdf, type PrintBook, type PrintFile } from "@/lib/print/documents";
import { BLEED, BOOK_FORMAT, COVER, SAFETY, TRIM } from "@/lib/print/format";
import { fitText, headingFont, unprintable } from "@/lib/print/text";

let book: PrintBook;
beforeAll(async () => {
  const picture = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#2b7a4b" } }).jpeg().toBuffer();
  book = {
    title: "Bun and the Moon", dedication: "For Zoë", names: ["Bun", "Zoë"], cover: picture,
    scenes: Array.from({ length: 10 }, (_, i) => ({ text: `Scene ${i + 1} begins.`, picture })),
  };
});

async function read(file: PrintFile, input = book) {
  const bytes = await renderPdf(file, input);
  const pdf = await getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise;
  const pages = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const [, , width, height] = page.view;
    const items = (await page.getTextContent()).items.filter((i) => "str" in i).filter((i) => i.str.trim());
    pages.push({
      width, height, words: items.map((i) => i.str).join(" "),
      boxes: items.map((i) => ({ left: i.transform[4], right: i.transform[4] + i.width, bottom: i.transform[5], top: i.transform[5] + i.height })),
    });
  }
  return { bytes, pages };
}

test("the inside has 24 bleed-size pages with words facing their picture", async () => {
  const { pages } = await read("interior");
  expect(pages).toHaveLength(BOOK_FORMAT.pageCount);
  for (const page of pages) expect([page.width, page.height]).toEqual([630, 630]); // 8.75 inches
  expect(pages[0].words).toContain("Bun and the Moon");
  expect(pages[2].words).toContain("For Zoë");
  for (let i = 0; i < 10; i++) {
    // Even pages are on the left, and their picture is the next page, on the right.
    expect(pages[3 + 2 * i].words).toBe(`Scene ${i + 1} begins.`);
    expect(pages[4 + 2 * i].words).toBe("");
  }
});

test("the longest text allowed stays clear of the trim and never adds a page", async () => {
  const long = {
    ...book,
    title: "Wonderful ".repeat(8).trim(), dedication: "W".repeat(200), names: Array(4).fill("Wilhelmina Bartholomew-Whitwor"),
    scenes: book.scenes.map((s, i) => ({ ...s, text: [("Marmalade mooed. ".repeat(40)).slice(0, 600), "W".repeat(600), "A\n".repeat(20)][i % 3] })),
  };
  const { pages } = await read("interior", long);
  expect(pages).toHaveLength(BOOK_FORMAT.pageCount);
  const edge = BLEED + SAFETY;
  for (const [n, { boxes, width, height }] of pages.entries()) {
    for (const box of boxes) {
      const inside = box.left >= edge - 1 && box.right <= width - edge + 1 && box.bottom >= edge - 1 && box.top <= height - edge + 1;
      expect(inside, `page ${n + 1}: ${JSON.stringify(box)}`).toBe(true);
    }
  }
  // Words sit in a box 464 wide that hides anything outside it.
  for (let i = 3; i < 23; i += 2) for (const box of pages[i].boxes) {
    expect(box.left).toBeGreaterThanOrEqual((630 - 464) / 2);
    expect(box.right).toBeLessThanOrEqual((630 + 464) / 2);
  }
  // Every word is still there: none were cut off to make it fit.
  expect(pages[3].words.match(/mooed/g)).toHaveLength(35);
});

test("the cover is one sheet, with text only on the front and back boards", async () => {
  const { pages } = await read("cover", { ...book, title: "Wonderful ".repeat(8).trim() });
  expect(pages).toHaveLength(1);
  expect([pages[0].width, pages[0].height]).toEqual([COVER.width, COVER.height]);
  expect(pages[0].boxes.length).toBeGreaterThan(2);
  for (const box of pages[0].boxes) {
    const on = (left: number) => box.left >= left + COVER.safety - 1 && box.right <= left + TRIM - COVER.safety + 1;
    expect(on(COVER.backLeft) || on(COVER.frontLeft), JSON.stringify(box)).toBe(true);
  }
});

test("every font is inside the file", async () => {
  for (const file of ["book", "interior", "cover"] as const) {
    const raw = (await read(file, { ...book, dedication: "For Zoë\n\nwith love" })).bytes.toString("latin1");
    // The PDF library always declares Helvetica. That is harmless while no page uses it.
    const unused = /(\d+) 0 obj\n<<\n\/Type \/Font\n\/BaseFont \/Helvetica/.exec(raw)?.[1];
    if (unused) expect(raw).not.toMatch(new RegExp(`\\b${unused} 0 R`));
    const fonts = raw.match(/\/Type \/FontDescriptor/g) ?? [];
    expect(fonts.length).toBeGreaterThan(0);
    expect(raw.match(/\/FontFile\d?/g)).toHaveLength(fonts.length);
    expect(raw.match(/\/Subtype \/Type1\b/g) ?? []).toHaveLength(unused ? 1 : 0);
  }
});

test("the reading copy starts with the cover and has no bleed", async () => {
  const { pages } = await read("book", { ...book, dedication: null });
  expect(pages).toHaveLength(25);
  expect(pages[0].width).toBe(612);
  expect(pages[3].words).toContain("This book belongs to");
});

test("knows which characters it can print", () => {
  expect(unprintable("Zoë, Gergő & Ağan said “hi”…\nłódź")).toEqual([]);
  expect(unprintable("e\u0301")).toEqual([]); // an accent typed separately
  expect(unprintable("Hi 😀 中")).toEqual(["😀", "中"]);
  expect(headingFont("Bun")).toBe("Fredoka");
  expect(headingFont("Gergő")).toBe("NunitoBold");
  expect(fitText("Hi", "Nunito", { width: 400, height: 400 }, 26).size).toBe(26);
  expect(fitText("word ".repeat(400), "Nunito", { width: 400, height: 400 }, 26).size).toBeLessThan(15);
});
