import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { readDB } from "@/lib/db";
import { courseById, pct, statusFor, studentsInCourse, submissionFor } from "@/lib/queries";
import { daysUntil, formatDate, formatDateTime, relativeDue } from "@/lib/dates";
import { deleteAssessment, gradeSubmission, submitAssessment } from "@/lib/actions/assessments";
import { PageHeader, StatusBadge, TypeBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { Icon } from "@/components/Icon";

export const metadata: Metadata = {
  title: "Assessment details",
  description: "Assessment instructions, quiz questions, submissions and grades.",
};

export default async function AssessmentDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireMember();
  const db = await readDB();
  const a = db.assessments.find((x) => x.id === id);
  if (!a) notFound();
  const course = courseById(db, a.courseId);
  if (!course) notFound();

  const isStudent = user.role === "student";
  const canSee = isStudent
    ? db.enrollments.some((e) => e.userId === user.id && e.courseId === a.courseId)
    : course.teacherId === user.id;
  if (!canSee) notFound();

  const sub = isStudent ? submissionFor(db, a.id, user.id) : undefined;
  const status = statusFor(a, sub);
  const open = daysUntil(a.dueDate) >= 0;

  return (
    <div className="stack" style={{ gap: 24 }}>
      <div>
        <Link href="/assessments" className="small row" style={{ gap: 4, display: "inline-flex" }}>
          <Icon name="chevronLeft" size={16} /> All assessments
        </Link>
      </div>
      <PageHeader
        title={a.title}
        description={course.title}
        actions={
          <>
            <TypeBadge type={a.type} />
            {isStudent && <StatusBadge status={status} />}
            {!isStudent && (
              <form action={deleteAssessment.bind(null, a.id, "/assessments")}>
                <SubmitButton className="btn btn-danger btn-sm" pendingText="Removing…"
                  confirmText={`Remove “${a.title}” and all its submissions? Students will no longer see it.`}>
                  <Icon name="trash" size={16} /> Remove {a.type}
                </SubmitButton>
              </form>
            )}
          </>
        }
      />

      <section className="card card-pad stack-sm" aria-label="Details">
        <div className="grid-3">
          <div><div className="muted small">{a.type === "exam" ? "Exam date" : "Due date"}</div><strong>{formatDate(a.dueDate)}</strong><div className="small muted">{relativeDue(a.dueDate)}</div></div>
          <div><div className="muted small">Maximum marks</div><strong>{a.maxMarks}</strong></div>
          <div><div className="muted small">{a.type === "quiz" ? "Questions" : "Issued"}</div><strong>{a.type === "quiz" ? a.questions.length : formatDate(a.createdAt)}</strong></div>
        </div>
        {a.description && <p style={{ marginTop: 8, whiteSpace: "pre-wrap" }}>{a.description}</p>}
      </section>

      {isStudent ? (
        <StudentView a={a} sub={sub} open={open} />
      ) : (
        <TeacherView a={a} />
      )}
    </div>
  );

  /* ---------------- Student ---------------- */
  function StudentView({ a, sub, open }: { a: typeof db.assessments[number]; sub: ReturnType<typeof submissionFor>; open: boolean }) {
    if (a.type === "exam") {
      return (
        <p className="alert alert-info">
          This is a scheduled exam. Results will be published in <Link href="/results">Exam Results</Link> after evaluation.
        </p>
      );
    }

    if (a.type === "quiz") {
      if (sub) {
        return (
          <section className="stack-sm" aria-labelledby="review">
            <div className="card card-pad row between">
              <h2 id="review" style={{ fontSize: 18 }}>Your score</h2>
              <strong style={{ fontSize: 24 }}>{sub.score} / {a.maxMarks} <span className="muted small">({pct(sub.score ?? 0, a.maxMarks)}%)</span></strong>
            </div>
            {a.questions.map((q, qi) => (
              <div className="question" key={q.id}>
                <p style={{ fontWeight: 600, marginBottom: 6 }}>{qi + 1}. {q.prompt}</p>
                {q.options.map((o, oi) => {
                  const chosen = sub.answers[qi] === oi;
                  const cls = oi === q.answer ? "correct" : chosen ? "wrong" : "";
                  return (
                    <div className={`option ${cls}`} key={oi}>
                      {oi === q.answer ? <Icon name="check" size={18} /> : <span style={{ width: 18 }} />}
                      <span>{o}</span>
                      {chosen && <span className="badge" style={{ marginLeft: "auto" }}>Your answer</span>}
                    </div>
                  );
                })}
              </div>
            ))}
          </section>
        );
      }
      if (!open) return <p className="alert alert-error">This quiz closed on {formatDate(a.dueDate)}.</p>;
      return (
        <form action={submitAssessment.bind(null, a.id)} className="stack-sm" aria-label="Quiz">
          {a.questions.map((q, qi) => (
            <div className="question" key={q.id}>
              <fieldset>
                <legend>{qi + 1}. {q.prompt}</legend>
                {q.options.map((o, oi) => (
                  <label className="option" key={oi}>
                    <input type="radio" name={`q_${q.id}`} value={oi} required />
                    <span>{o}</span>
                  </label>
                ))}
              </fieldset>
            </div>
          ))}
          <div className="form-actions">
            <SubmitButton pendingText="Submitting…" confirmText="Submit your answers? You cannot change them afterwards.">Submit quiz</SubmitButton>
          </div>
        </form>
      );
    }

    // Assignment
    if (sub) {
      return (
        <section className="card" aria-labelledby="your-sub">
          <div className="card-header">
            <h2 id="your-sub">Your submission</h2>
            <span className="muted small">{formatDateTime(sub.submittedAt)}</span>
          </div>
          <div className="card-body stack-sm">
            <p style={{ whiteSpace: "pre-wrap" }}>{sub.response}</p>
            {sub.score !== null ? (
              <div className="alert alert-success">
                <strong>Grade: {sub.score} / {a.maxMarks}</strong>
                {sub.feedback && <p style={{ marginTop: 4 }}>{sub.feedback}</p>}
              </div>
            ) : (
              <p className="alert alert-info">Waiting for your teacher to grade this.</p>
            )}
          </div>
        </section>
      );
    }
    return (
      <form action={submitAssessment.bind(null, a.id)} className="card card-pad form-stack" aria-label="Submit assignment">
        {!open && <p className="alert alert-error">The due date has passed. Your submission will be marked late.</p>}
        <div className="field">
          <label htmlFor="response">Your answer</label>
          <textarea id="response" name="response" className="textarea" style={{ minHeight: 220 }} required maxLength={10000}
            placeholder="Write your answer here, or paste a link to your document." />
        </div>
        <div className="form-actions">
          <SubmitButton pendingText="Submitting…" confirmText="Submit this assignment?">Submit assignment</SubmitButton>
        </div>
      </form>
    );
  }

  /* ---------------- Teacher ---------------- */
  function TeacherView({ a }: { a: typeof db.assessments[number] }) {
    const students = studentsInCourse(db, a.courseId);
    const subs = db.submissions.filter((s) => s.assessmentId === a.id);

    return (
      <>
        {a.type === "quiz" && (
          <section className="card" aria-labelledby="qs">
            <div className="card-header"><h2 id="qs">Questions and answers</h2></div>
            <ol className="card-body stack-sm" style={{ margin: 0, paddingLeft: 40 }}>
              {a.questions.map((q) => (
                <li key={q.id}>
                  <strong>{q.prompt}</strong>
                  <div className="muted small">
                    {q.options.map((o, i) => (i === q.answer ? `✔ ${o}` : o)).join("  ·  ")}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {a.type !== "exam" && (
          <section className="card" aria-labelledby="subs">
            <div className="card-header">
              <h2 id="subs">Submissions</h2>
              <span className="badge">{subs.length} of {students.length} students</span>
            </div>
            {students.length === 0 ? (
              <p className="card-body muted">No students are enrolled in this course yet.</p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th scope="col">Student</th>
                      <th scope="col">Submitted</th>
                      <th scope="col">{a.type === "assignment" ? "Answer" : "Score"}</th>
                      {a.type === "assignment" && <th scope="col">Grade</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((st) => {
                      const s = subs.find((x) => x.studentId === st.id);
                      return (
                        <tr key={st.id}>
                          <td><strong>{st.name}</strong><div className="muted small">Batch {st.batch}</div></td>
                          <td className="small">{s ? formatDateTime(s.submittedAt) : <span className="badge">Not submitted</span>}</td>
                          <td className="small" style={{ maxWidth: 360 }}>
                            {!s ? "—" : a.type === "quiz" ? <strong>{s.score} / {a.maxMarks}</strong> : <span style={{ whiteSpace: "pre-wrap" }}>{s.response}</span>}
                          </td>
                          {a.type === "assignment" && (
                            <td>
                              {s && (
                                <form action={gradeSubmission.bind(null, s.id)} className="stack-sm" style={{ minWidth: 200 }}>
                                  <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                                    <input name="score" type="number" min={0} max={a.maxMarks} step="0.5" className="input" style={{ width: 90 }}
                                      defaultValue={s.score ?? ""} required aria-label={`Marks for ${st.name}`} />
                                    <span className="muted small">/ {a.maxMarks}</span>
                                  </div>
                                  <input name="feedback" className="input" placeholder="Feedback (optional)" defaultValue={s.feedback} aria-label={`Feedback for ${st.name}`} />
                                  <SubmitButton className="btn btn-secondary btn-sm" pendingText="Saving…">{s.score === null ? "Save grade" : "Update grade"}</SubmitButton>
                                </form>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        <form action={deleteAssessment.bind(null, a.id, "/assessments")}>
          <SubmitButton className="btn btn-danger" pendingText="Removing…" confirmText="Remove this assessment and all its submissions?">
            <Icon name="trash" size={18} /> Remove this {a.type}
          </SubmitButton>
        </form>
      </>
    );
  }
}
