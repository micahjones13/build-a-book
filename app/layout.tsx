import type { Metadata } from "next";
import { Fredoka, Nunito } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const heading = Fredoka({ variable: "--font-heading", subsets: ["latin"] });
const body = Nunito({ variable: "--font-body", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Build-a-Book", template: "%s | Build-a-Book" },
  description: "Turn photos of your child and their favorite toys into an illustrated storybook.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${heading.variable} ${body.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <header className="border-b-3 border-ink bg-yellow">
          <nav className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3">
            <Link href="/" className="font-display text-2xl font-bold">Build-a-Book</Link>
            <Link href="/library" className="font-semibold underline underline-offset-4">My books</Link>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-12">{children}</main>
      </body>
    </html>
  );
}
