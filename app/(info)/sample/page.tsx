import type { Metadata } from "next";
import Link from "next/link";
import { BookView } from "@/components/book-view";
import { SAMPLE, samplePicture } from "@/lib/sample";

export const metadata: Metadata = { title: "Sample book", description: `Read "${SAMPLE.title}", a book made with Build-a-Book.` };

const pages = [{ text: "" }, ...SAMPLE.pages].map(({ text }, i) => ({ text, url: samplePicture(i) }));

export default function SamplePage() {
  return (
    <>
      <h1 className="text-4xl font-bold">Read a sample book</h1>
      <p className="mt-2 mb-8 max-w-2xl text-lg">Nora and Pickle are made up. AI wrote their story and drew every page, using the same drawing steps your book would go through.</p>
      <BookView title={SAMPLE.title} dedication={SAMPLE.dedication} pages={pages} />
      <p className="mt-12 text-center"><Link href="/sign-up" className="btn">Start your own</Link></p>
    </>
  );
}
