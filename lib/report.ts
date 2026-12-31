import "server-only";
import { announceProblem } from "@/inngest/client";
import { sendEmail } from "./email";
import { env } from "./env";

/**
 * Logs a problem and tells the site's owner. The email says only what kind of
 * problem it was and which record: error messages can quote an address or a
 * child's name, so those stay in the log.
 */
export async function report(what: string, error?: unknown, id?: string) {
  console.error(what, id ?? "", error ?? "");
  try {
    await announceProblem(what, id);
  } catch (cause) {
    console.error("Could not send an alert", cause);
  }
}

export async function emailOwner(what: string, id?: string) {
  if (!env.ALERT_EMAIL) return;
  await sendEmail(env.ALERT_EMAIL, `Build-a-Book: ${what}`,
    `${what}.\n\n${id ? `Record: ${id}\n` : ""}Site: ${env.APP_URL}\n\nThe details are in the hosting logs. You'll get at most one email an hour about each kind of problem.`);
}
