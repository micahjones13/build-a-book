import { readFileSync } from "node:fs";
import path from "node:path";
import { create, type Font } from "fontkit";

const folder = path.join(process.cwd(), "assets/fonts");
export const FONT_FILES = {
  Nunito: path.join(folder, "Nunito-400.ttf"),
  NunitoBold: path.join(folder, "Nunito-700.ttf"),
  Fredoka: path.join(folder, "Fredoka-600.ttf"),
};
export type FontName = keyof typeof FONT_FILES;

const opened = new Map<FontName, Font>();
function font(name: FontName) {
  let found = opened.get(name);
  if (!found) opened.set(name, (found = create(readFileSync(/* turbopackIgnore: true */ FONT_FILES[name])) as Font));
  return found;
}

/** Accents typed as separate marks become single characters, which the fonts have. */
export const clean = (text: string) => text.normalize("NFC").replace(/\r\n?/g, "\n");

function missing(text: string, name: FontName) {
  return [...new Set(clean(text).replace(/\s/g, ""))].filter((c) => !font(name).hasGlyphForCodePoint(c.codePointAt(0)!));
}

/** Characters we have no way to print, such as emoji. */
export const unprintable = (text: string) => missing(text, "Nunito");

/** The rounded display font has fewer accented letters, so some titles use the body font. */
export const headingFont = (text: string): FontName => (missing(text, "Fredoka").length ? "NunitoBold" : "Fredoka");

export const LINE_HEIGHT = 1.4;

/** How many lines the text takes, or Infinity if a word is wider than the line. Widths are in ems. */
function countLines(paragraphs: number[][], space: number, width: number) {
  let lines = 0;
  for (const words of paragraphs) {
    lines++;
    let used = 0;
    for (const word of words) {
      if (word > width) return Infinity;
      if (used > 0 && used + space + word > width) { lines++; used = word; }
      else used += (used > 0 ? space : 0) + word;
    }
  }
  return lines;
}

/**
 * The largest size, up to `max`, at which the text fits the box, and the
 * narrowest width that keeps the same number of lines, which evens them out.
 */
export function fitText(text: string, name: FontName, box: { width: number; height: number }, max: number, min = 9) {
  const { unitsPerEm } = font(name);
  const measure = (s: string) => font(name).layout(s).advanceWidth / unitsPerEm;
  const space = measure(" ");
  const paragraphs = clean(text).split("\n").map((p) => p.split(/\s+/).filter(Boolean).map(measure));
  // A little spare, since the PDF library breaks lines slightly differently.
  const lines = (width: number, size: number) => countLines(paragraphs, space, (width * 0.96) / size);

  for (let size = max; size > min; size--) {
    const needed = lines(box.width, size);
    if (needed * size * LINE_HEIGHT > box.height) continue;
    let width = box.width;
    while (lines(width - 4, size) === needed) width -= 4;
    return { size, width };
  }
  return { size: min, width: box.width };
}
