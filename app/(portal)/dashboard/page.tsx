import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { readDB } from "@/lib/db";
import {
  assessmentsForUser, courseById, coursesForUser, pct, semesterCredits, statusFor, studentsInCourse, submissionFor,
} from "@/lib/queries";
import { daysUntil, formatDateTime, relativeDue } from "@/lib/dates";
import { DatePill, EmptyState, PageHeader, StatusBadge, TypeBadge } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { Announcements } from "@/components/Announcements";
import type { DB, SafeUser } from "@/lib/types";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Your HM Campus overview: courses, upcoming assessments and recent activity.",
  alternates: { canonical: "/dashboard" },
};

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default async function DashboardPage() {
  const user = await requireUser();
  const db = await readDB();
  if (user.role === "admin") return <AdminDashboard db={db} user={user} />;
  const courses = coursesForUser(db, user);
  const assessments = assessmentsForUser(db, user);
  const upcoming = assessments.filter((a) => daysUntil(a.dueDate) >= 0).slice(0, 5);
  const firstName = user.name.replace(/^(prof|dr|mr|ms|mrs)\.?\s+/i, "").split(" ")[0];

  const isStudent = user.role === "student";
  const myResults = db.results.filter((r) => r.studentId === user.id && r.status === "published");
  const avg = myResults.length
    ? Math.round(myResults.reduce((s, r) => s + pct(r.marks, r.maxMarks), 0) / myResults.length)
    : null;
  const openWork = isStudent
    ? assessments.filter((a) => statusFor(a, submissionFor(db, a.id, user.id)) === "upcoming").length
    : 0;
  const courseIds = new Set(courses.map((c) => c.id));
  const toGrade = db.submissions
    .filter((s) => s.score === null)
    .filter((s) => {
      const a = db.assessments.find((x) => x.id === s.assessmentId);
      return a && courseIds.has(a.courseId);
    });
  const studentCount = new Set(
    courses.flatMap((c) => studentsInCourse(db, c.id).map((s) => s.id)),
  ).size;

  const recentResources = db.resources
    .filter((r) => courseIds.has(r.courseId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 4);

  const load = semesterCredits(db, user);
  const stats = isStudent
    ? [
        { label: "Registered courses", value: courses.length, foot: `Semester ${load.semester}: ${load.credits} of ${load.limit} credits` },
        { label: "Open assessments", value: openWork, foot: "Not yet submitted" },
        { label: "Upcoming deadlines", value: upcoming.length, foot: "Including exams" },
        { label: "Average exam score", value: avg === null ? "—" : `${avg}%`, foot: `${myResults.length} results published` },
      ]
    : [
        { label: "Courses you teach", value: courses.length, foot: `${courses.reduce((s, c) => s + c.credits, 0)} credits` },
        { label: "Students", value: studentCount, foot: "Across your courses" },
        { label: "Assessments issued", value: assessments.length, foot: `${upcoming.length} upcoming` },
        { label: "Waiting to be graded", value: toGrade.length, foot: "Assignment submissions" },
      ];

  return (
    <div className="stack" style={{ gap: 28 }}>
      <PageHeader
        title={`${greeting()}, ${firstName}`}
        description={
          isStudent
            ? `Batch ${user.batch}. Here is what needs your attention.`
            : `Here is an overview of your courses and students.`
        }
        actions={
          isStudent ? (
            <Link href="/calendar" className="btn btn-secondary"><Icon name="calendar" size={18} /> Open calendar</Link>
          ) : (
            <Link href="/assessments#new" className="btn btn-primary"><Icon name="plus" size={18} /> Issue assessment</Link>
          )
        }
      />

      <section className="grid-4" aria-label="Summary">
        {stats.map((s) => (
          <div className="card stat" key={s.label}>
            <span className="stat-label">{s.label}</span>
            <span className="stat-value">{s.value}</span>
            <span className="stat-foot">{s.foot}</span>
          </div>
        ))}
      </section>

      <Announcements db={db} user={user} />

      <div className="split split-even">
        <section className="card" aria-labelledby="upcoming-title">
          <div className="card-header">
            <h2 id="upcoming-title">Upcoming assessments</h2>
            <Link href="/assessments" className="small">View all</Link>
          </div>
          {upcoming.length === 0 ? (
            <EmptyState icon="check" title="Nothing due">
              <p>{isStudent ? "You are all caught up." : "Issue an assessment and it will show up here."}</p>
            </EmptyState>
          ) : (
            <ul className="list">
              {upcoming.map((a) => {
                const course = courseById(db, a.courseId);
                return (
                  <li className="list-item" key={a.id}>
                    <DatePill iso={a.dueDate} />
                    <div className="list-main">
                      <Link href={`/assessments/${a.id}`} className="list-title">{a.title}</Link>
                      <div className="list-sub">{course?.title} · {relativeDue(a.dueDate)}</div>
                    </div>
                    <div className="row" style={{ gap: 6 }}>
                      <TypeBadge type={a.type} />
                      {isStudent && <StatusBadge status={statusFor(a, submissionFor(db, a.id, user.id))} />}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {isStudent ? (
          <section className="card" aria-labelledby="res-title">
            <div className="card-header">
              <h2 id="res-title">New resources</h2>
              <Link href="/resources" className="small">All resources</Link>
            </div>
            {recentResources.length === 0 ? (
              <EmptyState icon="folder" title="No resources yet"><p>Your teachers have not shared anything yet.</p></EmptyState>
            ) : (
              <ul className="list">
                {recentResources.map((r) => (
                  <li className="list-item" key={r.id}>
                    <div className="list-main">
                      <div className="list-title">{r.title}</div>
                      <div className="list-sub">{courseById(db, r.courseId)?.title} · {formatDateTime(r.createdAt)}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : (
          <section className="card" aria-labelledby="grade-title">
            <div className="card-header">
              <h2 id="grade-title">To grade</h2>
            </div>
            {toGrade.length === 0 ? (
              <EmptyState icon="check" title="All graded"><p>New assignment submissions will appear here.</p></EmptyState>
            ) : (
              <ul className="list">
                {toGrade.slice(0, 5).map((s) => {
                  const a = db.assessments.find((x) => x.id === s.assessmentId)!;
                  const student = db.users.find((u) => u.id === s.studentId);
                  return (
                    <li className="list-item" key={s.id}>
                      <div className="list-main">
                        <Link href={`/assessments/${a.id}`} className="list-title">{a.title}</Link>
                        <div className="list-sub">{student?.name} · {formatDateTime(s.submittedAt)}</div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}
      </div>

      <section aria-labelledby="courses-title">
        <div className="row between" style={{ marginBottom: 14 }}>
          <h2 id="courses-title" style={{ fontSize: 18 }}>{isStudent ? "Your courses" : "Courses you teach"}</h2>
          <Link href="/courses" className="small">Go to My Courses</Link>
        </div>
        {courses.length === 0 ? (
          <div className="card">
            <EmptyState icon="book" title="No courses yet">
              {isStudent ? <Link href="/registration" className="btn btn-primary">Go to course registration</Link> : <p>The admin assigns courses to teachers.</p>}
            </EmptyState>
          </div>
        ) : (
          <div className="grid-3">
            {courses.slice(0, 6).map((c) => (
              <Link href={`/assessments?course=${c.id}`} key={c.id} className="card card-pad" style={{ color: "inherit", textDecoration: "none" }}>
                <div className="course-code">{c.code}</div>
                <div style={{ fontWeight: 600, marginTop: 4 }}>{c.title}</div>
                <div className="muted small" style={{ marginTop: 6 }}>Semester {c.semester} · {c.credits} credits</div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function AdminDashboard({ db, user }: { db: DB; user: SafeUser }) {
  const name = user.name;
  const students = db.users.filter((u) => u.role === "student");
  const teachers = db.users.filter((u) => u.role === "teacher");
  const pending = db.results.filter((r) => r.status === "pending");
  const unassigned = db.courses.filter((c) => c.teacherId === null).length;
  const recent = db.users
    .filter((u) => u.role !== "admin")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);

  const stats = [
    { label: "Students", value: students.length, foot: `${new Set(students.map((s) => s.batch)).size} batches` },
    { label: "Teachers", value: teachers.length, foot: `${db.courses.length - unassigned} courses assigned` },
    { label: "Results to publish", value: pending.length, foot: "Evaluated by teachers" },
    { label: "Courses", value: db.courses.length, foot: `${unassigned} without a teacher` },
  ];

  return (
    <div className="stack" style={{ gap: 28 }}>
      <PageHeader
        title={`${greeting()}, ${name.split(" ")[0]}`}
        description="Campus administration: create logins and publish exam results."
        actions={
          <>
            <Link href="/login-generator" className="btn btn-primary"><Icon name="plus" size={18} /> Create logins</Link>
            <Link href="/results" className="btn btn-secondary"><Icon name="chart" size={18} /> Publish results</Link>
          </>
        }
      />

      <section className="grid-4" aria-label="Summary">
        {stats.map((s) => (
          <div className="card stat" key={s.label}>
            <span className="stat-label">{s.label}</span>
            <span className="stat-value">{s.value}</span>
            <span className="stat-foot">{s.foot}</span>
          </div>
        ))}
      </section>

      <Announcements db={db} user={user} />

      <div className="split split-even">
        <section className="card" aria-labelledby="pending-title">
          <div className="card-header">
            <h2 id="pending-title">Results waiting to be published</h2>
            <Link href="/results" className="small">Open Publish Results</Link>
          </div>
          {pending.length === 0 ? (
            <EmptyState icon="check" title="Nothing waiting"><p>Teachers&apos; evaluated marks will appear here.</p></EmptyState>
          ) : (
            <ul className="list">
              {[...new Set(pending.map((r) => r.courseId))].slice(0, 6).map((courseId) => {
                const rs = pending.filter((r) => r.courseId === courseId);
                return (
                  <li className="list-item" key={courseId}>
                    <div className="list-main">
                      <Link href={`/results?course=${courseId}`} className="list-title">{courseById(db, courseId)?.title}</Link>
                      <div className="list-sub">{[...new Set(rs.map((r) => r.title))].join(", ")}</div>
                    </div>
                    <span className="badge badge-warn">{rs.length} pending</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card" aria-labelledby="recent-title">
          <div className="card-header">
            <h2 id="recent-title">Recently created accounts</h2>
            <Link href="/login-generator#accounts" className="small">All accounts</Link>
          </div>
          {recent.length === 0 ? (
            <EmptyState icon="users" title="No accounts yet" />
          ) : (
            <ul className="list">
              {recent.map((u) => (
                <li className="list-item" key={u.id}>
                  <div className="list-main">
                    <div className="list-title">{u.name}</div>
                    <div className="list-sub">{u.email}{u.batch ? ` · Batch ${u.batch}` : ""}</div>
                  </div>
                  <span className={`badge ${u.role === "teacher" ? "badge-primary" : ""}`}>{u.role === "teacher" ? "Teacher" : "Student"}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
