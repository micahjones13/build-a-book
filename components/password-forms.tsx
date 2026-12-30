"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { ErrorText, fieldClass } from "./ui";
import { useAction } from "./use-action";

export function ForgotPasswordForm() {
  const { busy, error, run } = useAction();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  if (sent) return <p role="status" className="mt-4">If there&rsquo;s an account for <strong>{email}</strong>, we&rsquo;ve sent a link to choose a new password.</p>;
  return (
    <form className="mt-6 space-y-4" onSubmit={(e) => {
      e.preventDefault();
      run(async () => ({ error: (await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" })).error?.message }), () => setSent(true));
    }}>
      <label className="block font-semibold">Email<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={fieldClass} /></label>
      <ErrorText>{error}</ErrorText>
      <button className="btn w-full" disabled={busy}>{busy ? "Sending…" : "Send the link"}</button>
    </form>
  );
}

export function ResetPasswordForm() {
  const token = useSearchParams().get("token");
  const router = useRouter();
  const { busy, error, run } = useAction();
  const [password, setPassword] = useState("");
  if (!token) return <p className="mt-4">This link has expired or was already used. <Link href="/forgot-password" className="font-semibold text-blue underline">Get a new one</Link></p>;
  return (
    <form className="mt-6 space-y-4" onSubmit={(e) => {
      e.preventDefault();
      run(async () => ({ error: (await authClient.resetPassword({ newPassword: password, token })).error?.message }), () => router.push("/sign-in"));
    }}>
      <label className="block font-semibold">New password (at least 10 characters)<input type="password" required minLength={10} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={fieldClass} /></label>
      <ErrorText>{error}</ErrorText>
      <button className="btn w-full" disabled={busy}>{busy ? "Saving…" : "Save new password"}</button>
    </form>
  );
}

export function DeleteAccount() {
  const { busy, error, run } = useAction();
  const [sent, setSent] = useState(false);
  if (sent) return <p role="status" className="mt-4 font-semibold">Check your email. Your account is deleted when you open the link we sent.</p>;
  return (
    <>
      <button type="button" className="btn mt-4" disabled={busy}
        onClick={() => run(async () => ({ error: (await authClient.deleteUser({ callbackURL: "/" })).error?.message }), () => setSent(true))}>
        {busy ? "Sending…" : "Delete my account"}
      </button>
      <ErrorText>{error}</ErrorText>
    </>
  );
}
