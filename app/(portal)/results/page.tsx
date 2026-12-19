import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { readDB } from "@/lib/db";
import { courseById, coursesForUser, letterGrade, pct, studentsInCourse, userName } from "@/lib/queries";
import { formatDate } from "@/lib/dates";
import { deleteResult, evaluateResult, publishResults, unpublishResult } from "@/lib/actions/results";
import { EmptyState, PageHeader, TypeBadge } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { Icon } from "@/components/Icon";
import type { DB, ExamResult } from "@/lib/types";

export const metadata: Metadata = {
  title: "Exam Results",
  description: "Exam marks, percentages and grades, plus quiz and assignment scores.",
  alternates: { canonical: "/results" },
};

export default async function ResultsPage({ searchParams }: { searchParams: Promise<{ course?: string }> }) {
  const { course: courseFilter } = await searchParams;
  const user = await requireUser();
  const db = await readDB();
  const courses = coursesForUser(db, user);
  const courseIds = new Set(courses.map((c) => c.id));

  /* ---------------- Admin ---------------- */
  if (user.role === "admin") {
    const filterCourse = courseFilter && courseById(db, courseFilter) ? courseFilter : "";
    const inScope = db.results.filter((r) => !filterCourse || r.courseId === filterCourse);
    const pending = inScope.filter((r) => r.status === "pending").sort((a, b) => a.evaluatedAt.localeCompare(b.evaluatedAt));
    const published = inScope
      .filter((r) => r.status === "published")
      .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
    const coursesWithResults = courses.filter((c) => db.results.some((r) => r.courseId === c.id));

    return (
      <div className="stack" style={{ gap: 28 }}>
        <PageHeader
          title="Publish Results"
          description="Teachers evaluate exams and enter marks. Results reach students only after you publish them."
        />

        {coursesWithResults.length > 1 && (
          <nav className="chips" aria-label="Filter by course">
            <Link href="/results" className="chip" aria-current={!filterCourse ? "true" : undefined}>All courses</Link>
            {coursesWithResults.map((c) => (
              <Link key={c.id} href={`/results?course=${c.id}`} className="chip" aria-current={filterCourse === c.id ? "true" : undefined}>{c.title}</Link>
            ))}
          </nav>
        )}

        <section className="card" aria-labelledby="pending-title">
          <div className="card-header">
            <h2 id="pending-title">Waiting to be published <span className="badge badge-warn">{pending.length}</span></h2>
            {pending.length > 0 && (
              <form action={publishResults.bind(null, null, filterCourse)}>
                <SubmitButton className="btn btn-primary btn-sm" pendingText="Publishing…"
                  confirmText={`Publish all ${pending.length} pending results${filterCourse ? " for this course" : ""}? Students will see them immediately.`}>
                  <Icon name="check" size={16} /> Publish all {pending.length}
                </SubmitButton>
              </form>
            )}
          </div>
          {pending.length === 0 ? (
            <EmptyState icon="check" title="Nothing to publish"><p>Results appear here once teachers enter marks.</p></EmptyState>
          ) : (
            <ResultsTable db={db} rows={pending} when="evaluated" actions={(r) => (
              <>
                <form action={publishResults.bind(null, [r.id], "")}>
                  <SubmitButton className="btn btn-secondary btn-sm" pendingText="…">Publish</SubmitButton>
                </form>
                <form action={deleteResult.bind(null, r.id)}>
                  <SubmitButton className="btn btn-ghost btn-sm" pendingText="…" confirmText="Discard this result? The teacher would need to enter it again.">
                    <Icon name="trash" size={16} /><span className="sr-only">Discard result</span>
                  </SubmitButton>
                </form>
              </>
            )} />
          )}
        </section>

        <section className="card" aria-labelledby="published-title">
          <div className="card-header"><h2 id="published-title">Published</h2><span className="badge">{published.length}</span></div>
          {published.length === 0 ? (
            <EmptyState icon="chart" title="No results published yet" />
          ) : (
            <ResultsTable db={db} rows={published} when="published" actions={(r) => (
              <form action={unpublishResult.bind(null, r.id)}>
                <SubmitButton className="btn btn-ghost btn-sm" pendingText="…"
                  confirmText="Unpublish this result? The student will no longer see it, and the teacher can correct the marks.">
                  Unpublish
                </SubmitButton>
              </form>
            )} />
          )}
        </section>
      </div>
    );
  }

  /* ---------------- Teacher ---------------- */
  if (user.role === "teacher") {
    const evaluated = db.results
      .filter((r) => courseIds.has(r.courseId))
      .sort((a, b) => (a.status === b.status ? b.evaluatedAt.localeCompare(a.evaluatedAt) : a.status === "pending" ? -1 : 1));
    const pendingCount = evaluated.filter((r) => r.status === "pending").length;

    return (
      <div className="stack" style={{ gap: 28 }}>
        <PageHeader
          title="Exam Results"
          description="Evaluate exams and enter marks for students in your courses. The admin publishes them to students."
        />

        <section className="card" aria-labelledby="pub-title">
          <div className="card-header"><h2 id="pub-title">Enter exam marks</h2></div>
          <div className="card-body">
            {courses.length === 0 ? (
              <p className="muted">You have no courses yet. The admin assigns courses to teachers.</p>
            ) : (
              <ActionForm action={evaluateResult} submitLabel="Save marks" pendingLabel="Saving…">
                <div className="form-grid">
                  <div className="field full">
                    <label htmlFor="target">Student</label>
                    <select id="target" name="target" className="select" required defaultValue="">
                      <option value="" disabled>Select a student…</option>
                      {courses.map((c) => (
                        <optgroup key={c.id} label={c.title}>
                          {studentsInCourse(db, c.id).map((s) => (
                            <option key={s.id} value={`${c.id}:${s.id}`}>{s.name} (Batch {s.batch})</option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                  <div className="field full">
                    <label htmlFor="r-title">Exam</label>
                    <input id="r-title" name="title" className="input" placeholder="e.g. Mid-term Examination" required />
                    <span className="hint">Entering marks again for the same student and exam updates them, until the admin publishes.</span>
                  </div>
                  <div className="field">
                    <label htmlFor="marks">Marks obtained</label>
                    <input id="marks" name="marks" type="number" step="0.5" min={0} className="input" required />
                  </div>
                  <div className="field">
                    <label htmlFor="maxMarks">Maximum marks</label>
                    <input id="maxMarks" name="maxMarks" type="number" min={1} className="input" defaultValue={50} required />
                  </div>
                  <div className="field full">
                    <label htmlFor="remarks">Remarks</label>
                    <input id="remarks" name="remarks" className="input" placeholder="Optional comment for the student" />
                  </div>
                </div>
              </ActionForm>
            )}
          </div>
        </section>

        <section className="card" aria-labelledby="list-title">
          <div className="card-header">
            <h2 id="list-title">Evaluated results</h2>
            <span className="muted small">{pendingCount} awaiting admin · {evaluated.length - pendingCount} published</span>
          </div>
          {evaluated.length === 0 ? (
            <EmptyState icon="chart" title="No marks entered yet" />
          ) : (
            <ResultsTable db={db} rows={evaluated} when="evaluated" showStatus actions={(r) =>
              r.status === "pending" ? (
                <form action={deleteResult.bind(null, r.id)}>
                  <SubmitButton className="btn btn-ghost btn-sm" pendingText="…" confirmText="Remove these marks?">
                    <Icon name="trash" size={16} /><span className="sr-only">Remove result</span>
                  </SubmitButton>
                </form>
              ) : null
            } />
          )}
        </section>
      </div>
    );
  }

  /* ---------------- Student ---------------- */
  // Students only ever see results the admin has published.
  const myPublished = db.results.filter((r) => r.studentId === user.id && r.status === "published");
  const results = myPublished
    .filter((r) => !courseFilter || r.courseId === courseFilter)
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
  const graded = db.submissions
    .filter((s) => s.studentId === user.id && s.score !== null)
    .map((s) => ({ s, a: db.assessments.find((x) => x.id === s.assessmentId)! }))
    .filter(({ a }) => a && (!courseFilter || a.courseId === courseFilter));

  const overall = results.length
    ? Math.round((results.reduce((s, r) => s + pct(r.marks, r.maxMarks), 0) / results.length) * 10) / 10
    : null;
  const byCourse = courses
    .map((c) => {
      const rs = myPublished.filter((r) => r.courseId === c.id);
      const avg = rs.length ? rs.reduce((s, r) => s + pct(r.marks, r.maxMarks), 0) / rs.length : null;
      return { c, avg };
    })
    .filter((x) => x.avg !== null);
  const best = byCourse.sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0))[0];

  return (
    <div className="stack" style={{ gap: 28 }}>
      <PageHeader title="Exam Results" description="Your published exam marks and graded assessments." />

      <section className="grid-3" aria-label="Summary">
        <div className="card stat">
          <span className="stat-label">Overall average</span>
          <span className="stat-value">{overall === null ? "—" : `${overall}%`}</span>
          <span className="stat-foot">{overall === null ? "No results yet" : `Grade ${letterGrade(overall)}`}</span>
        </div>
        <div className="card stat">
          <span className="stat-label">Exams published</span>
          <span className="stat-value">{results.length}</span>
          <span className="stat-foot">Across {new Set(results.map((r) => r.courseId)).size} courses</span>
        </div>
        <div className="card stat">
          <span className="stat-label">Strongest course</span>
          <span className="stat-value" style={{ fontSize: 22 }}>{best ? best.c.title : "—"}</span>
          <span className="stat-foot">{best ? `${Math.round(best.avg!)}% average` : "Appears once results are out"}</span>
        </div>
      </section>

      {courseFilter && (
        <p className="alert alert-info row between">
          <span>Showing results for {courseById(db, courseFilter)?.title ?? "one course"}.</span>
          <Link href="/results">Show all courses</Link>
        </p>
      )}

      <section className="card" aria-labelledby="exam-title">
        <div className="card-header"><h2 id="exam-title">Exam results</h2></div>
        {results.length === 0 ? (
          <EmptyState icon="chart" title="No results yet"><p>Results appear here once they are officially published.</p></EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Course</th><th scope="col">Exam</th><th scope="col" className="num">Marks</th>
                  <th scope="col" className="num">Percentage</th><th scope="col" className="num">Grade</th><th scope="col">Remarks</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r) => {
                  const c = courseById(db, r.courseId);
                  const p = pct(r.marks, r.maxMarks);
                  return (
                    <tr key={r.id}>
                      <td><strong>{c?.title}</strong></td>
                      <td>{r.title}<div className="muted small">{formatDate(r.publishedAt ?? r.evaluatedAt)}</div></td>
                      <td className="num">{r.marks} / {r.maxMarks}</td>
                      <td className="num">{p}%</td>
                      <td className="num"><span className={`badge ${p >= 40 ? "badge-success" : "badge-danger"}`}>{letterGrade(p)}</span></td>
                      <td className="small muted">{r.remarks || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="quiz-title">
        <div className="card-header"><h2 id="quiz-title">Quiz &amp; assignment scores</h2></div>
        {graded.length === 0 ? (
          <EmptyState icon="quiz" title="No graded work yet" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th scope="col">Assessment</th><th scope="col">Type</th><th scope="col">Course</th><th scope="col" className="num">Score</th></tr>
              </thead>
              <tbody>
                {graded.map(({ s, a }) => (
                  <tr key={s.id}>
                    <td><Link href={`/assessments/${a.id}`}>{a.title}</Link></td>
                    <td><TypeBadge type={a.type} /></td>
                    <td>{courseById(db, a.courseId)?.title}</td>
                    <td className="num">{s.score} / {a.maxMarks} <span className="muted small">({pct(s.score ?? 0, a.maxMarks)}%)</span></td>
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

/** Table of exam results for the admin and teacher views. */
function ResultsTable({
  db, rows, when, showStatus = false, actions,
}: {
  db: DB;
  rows: ExamResult[];
  when: "evaluated" | "published";
  showStatus?: boolean;
  actions: (r: ExamResult) => React.ReactNode;
}) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th scope="col">Student</th><th scope="col">Course</th><th scope="col">Exam</th>
            <th scope="col" className="num">Marks</th><th scope="col" className="num">Grade</th>
            {showStatus ? <th scope="col">Status</th> : <th scope="col">Evaluated by</th>}
            <th scope="col"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const p = pct(r.marks, r.maxMarks);
            const date = when === "published" ? r.publishedAt : r.evaluatedAt;
            return (
              <tr key={r.id}>
                <td><strong>{db.users.find((u) => u.id === r.studentId)?.name ?? "Removed account"}</strong></td>
                <td>{courseById(db, r.courseId)?.title}</td>
                <td>
                  {r.title}
                  <div className="muted small">{when === "published" ? "Published" : "Evaluated"} {date ? formatDate(date) : ""}</div>
                </td>
                <td className="num">{r.marks} / {r.maxMarks}</td>
                <td className="num"><span className="badge badge-primary">{letterGrade(p)}</span></td>
                {showStatus ? (
                  <td>{r.status === "published"
                    ? <span className="badge badge-success">Published</span>
                    : <span className="badge badge-warn">Awaiting admin</span>}</td>
                ) : (
                  <td className="small">{userName(db, r.evaluatedBy)}</td>
                )}
                <td><div className="row" style={{ gap: 4, justifyContent: "flex-end", flexWrap: "nowrap" }}>{actions(r)}</div></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
