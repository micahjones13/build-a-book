/** The one book we print: 8.5 x 8.5" premium color hardcover, matte cover. */
export const BOOK_FORMAT = {
  podPackageId: "0850X0850.FC.PRE.CW.080CW444.MXX",
  pageCount: 24, // Lulu's minimum for this product
  trimInches: 8.5,
  bleedInches: 0.125,
  safetyInches: 0.5,
} as const;

/** Smallest multiple of 16 that covers the 8.75" bleed page at 300 ppi. */
export const PRINT_PIXELS = 2640;

const POINTS = 72;
export const TRIM = BOOK_FORMAT.trimInches * POINTS;
export const BLEED = BOOK_FORMAT.bleedInches * POINTS;
export const SAFETY = BOOK_FORMAT.safetyInches * POINTS;

/**
 * The cover is one sheet, back + spine + front, with extra on every edge to
 * fold around the boards. The spine is too thin to print on. `npm run try:lulu`
 * compares this size with Lulu's own answer.
 */
const WRAP = 0.875 * POINTS;
const SPINE = 0.25 * POINTS;
export const COVER = {
  width: 2 * (WRAP + TRIM) + SPINE,
  height: 2 * WRAP + TRIM,
  top: WRAP,
  backLeft: WRAP,
  frontLeft: WRAP + TRIM + SPINE,
  /** Lulu asks for more room here than inside, because of the fold. */
  safety: 0.75 * POINTS,
} as const;
