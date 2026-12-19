import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/auth";
import { readDB } from "@/lib/db";
import { courseById } from "@/lib/queries";
import { formatDate } from "@/lib/dates";
import { EmptyState, PageHeader } from "@/components/ui";
import { Icon } from "@/components/Icon";

export const metadata: Metadata = {
  title: "Enrolled students",
  description: "The students registered for a course you teach.",
};

/** Teacher: the name list of students enrolled in one of their courses. */
export default async function CourseStudentsPage({
  params, searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { id } = await params;
  const { q = "" } = await searchParams;
  const user = await requireTeacher();
  const db = await readDB();
  const course = courseById(db, id);
  if (!course || course.teacherId !== user.id) notFound();

  const enrolments = db.enrollments.filter((e) => e.courseId === id);
  const all = enrolments
    .map((e) => ({ e, s: db.users.find((u) => u.id === e.userId && u.role === "student") }))
    .filter((x): x is { e: typeof x.e; s: NonNullable<typeof x.s> } => !!x.s)
    .sort((a, b) => a.s.name.localeCompare(b.s.name));
  const query = q.trim().toLowerCase();
  const rows = all.filter(({ s }) => !query || s.name.toLowerCase().includes(query) || s.email.includes(query));
  const batches = [...new Set(all.map(({ s }) => s.batch))].sort();

  return (
    <div className="stack" style={{ gap: 24 }}>
      <div>
        <Link href="/courses" className="small row" style={{ gap: 4, display: "inline-flex" }}>
          <Icon name="chevronLeft" size={16} /> My Courses
        </Link>
      </div>
      <PageHeader
        title={`${course.code} · ${course.title}`}
        description={`Semester ${course.semester} · ${course.credits} credits · ${all.length} student${all.length === 1 ? "" : "s"} enrolled${batches.length ? ` (batch ${batches.join(", ")})` : ""}`}
        actions={all.length > 0 ? (
          <a href={`/courses/${id}/students.csv`} className="btn btn-secondary" download>
            <Icon name="doc" size={18} /> Download list (CSV)
          </a>
        ) : undefined}
      />

      <section className="card" aria-labelledby="roster-title">
        <div className="card-header">
          <h2 id="roster-title">Enrolled students</h2>
          <form className="row" style={{ gap: 8, flexWrap: "nowrap" }} role="search">
            <label htmlFor="roster-q" className="sr-only">Search students</label>
            <input id="roster-q" name="q" className="input" defaultValue={q} placeholder="Search name or email" />
            <button type="submit" className="btn btn-secondary btn-sm">Search</button>
          </form>
        </div>
        {rows.length === 0 ? (
          <EmptyState icon="users" title={all.length ? "No students match" : "No students enrolled yet"}>
            <p>{all.length ? "Try a different search." : "Students appear here once they register for this course."}</p>
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col" className="num">#</th><th scope="col">Name</th><th scope="col">Email</th>
                  <th scope="col">Phone</th><th scope="col">Batch</th><th scope="col">Registered</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ e, s }, i) => (
                  <tr key={s.id}>
                    <td className="num muted">{i + 1}</td>
                    <td><strong>{s.name}</strong></td>
                    <td className="small"><a href={`mailto:${s.email}`}>{s.email}</a></td>
                    <td className="small">{s.phone || "—"}</td>
                    <td className="small">{s.batch}</td>
                    <td className="small muted">{formatDate(e.enrolledAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
