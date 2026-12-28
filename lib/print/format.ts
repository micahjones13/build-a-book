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
