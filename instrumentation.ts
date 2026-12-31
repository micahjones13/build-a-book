import type { Instrumentation } from "next";

/** Errors that reach Next.js itself, such as a page that failed to load. */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, { routePath }) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { report } = await import("@/lib/report");
  await report("A page or request failed", error, routePath);
};
