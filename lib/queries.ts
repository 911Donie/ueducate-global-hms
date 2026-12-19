import type { Announcement, Assessment, Course, DB, SafeUser, Submission } from "./types";
import { currentSemester, daysUntil } from "./dates";
import { MAX_CREDITS_PER_STUDENT } from "./constants";

/** Courses a student is enrolled in, or a teacher teaches. The admin sees every course. */
export function coursesForUser(db: DB, user: SafeUser): Course[] {
  if (user.role === "admin") return db.courses;
  if (user.role === "teacher") return db.courses.filter((c) => c.teacherId === user.id);
  const ids = new Set(db.enrollments.filter((e) => e.userId === user.id).map((e) => e.courseId));
  return db.courses.filter((c) => ids.has(c.id));
}

export function assessmentsForUser(db: DB, user: SafeUser): Assessment[] {
  const ids = new Set(coursesForUser(db, user).map((c) => c.id));
  return db.assessments
    .filter((a) => ids.has(a.courseId))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export function studentsInCourse(db: DB, courseId: string) {
  const ids = new Set(db.enrollments.filter((e) => e.courseId === courseId).map((e) => e.userId));
  return db.users.filter((u) => ids.has(u.id) && u.role === "student");
}

export function courseById(db: DB, id: string) {
  return db.courses.find((c) => c.id === id);
}

export function userName(db: DB, id: string | null) {
  if (!id) return "Unassigned";
  return db.users.find((u) => u.id === id)?.name ?? "Unknown";
}

export function submissionFor(db: DB, assessmentId: string, studentId: string): Submission | undefined {
  return db.submissions.find((s) => s.assessmentId === assessmentId && s.studentId === studentId);
}

export type AssessmentStatus = "upcoming" | "submitted" | "graded" | "overdue" | "closed" | "scheduled" | "done";

export function statusFor(a: Assessment, sub: Submission | undefined): AssessmentStatus {
  const days = daysUntil(a.dueDate);
  if (a.type === "exam") return days >= 0 ? "scheduled" : "done";
  if (sub) return sub.score !== null ? "graded" : "submitted";
  if (days < 0) return a.type === "quiz" ? "closed" : "overdue";
  return "upcoming";
}

export const STATUS_LABEL: Record<AssessmentStatus, string> = {
  upcoming: "Pending",
  submitted: "Submitted",
  graded: "Graded",
  overdue: "Overdue",
  closed: "Closed",
  scheduled: "Scheduled",
  done: "Completed",
};

export function letterGrade(percent: number): string {
  if (percent >= 90) return "A+";
  if (percent >= 80) return "A";
  if (percent >= 70) return "B+";
  if (percent >= 60) return "B";
  if (percent >= 50) return "C";
  if (percent >= 40) return "D";
  return "F";
}

export const pct = (marks: number, max: number) => (max > 0 ? Math.round((marks / max) * 1000) / 10 : 0);

/**
 * A student's credit load for one semester (their current one by default).
 * The limit follows what that semester offers: the credits of every course in
 * it, capped at MAX_CREDITS_PER_STUDENT. So a light semester has a smaller bar.
 */
export function semesterCredits(db: DB, user: SafeUser, semester = currentSemester(user.batch)) {
  const offered = db.courses.filter((c) => c.semester === semester);
  const enrolledIds = new Set(db.enrollments.filter((e) => e.userId === user.id).map((e) => e.courseId));
  const registered = offered.filter((c) => enrolledIds.has(c.id));
  const offeredCredits = offered.reduce((sum, c) => sum + c.credits, 0);
  return {
    semester,
    credits: registered.reduce((sum, c) => sum + c.credits, 0),
    limit: Math.min(MAX_CREDITS_PER_STUDENT, offeredCredits),
    offeredCredits,
    courses: registered.length,
    offeredCourses: offered.length,
  };
}

/** Announcements a user should see, newest first. */
export function announcementsForUser(db: DB, user: SafeUser): Announcement[] {
  const myCourses = new Set(coursesForUser(db, user).map((c) => c.id));
  return db.announcements
    .filter((a) => {
      if (user.role === "admin" || a.authorId === user.id || a.audience === "everyone") return true;
      if (a.audience === "students") return user.role === "student";
      if (a.audience === "teachers") return user.role === "teacher";
      return a.courseIds.some((id) => myCourses.has(id));
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
