import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/Brand";
import { ResetForm } from "./ResetForm";

export const metadata: Metadata = {
  title: "Forgot password",
  description: "Reset your HM Campus password by confirming the email, date of birth and phone number on your account.",
  alternates: { canonical: "/forgot-password" },
};

export default function ForgotPasswordPage() {
  return (
    <div className="auth-card narrow">
      <Brand className="mobile-brand" transitionTypes={["nav-back"]} />
      <h1>Reset your password</h1>
      <p className="muted" style={{ marginBottom: 24 }}>
        Confirm the date of birth and phone number on your account, then choose a new password.
        If your admin did not record these, ask the admin to reset your password instead.
      </p>
      <ResetForm />
      <p className="muted" style={{ marginTop: 24, textAlign: "center" }}>
        Remembered it? <Link href="/login">Back to log in</Link>
      </p>
    </div>
  );
}
