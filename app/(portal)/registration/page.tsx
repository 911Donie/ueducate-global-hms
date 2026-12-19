import type { Metadata } from "next";
import { requireStudent } from "@/lib/auth";
import { readDB } from "@/lib/db";
import { semesterCredits, userName } from "@/lib/queries";
import { currentSemester } from "@/lib/dates";
import { toggleEnrollment } from "@/lib/actions/courses";
import { PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata: Metadata = {
  title: "Course Registration",
  description: "Register for this semester's hotel management courses.",
  alternates: { canonical: "/registration" },
};

export default async function RegistrationPage() {
  const user = await requireStudent();
  const db = await readDB();

  const enrolled = new Set(db.enrollments.filter((e) => e.userId === user.id).map((e) => e.courseId));
  // Students only see their batch's current semester; teachers see the full catalogue.
  const studentSem = currentSemester(user.batch);
  // Credits and the limit are worked out for this semester only, so the bar fits each semester.
  const load = semesterCredits(db, user, studentSem);
  const credits = load.credits;
  const fill = load.limit > 0 ? Math.min(100, (credits / load.limit) * 100) : 0;
  const semesters = [studentSem];

  return (
    <div className="stack" style={{ gap: 28 }}>
      <PageHeader
        title="Course Registration"
        description={`Batch ${user.batch} is in Semester ${studentSem}. Register for this semester's courses (up to ${load.limit} credits).`}
      />

      <section className="card card-pad" aria-label="Credit summary">
          <div className="row between" style={{ marginBottom: 10 }}>
            <strong>Semester {studentSem} credits</strong>
            <span className="muted">{credits} of {load.limit} credits · {load.courses} of {load.offeredCourses} courses</span>
          </div>
          <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={load.limit} aria-valuenow={credits}
            aria-valuetext={`${credits} of ${load.limit} credits`} aria-label={`Semester ${studentSem} credits`}>
            <span style={{ width: `${fill}%` }} />
          </div>
          <p className="muted small" style={{ marginTop: 8 }}>
            {load.offeredCourses === 0
              ? `No courses have been added for Semester ${studentSem} yet.`
              : load.offeredCredits > load.limit
                ? `Semester ${studentSem} offers ${load.offeredCredits} credits; you can register for up to ${load.limit}.`
                : credits >= load.limit
                  ? `You are registered for every course in Semester ${studentSem}.`
                  : `${load.limit - credits} more credits available this semester.`}
          </p>
      </section>

      {semesters.map((sem) => (
        <section className="card" key={sem} aria-labelledby={`sem-${sem}`}>
          <div className="card-header">
            <h2 id={`sem-${sem}`}>Semester {sem}</h2>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Code</th>
                  <th scope="col">Course</th>
                  <th scope="col" className="num">Credits</th>
                  <th scope="col">Teacher</th>
                  <th scope="col" style={{ textAlign: "right" }}><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {db.courses.filter((c) => c.semester === sem).length === 0 && (
                  <tr><td colSpan={5} className="muted">No courses have been added for Semester {sem} yet.</td></tr>
                )}
                {db.courses
                  .filter((c) => c.semester === sem)
                  .sort((a, b) => a.code.localeCompare(b.code))
                  .map((c) => {
                    const isIn = enrolled.has(c.id);
                    const overLimit = !isIn && credits + c.credits > load.limit;
                    return (
                      <tr key={c.id}>
                        <td><strong className="course-code">{c.code}</strong></td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{c.title}</div>
                          <div className="muted small">{c.description}</div>
                        </td>
                        <td className="num">{c.credits}</td>
                        <td className="small">
                          {userName(db, c.teacherId)}
                        </td>
                        <td style={{ textAlign: "right" }}>
                          {isIn ? (
                            <form action={toggleEnrollment.bind(null, c.id)}>
                              <SubmitButton className="btn btn-danger btn-sm" pendingText="Dropping…" confirmText={`Drop ${c.code}?`}>Drop</SubmitButton>
                            </form>
                          ) : overLimit ? (
                            <span className="badge badge-warn" title="Registering would exceed your credit limit">Credit limit</span>
                          ) : (
                            <form action={toggleEnrollment.bind(null, c.id)}>
                              <SubmitButton className="btn btn-primary btn-sm" pendingText="Registering…">Register</SubmitButton>
                            </form>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </section>
      ))}

    </div>
  );
}
