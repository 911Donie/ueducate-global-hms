import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { readDB } from "@/lib/db";
import { coursesForUser, studentsInCourse, userName } from "@/lib/queries";
import { daysUntil, relativeDue } from "@/lib/dates";
import { EmptyState, PageHeader, TypeBadge } from "@/components/ui";
import { Icon } from "@/components/Icon";

export const metadata: Metadata = {
  title: "My Courses",
  description: "The hotel management courses you are registered for or teach, with upcoming work and resources.",
  alternates: { canonical: "/courses" },
};

export default async function CoursesPage() {
  const user = await requireMember();
  const db = await readDB();
  const courses = coursesForUser(db, user).sort((a, b) => a.semester - b.semester || a.code.localeCompare(b.code));
  const isStudent = user.role === "student";

  return (
    <>
      <PageHeader
        title="My Courses"
        description={isStudent ? "Courses you are registered for this programme." : "Courses the admin has assigned you to teach."}
        actions={isStudent ? <Link href="/registration" className="btn btn-secondary"><Icon name="register" size={18} /> Course registration</Link> : undefined}
      />

      {courses.length === 0 ? (
        <div className="card">
          <EmptyState icon="book" title={isStudent ? "You have not registered for any courses" : "You are not teaching any courses yet"}>
            <p>{isStudent ? "Pick your courses in Course Registration." : "The admin assigns courses to teachers. Your courses appear here once assigned."}</p>
            {isStudent && <Link href="/registration" className="btn btn-primary">Go to course registration</Link>}
          </EmptyState>
        </div>
      ) : (
        <div className="grid-3">
          {courses.map((c) => {
            const next = db.assessments
              .filter((a) => a.courseId === c.id && daysUntil(a.dueDate) >= 0)
              .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
            const resources = db.resources.filter((r) => r.courseId === c.id).length;
            return (
              <article className="card course-card" key={c.id}>
                <div className="row between">
                  <span className="course-code">{c.code}</span>
                  <span className="badge">Sem {c.semester}</span>
                </div>
                <h2 style={{ fontSize: 17 }}>{c.title}</h2>
                <p className="desc">{c.description}</p>
                <div className="course-meta">
                  <span className="badge">{c.credits} credits</span>
                  {isStudent ? (
                    <span className="badge badge-primary">{userName(db, c.teacherId)}</span>
                  ) : (
                    <Link href={`/courses/${c.id}/students`} className="badge badge-primary">{studentsInCourse(db, c.id).length} students</Link>
                  )}
                  <span className="badge">{resources} resources</span>
                </div>
                <div className="small" style={{ minHeight: 24 }}>
                  {next ? (
                    <span className="row" style={{ gap: 8 }}>
                      <TypeBadge type={next.type} />
                      <Link href={`/assessments/${next.id}`}>{next.title}</Link>
                      <span className="muted">· {relativeDue(next.dueDate)}</span>
                    </span>
                  ) : (
                    <span className="muted">No upcoming assessments</span>
                  )}
                </div>
                <div className="course-actions">
                  <Link href={`/assessments?course=${c.id}`} className="btn btn-secondary btn-sm">Assessments</Link>
                  <Link href={`/resources?course=${c.id}`} className="btn btn-secondary btn-sm">Resources</Link>
                  {isStudent ? (
                    <Link href={`/results?course=${c.id}`} className="btn btn-ghost btn-sm">Results</Link>
                  ) : (
                    <Link href={`/courses/${c.id}/students`} className="btn btn-primary btn-sm">
                      <Icon name="users" size={16} /> Students
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
