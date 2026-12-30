import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-5xl px-5 py-20">
      <h1 className="text-4xl font-bold">This page fell behind the shelf</h1>
      <p className="mt-3 text-lg">We couldn&rsquo;t find what you were looking for.</p>
      <Link href="/" className="btn mt-6">Back to the front</Link>
    </div>
  );
}
