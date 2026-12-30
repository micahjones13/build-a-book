import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/password-forms";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return <><h1 className="text-3xl font-bold">Reset your password</h1><ForgotPasswordForm /></>;
}
