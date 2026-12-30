"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="mx-auto max-w-5xl px-5 py-20">
      <h1 className="text-4xl font-bold">Something went wrong</h1>
      <p className="mt-3 text-lg">It&rsquo;s our fault, not yours. Your books are safe.</p>
      <button type="button" className="btn mt-6" onClick={reset}>Try again</button>
    </div>
  );
}
