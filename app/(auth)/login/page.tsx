import type { Metadata } from "next";
import { Brand } from "@/components/Brand";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to HM Campus to see your hotel management courses, assessments, results and calendar.",
  alternates: { canonical: "/login" },
};

export default function LoginPage() {
  return (
    <div className="auth-card narrow">
      <Brand className="mobile-brand" transitionTypes={["nav-back"]} />
      <h1>Welcome back</h1>
      <p className="muted" style={{ marginBottom: 24 }}>
        Admins, teachers and students all log in here. New accounts are created by the campus admin.
      </p>
      <LoginForm />
      <p className="muted small" style={{ marginTop: 24, textAlign: "center" }}>
        No account yet? Ask your campus admin to create one for you.
      </p>
    </div>
  );
}
