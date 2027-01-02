"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { ADULT_CONSENT } from "@/lib/consent";
import { ConsentBox } from "./consent-box";
import { fieldClass as field } from "./ui";

export function AuthForm({ mode, google }: { mode: "sign-in" | "sign-up"; google: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const signingUp = mode === "sign-up";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    setBusy(true);
    setError("");
    try {
      const result = signingUp
        ? await authClient.signUp.email({ name: String(form.get("name")), email, password, callbackURL: "/library", ...{ adult: form.get("adult") } })
        : await authClient.signIn.email({ email, password, callbackURL: "/library" });
      if (result.error?.code === "EMAIL_NOT_VERIFIED" || (signingUp && !result.error)) setSentTo(email);
      else if (result.error) setError(result.error.message ?? "Something went wrong. Please try again.");
      else router.push("/library");
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <div role="status">
        <h1 className="text-3xl font-bold">Check your email</h1>
        <p className="mt-3">We sent a link to <strong>{sentTo}</strong>. Open it to confirm your address and start your book.</p>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-3xl font-bold">{signingUp ? "Create your account" : "Welcome back"}</h1>
      {signingUp && <p className="mt-2 text-muted">Accounts are for parents and other adults.</p>}
      {google && (
        <button type="button" className="mt-6 min-h-12 w-full cursor-pointer rounded-2xl border-3 border-ink bg-white font-semibold"
          onClick={() => authClient.signIn.social({ provider: "google", callbackURL: "/library" })}>
          Continue with Google
        </button>
      )}
      <form onSubmit={submit} className="mt-6 space-y-4">
        {signingUp && <label className="block font-semibold">Your name<input name="name" autoComplete="name" required className={field} /></label>}
        <label className="block font-semibold">Email<input name="email" type="email" autoComplete="email" required className={field} /></label>
        <label className="block font-semibold">Password{signingUp && " (at least 10 characters)"}
          <input name="password" type="password" required minLength={signingUp ? 10 : undefined}
            autoComplete={signingUp ? "new-password" : "current-password"} className={field} />
        </label>
        {signingUp && <ConsentBox name="adult" words={ADULT_CONSENT} />}
        {error && <p role="alert" className="font-semibold text-red">{error}</p>}
        <button className="btn w-full" disabled={busy}>{busy ? "One moment…" : signingUp ? "Create account" : "Sign in"}</button>
      </form>
      {!signingUp && <p className="mt-6"><Link className="font-semibold text-blue underline" href="/forgot-password">Forgot your password?</Link></p>}
      <p className="mt-6">
        {signingUp ? "Already have an account? " : "New here? "}
        <Link className="font-semibold text-blue underline" href={signingUp ? "/sign-in" : "/sign-up"}>{signingUp ? "Sign in" : "Create an account"}</Link>
      </p>
    </>
  );
}
