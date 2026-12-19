import { Sidebar } from "@/components/Sidebar";
import { requireUser } from "@/lib/auth";
import { readDB } from "@/lib/db";
import { assessmentsForUser, statusFor, submissionFor } from "@/lib/queries";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const db = await readDB();

  // Sidebar badges: open work for students, ungraded submissions for teachers,
  // results waiting to be published for the admin.
  const assessments = user.role === "admin" ? [] : assessmentsForUser(db, user);
  const pendingCount =
    user.role === "admin"
      ? db.results.filter((r) => r.status === "pending").length
      : user.role === "student"
        ? assessments.filter((a) => statusFor(a, submissionFor(db, a.id, user.id)) === "upcoming").length
        : db.submissions.filter((s) => s.score === null && assessments.some((a) => a.id === s.assessmentId)).length;

  return (
    <div className="shell">
      <Sidebar name={user.name} role={user.role} batch={user.batch} pendingCount={pendingCount} />
      <main id="main" className="main">
        <div className="main-inner">{children}</div>
      </main>
    </div>
  );
}
