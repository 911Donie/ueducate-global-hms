import Link from "next/link";
import { redirect } from "next/navigation";
import { Brand } from "@/components/Brand";
import { Icon } from "@/components/Icon";
import { PageTransition } from "@/components/PageTransition";
import { getCurrentUser } from "@/lib/auth";
import { INSTITUTE } from "@/lib/constants";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getCurrentUser()) redirect("/dashboard");

  return (
    <PageTransition>
    <div className="auth">
      <aside className="auth-aside" aria-label="About HM Campus">
        <Brand transitionTypes={["nav-back"]} />
        <div>
          <h2>Learn the craft of hospitality, one well-organised day at a time.</h2>
          <p>One login for students, teachers and the campus admin, built around how hotel management courses actually run.</p>
          <ul>
            <li><Icon name="check" size={18} /> Assessments appear on your calendar automatically</li>
            <li><Icon name="check" size={18} /> Instant quiz marks and officially published exam results</li>
            <li><Icon name="check" size={18} /> Course resources from your faculty in one place</li>
          </ul>
        </div>
      </aside>
      <main id="main" className="auth-main">
        <Link href="/" transitionTypes={["nav-back"]} className="auth-back">
          <Icon name="chevronLeft" size={18} /> Back to {INSTITUTE.name} home
        </Link>
        {children}
      </main>
    </div>
    </PageTransition>
  );
}
