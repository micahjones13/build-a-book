import type { Metadata } from "next";
import { Fredoka, Nunito } from "next/font/google";
import Link from "next/link";
import { env } from "@/lib/env";
import "./globals.css";

const heading = Fredoka({ variable: "--font-heading", subsets: ["latin"] });
const body = Nunito({ variable: "--font-body", subsets: ["latin"] });

const REPO = "https://github.com/micahjones13/build-a-book";

export const metadata: Metadata = {
  metadataBase: new URL(env.APP_URL),
  title: { default: "Build-a-Book", template: "%s | Build-a-Book" },
  description: "Turn photos of your child and their favorite toys into an illustrated storybook.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${heading.variable} ${body.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <header className="border-b-3 border-ink bg-yellow">
          <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-5 py-3">
            <Link href="/" className="font-display text-2xl font-bold">Build-a-Book</Link>
            <div className="flex gap-6 font-semibold">
              <Link href="/sample" className="underline underline-offset-4">Sample book</Link>
              <Link href="/library" className="underline underline-offset-4">My books</Link>
            </div>
          </nav>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="bg-ink text-cream">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 py-8">
            <p>A portfolio project by Micah Jones. Orders are a demo: nothing is charged or shipped.</p>
            <div className="flex gap-6 font-semibold">
              <Link href="/privacy" className="underline underline-offset-4">Privacy</Link>
              <a href={REPO} className="underline underline-offset-4">Code on GitHub</a>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
