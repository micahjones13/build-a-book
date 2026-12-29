"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Reloads the page's data every few seconds while drawings are in progress. */
export function RefreshWhile({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => { if (!document.hidden) router.refresh(); }, 4000);
    return () => clearInterval(timer);
  }, [active, router]);
  return null;
}
