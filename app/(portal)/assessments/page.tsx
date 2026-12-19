import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { readDB } from "@/lib/db";
import { assessmentsForUser, courseById, coursesForUser, statusFor, submissionFor } from "@/lib/queries";
import { daysUntil, formatDate, relativeDue, todayISO } from "@/lib/dates";
import { createAssessment, deleteAssessment } from "@/lib/actions/assessments";
import { SubmitButton } from "@/components/SubmitButton";
import { Icon } from "@/components/Icon";
import { DatePill, EmptyState, PageHeader, StatusBadge, TypeBadge } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { AssessmentFields } from "./AssessmentFields";
import type { Assessment } from "@/lib/types";

export const metadata: Metadata = {
  title: "Assessments & Quizzes",
  description: "Assignments, quizzes and exams for your hotel management courses, with due dates and status.",
  alternates: { canonical: "/assessments" },
};

const TYPE_NAME = { assignment: "assignment", quiz: "quiz", exam: "exam" } as const;

export default async function AssessmentsPage({ searchParams }: { searchParams: Promise<{ course?: string }> }) {
  const { course: courseFilter } = await searchParams;
  const user = await requireMember();
  const db = await readDB();
  const isStudent = user.role === "student";
  const courses = coursesForUser(db, user);
  const all = assessmentsForUser(db, user).filter((a) => !courseFilter || a.courseId === courseFilter);
  const upcoming = all.filter((a) => daysUntil(a.dueDate) >= 0);
  const past = all.filter((a) => daysUntil(a.dueDate) < 0).reverse();

  const renderList = (items: Assessment[]) => (
    <ul className="list">
      {items.map((a) => {
        const c = courseById(db, a.courseId);
        const subs = db.submissions.filter((s) => s.assessmentId === a.id);
        return (
          <li className="list-item" key={a.id}>
            <DatePill iso={a.dueDate} />
            <div className="list-main">
              <Link href={`/assessments/${a.id}`} className="list-title">{a.title}</Link>
              <div className="list-sub">
                {c?.title} · {formatDate(a.dueDate)} · {relativeDue(a.dueDate)}
              </div>
            </div>
            <div className="row" style={{ gap: 6 }}>
              <TypeBadge type={a.type} />
              {isStudent ? (
                <StatusBadge status={statusFor(a, submissionFor(db, a.id, user.id))} />
              ) : (
                <>
                  {a.type !== "exam" && <span className="badge">{subs.length} submitted</span>}
                  <form action={deleteAssessment.bind(null, a.id, courseFilter ? `/assessments?course=${courseFilter}` : "/assessments")}>
                    <SubmitButton className="btn btn-ghost btn-sm" pendingText="Removing…"
                      confirmText={`Remove the ${TYPE_NAME[a.type]} “${a.title}”?${subs.length ? ` Its ${subs.length} submission${subs.length === 1 ? "" : "s"} will be deleted too.` : ""} Students will no longer see it.`}>
                      <Icon name="trash" size={16} /> Remove<span className="sr-only"> {a.title}</span>
                    </SubmitButton>
                  </form>
                </>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="stack" style={{ gap: 28 }}>
      <PageHeader
        title="Assessments & Quizzes"
        description={
          isStudent
            ? "Everything your teachers have issued. Quizzes are marked instantly; assignments are graded by your teacher."
            : "Issue assignments, quizzes and exams. Each one appears on your students' calendars on its date. Use Remove to take one down."
        }
        actions={!isStudent && courses.length > 0 ? <a href="#new" className="btn btn-primary">Issue new</a> : undefined}
      />

      {courses.length > 1 && (
        <nav className="chips" aria-label="Filter by course">
          <Link href="/assessments" className="chip" aria-current={!courseFilter ? "true" : undefined}>All courses</Link>
          {courses.map((c) => (
            <Link key={c.id} href={`/assessments?course=${c.id}`} className="chip" aria-current={courseFilter === c.id ? "true" : undefined}>
              {c.title}
            </Link>
          ))}
        </nav>
      )}

      <section className="card" aria-labelledby="up-title">
        <div className="card-header">
          <h2 id="up-title">Upcoming</h2>
          <span className="badge">{upcoming.length}</span>
        </div>
        {upcoming.length ? renderList(upcoming) : (
          <EmptyState icon="quiz" title="Nothing upcoming"><p>New assessments will appear here and on the calendar.</p></EmptyState>
        )}
      </section>

      {past.length > 0 && (
        <section className="card" aria-labelledby="past-title">
          <div className="card-header">
            <h2 id="past-title">Past</h2>
            <span className="badge">{past.length}</span>
          </div>
          {renderList(past)}
        </section>
      )}

      {!isStudent && (
        <section className="card" id="new" aria-labelledby="new-title" style={{ scrollMarginTop: 24 }}>
          <div className="card-header"><h2 id="new-title">Issue a new assessment</h2></div>
          <div className="card-body">
            {courses.length === 0 ? (
              <p className="muted">You have no courses yet. The admin assigns courses to teachers.</p>
            ) : (
              <ActionForm action={createAssessment} submitLabel="Issue assessment" pendingLabel="Issuing…">
                <AssessmentFields courses={courses.map((c) => ({ id: c.id, label: c.title }))} minDate={todayISO()} />
              </ActionForm>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
