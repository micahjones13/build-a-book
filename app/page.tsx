import Link from "next/link";

const steps = [
  ["Add your cast", "Upload photos of your child, a favorite toy, or the family pet, and give each one a name."],
  ["Read the story first", "AI writes a story around them. Change any page until it sounds right."],
  ["See it illustrated", "AI draws each page in a storybook style, with your characters in it."],
];

export default function Home() {
  return (
    <>
      <section className="max-w-2xl">
        <h1 className="text-5xl font-bold leading-tight text-balance">A storybook starring your kid and their favorite toy</h1>
        <p className="mt-5 text-xl">Upload a few photos, pick a theme, and get an illustrated children&rsquo;s book you can review and edit.</p>
        <Link href="/sign-up" className="btn mt-8">Start a book</Link>
      </section>
      <section className="mt-16">
        <h2 className="text-3xl font-semibold">How it works</h2>
        <ol className="mt-6 grid gap-6 md:grid-cols-3">
          {steps.map(([title, text]) => (
            <li key={title} className="toy-box p-6">
              <h3 className="text-xl font-semibold">{title}</h3>
              <p className="mt-2">{text}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
