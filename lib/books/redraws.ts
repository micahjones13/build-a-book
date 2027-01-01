/** How many more times this book's pictures can be drawn again. */
export const redrawsLeft = (book: { redraws: number; redrawsAllowed: number }) => Math.max(0, book.redrawsAllowed - book.redraws);
