import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { THEMES } from "@/lib/books/options";
import { SAMPLE, samplePicture } from "@/lib/sample";

const picture = "aspect-square w-full rounded-3xl border-3 border-ink object-cover";
const sizes = "(min-width: 768px) 520px, 90vw";

const steps: { title: string; text: string; show: ReactNode }[] = [
  {
    title: "Add photos of the stars",
    text: "Your child, their favorite toy, the family pet. Up to four, each with a name. This is Pickle.",
    show: <Image src="/sample/photo-pickle.webp" alt="A photo of a green knitted toy dinosaur on a wooden floor" width={1000} height={1000} sizes={sizes} className={picture} />,
  },
  {
    title: "Pick a theme and read the story",
    text: "AI writes ten pages around your characters. Change any line yourself, or ask for a rewrite. Nothing is drawn until you like the words.",
    show: <blockquote className="grid aspect-square place-items-center rounded-3xl border-3 border-ink bg-paper p-8 text-center text-xl leading-relaxed whitespace-pre-line text-balance md:text-2xl">{SAMPLE.pages[2].text}</blockquote>,
  },
  {
    title: "Meet your characters",
    text: "Each photo becomes a storybook drawing. If it doesn’t look right, say what to fix and we’ll draw it again.",
    show: <Image src="/sample/sheet-pickle.webp" alt="Pickle redrawn as a storybook character, from the front and the side" width={1000} height={1000} sizes={sizes} className={picture} />,
  },
  {
    title: "Turn the pages",
    text: "See the cover and first two pages free. Order the hardcover and we’ll draw the rest for you to check before it’s printed.",
    show: <Image src={samplePicture(8)} alt="Nora and Pickle floating over rooftops in a balloon made from a bedsheet" width={1000} height={1000} sizes={sizes} className={picture} />,
  },
];

const boxes = ["bg-blue text-white", "bg-red text-white", "bg-green text-white", "bg-paper"];

const answers = [
  ["Is it really made by AI?", "Yes. Claude writes the story and OpenAI’s image model draws the pictures. You check both, and you can change either."],
  ["What happens to our photos?", "They’re private to you, used only to draw your characters, and deleted after 30 days. The privacy page has the details."],
  ["Will a printed book arrive?", "Not yet. Ordering works from start to finish, but as a demo, so nothing is charged or shipped. Once the whole book is drawn, you can download it for real."],
  ["Can anyone make one?", "Anyone can read the sample. Making a book costs real money, so for now it needs a book code."],
];

export default function Home() {
  return (
    <>
      <section className="overflow-hidden bg-night text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-14 md:grid-cols-[1.05fr_1fr] md:py-20">
          <div>
            <h1 className="text-4xl leading-[1.05] font-bold text-balance sm:text-5xl lg:text-6xl">A storybook starring your kid and their favorite toy</h1>
            <p className="mt-5 max-w-lg text-xl">Upload a few photos and pick a theme. You get an illustrated children&rsquo;s book to read, change and download.</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4">
              <Link href="/sign-up" className="btn">Start a book</Link>
              <Link href="/sample" className="font-display text-lg font-semibold underline underline-offset-4">Read the sample</Link>
            </div>
          </div>
          <Link href="/sample" aria-label={`Read the sample book, ${SAMPLE.title}`} className="book mx-auto block w-full max-w-md md:max-w-none">
            <p className="px-6 py-4 text-center font-display text-2xl font-bold text-ink lg:text-3xl">{SAMPLE.title}</p>
            <Image src={samplePicture(0)} alt="" width={1000} height={1000} preload sizes={sizes} className="block aspect-square w-full object-cover" />
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 py-16 md:py-24">
        <h2 className="text-4xl font-bold">How a toy ends up in a book</h2>
        <ol className="mt-10 grid gap-x-10 gap-y-14 md:grid-cols-2">
          {steps.map(({ title, text, show }) => (
            <li key={title} className="flex flex-col">
              {show}
              <h3 className="mt-5 text-2xl font-semibold">{title}</h3>
              <p className="mt-1 text-lg">{text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-8 text-muted">Nora, Pickle and Pickle&rsquo;s photo are all made up for this sample.</p>
      </section>

      <section className="bg-yellow py-16">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-4xl font-bold">Choose an adventure off the shelf</h2>
          <ul className="mt-10 grid grid-cols-2 md:grid-cols-4">
            {Object.entries(THEMES).map(([key, { label, hint }], i) => (
              <li key={key} className="flex items-end border-b-[14px] border-shelf px-2 pt-8">
                <div className={`flex w-full flex-col justify-end rounded-t-xl border-3 border-b-0 border-ink p-4 md:p-5 ${boxes[(i + (i > 3 ? 1 : 0)) % 4]} ${["min-h-40", "min-h-48", "min-h-44"][i % 3]}`}>
                  <h3 className="text-xl leading-tight font-semibold md:text-2xl">{label}</h3>
                  <p className="mt-1">{hint}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 py-16 md:py-24">
        <h2 className="text-4xl font-bold">Good to know</h2>
        <dl className="mt-8 grid gap-x-10 gap-y-8 md:grid-cols-2">
          {answers.map(([question, answer]) => (
            <div key={question}>
              <dt className="font-display text-xl font-semibold">{question}</dt>
              <dd className="mt-1 text-lg">{answer}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-8"><Link href="/privacy" className="text-lg font-semibold text-blue underline">What happens to your photos</Link></p>
      </section>
    </>
  );
}
