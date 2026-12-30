/** Passes Stripe's test-mode messages to the app on this computer. Started by `npm run dev`. */
import { spawn } from "node:child_process";

const { ORDER_MODE, STRIPE_SECRET_KEY, APP_URL } = process.env;
if (!STRIPE_SECRET_KEY || !["rehearsal", "sandbox"].includes(ORDER_MODE ?? "")) {
  console.log("Ordering is off, so there are no payments to listen for.");
  setInterval(() => {}, 2 ** 30); // `npm run dev` stops everything when any part exits
} else {
  const events = ["completed", "async_payment_succeeded", "async_payment_failed", "expired"].map((e) => `checkout.session.${e}`).join();
  // The key goes through the environment so it never shows in a process list.
  const child = spawn("node_modules/.bin/stripe", ["listen", "--events", events, "--forward-to", `${APP_URL}/api/webhooks/stripe`], {
    env: { ...process.env, STRIPE_API_KEY: STRIPE_SECRET_KEY },
    stdio: ["ignore", "inherit", "pipe"],
  });
  // The tool prints the signing secret when it starts. Keep it out of the log.
  child.stderr.on("data", (text) => process.stderr.write(String(text).replace(/whsec_\w+/g, "whsec_…")));
  child.on("exit", (code) => process.exit(code ?? 1));
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
}
