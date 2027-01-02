import "server-only";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { deleteAllFiles } from "./books/commands";
import { ADULT_CONSENT } from "./consent";
import { confirmAdult } from "./consent-records";
import { removeOrders } from "./orders/orders";
import { sendEmail } from "./email";
import { env } from "./env";

export const googleEnabled = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

export const auth = betterAuth({
  baseURL: env.APP_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 10,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail(
        user.email,
        "Reset your Build-a-Book password",
        `Hi ${user.name},\n\nOpen this link to choose a new password:\n\n${url}\n\nIf you didn't ask for this, you can ignore this message.`,
      );
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail(
        user.email,
        "Confirm your email for Build-a-Book",
        `Hi ${user.name},\n\nOpen this link to confirm your email and start your first book:\n\n${url}\n\nIf you didn't sign up, you can ignore this message.`,
      );
    },
  },
  user: {
    deleteUser: {
      enabled: true,
      sendDeleteAccountVerification: async ({ user, url }) => {
        await sendEmail(
          user.email,
          "Confirm deleting your Build-a-Book account",
          `Hi ${user.name},\n\nOpen this link, in the browser you're signed in with, to permanently delete your account, books and photos:\n\n${url}\n\nIf you didn't ask for this, ignore this message and nothing will be deleted.`,
        );
      },
      // The database removes the rows; files need removing by hand, and first,
      // so a failure here leaves the account in place to try again.
      beforeDelete: async (user) => {
        await removeOrders(user.id);
        await deleteAllFiles(user.id);
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        // Google sign-ups skip our form, so they are asked before their first book.
        before: async (_, context) => {
          if (context?.path === "/sign-up/email" && context.body?.adult !== ADULT_CONSENT) {
            throw new APIError("BAD_REQUEST", { message: "Please tick the box to confirm that you're 18 or older." });
          }
        },
        after: async ({ id }, context) => {
          if (context?.path === "/sign-up/email") await confirmAdult(id, context.body?.adult);
        },
      },
    },
  },
  socialProviders: googleEnabled
    ? { google: { clientId: env.GOOGLE_CLIENT_ID!, clientSecret: env.GOOGLE_CLIENT_SECRET! } }
    : {},
  rateLimit: { storage: "database" },
  plugins: [nextCookies()], // must stay last
});
