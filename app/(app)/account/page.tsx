import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DeleteAccount } from "@/components/password-forms";
import { PHOTO_DAYS } from "@/lib/books/retention";
import { hasOpenOrders } from "@/lib/orders/orders";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Account" };

export default function AccountPage() {
  return (
    <div className="max-w-2xl">
      <h1 className="text-4xl font-bold">Account</h1>
      <Suspense fallback={<p className="mt-4">Loading…</p>}><Details /></Suspense>
      <section className="toy-box mt-8 p-6">
        <h2 className="text-2xl font-semibold">Your photos</h2>
        <p className="mt-2">Original photos are deleted {PHOTO_DAYS} days after you upload them. Deleting a book deletes its photos and pictures right away.</p>
      </section>
      <section className="toy-box mt-8 p-6">
        <h2 className="text-2xl font-semibold">Delete your account</h2>
        <p className="mt-2">This permanently removes your account, books, photos and pictures. We&rsquo;ll email you a link to confirm.</p>
        <Suspense fallback={<p className="mt-4">Loading…</p>}><Deletion /></Suspense>
      </section>
    </div>
  );
}

async function Deletion() {
  const { id } = await requireUser();
  return (await hasOpenOrders(id)) ? <p className="mt-4 font-semibold">You have an order in progress. You can delete your account once it ships, or after a refund.</p> : <DeleteAccount />;
}

async function Details() {
  const { name, email } = await requireUser();
  return <p className="mt-4 text-lg">Signed in as {name} ({email}). <Link href="/forgot-password" className="font-semibold text-blue underline">Change password</Link></p>;
}
