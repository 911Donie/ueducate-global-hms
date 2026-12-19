import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { readDB } from "@/lib/db";
import { studentsInCourse } from "@/lib/queries";
import { SEMESTERS_PER_PROGRAMME } from "@/lib/dates";
import { assignTeacher, createCourse, deleteCourse } from "@/lib/actions/courses";
import { EmptyState, PageHeader } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { Icon } from "@/components/Icon";

export const metadata: Metadata = {
  title: "Courses",
  description: "Create courses and assign the teachers who teach them.",
  alternates: { canonical: "/manage-courses" },
};

/** Admin: the course catalogue. Only the admin creates courses and decides who teaches them. */
export default async function ManageCoursesPage() {
  await requireAdmin();
  const db = await readDB();
  const teachers = db.users.filter((u) => u.role === "teacher").sort((a, b) => a.name.localeCompare(b.name));
  const semesters = Array.from({ length: SEMESTERS_PER_PROGRAMME }, (_, i) => i + 1);
  const unassigned = db.courses.filter((c) => c.teacherId === null).length;

  return (
    <div className="stack" style={{ gap: 28 }}>
      <PageHeader
        title="Courses"
        description={`${db.courses.length} courses · ${unassigned} without a teacher. Create courses and choose who teaches each one.`}
        actions={<a href="#new-course" className="btn btn-primary"><Icon name="plus" size={18} /> New course</a>}
      />

      {teachers.length === 0 && (
        <p className="alert alert-info">There are no teacher accounts yet. Create them in the Login Generator, then assign them here.</p>
      )}

      {semesters.map((sem) => {
        const courses = db.courses.filter((c) => c.semester === sem).sort((a, b) => a.code.localeCompare(b.code));
        return (
          <section className="card" key={sem} aria-labelledby={`sem-${sem}`}>
            <div className="card-header">
              <h2 id={`sem-${sem}`}>Semester {sem}</h2>
              <span className="muted small">{courses.reduce((s, c) => s + c.credits, 0)} credits</span>
            </div>
            {courses.length === 0 ? (
              <EmptyState icon="book" title={`No courses in Semester ${sem} yet`} />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th scope="col">Code</th><th scope="col">Course</th><th scope="col" className="num">Credits</th>
                      <th scope="col" className="num">Students</th><th scope="col">Teacher</th>
                      <th scope="col"><span className="sr-only">Remove</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {courses.map((c) => (
                      <tr key={c.id}>
                        <td><strong className="course-code">{c.code}</strong></td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{c.title}</div>
                          {c.description && <div className="muted small">{c.description}</div>}
                        </td>
                        <td className="num">{c.credits}</td>
                        <td className="num">{studentsInCourse(db, c.id).length}</td>
                        <td>
                          {/* Keyed by the teacher so the dropdown shows the saved choice after React resets the form. */}
                          <form key={c.teacherId ?? "none"} action={assignTeacher.bind(null, c.id)} className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                            <label htmlFor={`t-${c.id}`} className="sr-only">Teacher for {c.code}</label>
                            <select id={`t-${c.id}`} name="teacherId" className="select" defaultValue={c.teacherId ?? ""} style={{ minWidth: 170 }}>
                              <option value="">Unassigned</option>
                              {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                            </select>
                            <SubmitButton className="btn btn-secondary btn-sm" pendingText="Saving…">Assign</SubmitButton>
                          </form>
                          {c.teacherId === null && <span className="badge badge-warn" style={{ marginTop: 6 }}>No teacher</span>}
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <form action={deleteCourse.bind(null, c.id)}>
                            <SubmitButton className="btn btn-ghost btn-sm" pendingText="…"
                              confirmText={`Remove ${c.code} ${c.title}? Its enrolments, assessments, submissions, results and resources are deleted too.`}>
                              <Icon name="trash" size={16} /><span className="sr-only">Remove {c.code}</span>
                            </SubmitButton>
                          </form>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })}

      <section className="card" id="new-course" aria-labelledby="new-course-title" style={{ scrollMarginTop: 24 }}>
        <div className="card-header"><h2 id="new-course-title">Create a new course</h2></div>
        <div className="card-body">
          <ActionForm action={createCourse} submitLabel="Create course" pendingLabel="Creating…">
            <div className="form-grid">
              <div className="field">
                <label htmlFor="code">Course code</label>
                <input id="code" name="code" className="input" placeholder="HM305" required pattern="[A-Za-z]{2,4}[0-9]{3}" />
              </div>
              <div className="field">
                <label htmlFor="title">Title</label>
                <input id="title" name="title" className="input" placeholder="Event Management" required />
              </div>
              <div className="field">
                <label htmlFor="semester">Semester</label>
                <select id="semester" name="semester" className="select" defaultValue="1">
                  {semesters.map((s) => <option key={s} value={s}>Semester {s}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="credits">Credits</label>
                <select id="credits" name="credits" className="select" defaultValue="3">
                  {[1, 2, 3, 4, 5, 6].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="field full">
                <label htmlFor="new-teacher">Teacher</label>
                <select id="new-teacher" name="teacherId" className="select" defaultValue="">
                  <option value="">Assign later</option>
                  {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <div className="field full">
                <label htmlFor="description">Description</label>
                <textarea id="description" name="description" className="textarea" placeholder="What the course covers" />
              </div>
            </div>
          </ActionForm>
        </div>
      </section>
    </div>
  );
}
