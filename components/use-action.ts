"use client";

import { useState, useTransition } from "react";
import type { Result } from "@/app/(app)/create/actions";

/** Runs a server action while tracking whether it is busy and how it failed. */
export function useAction() {
  const [busy, start] = useTransition();
  const [error, setError] = useState("");

  function run(action: () => Promise<Result>, onSuccess?: () => void) {
    setError("");
    start(async () => {
      try {
        const result = await action();
        if (result?.error) setError(result.error);
        else onSuccess?.();
      } catch (cause) {
        // Next.js signals a redirect by throwing; let it through.
        if (cause && typeof cause === "object" && "digest" in cause && String(cause.digest).startsWith("NEXT_")) throw cause;
        setError("We couldn't reach the server. Check your connection and try again.");
      }
    });
  }
  return { busy, error, setError, run };
}
