import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found",
  description: "The page you are looking for does not exist on HM Campus.",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <main id="main" className="auth-main" style={{ minHeight: "100vh" }}>
      <div className="card card-pad" style={{ maxWidth: 440, textAlign: "center" }}>
        <h1 style={{ fontSize: 26, marginBottom: 8 }}>Page not found</h1>
        <p className="muted" style={{ marginBottom: 20 }}>The page you were looking for has moved or never existed.</p>
        <Link href="/" className="btn btn-primary">Go to the home page</Link>
      </div>
    </main>
  );
}
