import "server-only";
import nodemailer from "nodemailer";
import { env } from "./env";

const transport = nodemailer.createTransport(env.SMTP_URL);

export async function sendEmail(to: string, subject: string, text: string) {
  await transport.sendMail({ from: env.EMAIL_FROM, to, subject, text });
}
