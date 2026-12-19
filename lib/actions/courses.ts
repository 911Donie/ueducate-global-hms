"use server";

import { revalidatePath } from "next/cache";
import { mutate, newId } from "../db";
import { requireAdmin, requireUser } from "../auth";
import { removeResourceFiles } from "../uploads";
import { semesterCredits } from "../queries";
import { SEMESTERS_PER_PROGRAMME, currentSemester } from "../dates";
import { fail, num, str, succeed } from "../form";
import type { ActionState } from "../types";

/** Student: register for / drop a course. */
export async function toggleEnrollment(courseId: string): Promise<void> {
  const user = await requireUser();
  if (user.role !== "student") return;
  await mutate((db) => {
    const i = db.enrollments.findIndex((e) => e.userId === user.id && e.courseId === courseId);
    if (i >= 0) {
      db.enrollments.splice(i, 1);
      return;
    }
    const course = db.courses.find((c) => c.id === courseId);
    // Students may only register for their current semester (dropping is always allowed).
    if (!course || course.semester !== currentSemester(user.batch)) return;
    // Only this semester's courses count towards this semester's limit.
    const load = semesterCredits(db, user, course.semester);
    if (load.credits + course.credits > load.limit) return;
    db.enrollments.push({ userId: user.id, courseId, enrolledAt: new Date().toISOString() });
  });
  revalidatePath("/", "layout");
}

/** Admin: assign a teacher to a course, or leave it unassigned (teacherId ""). */
export async function assignTeacher(courseId: string, fd: FormData): Promise<void> {
  await requireAdmin();
  const teacherId = str(fd, "teacherId");
  await mutate((db) => {
    const course = db.courses.find((c) => c.id === courseId);
    if (!course) return;
    if (teacherId && !db.users.some((u) => u.id === teacherId && u.role === "teacher")) return;
    course.teacherId = teacherId || null;
  });
  revalidatePath("/", "layout");
}

/** Admin: create a course, optionally assigning its teacher straight away. */
export async function createCourse(prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const code = str(fd, "code").toUpperCase();
  const title = str(fd, "title");
  const description = str(fd, "description");
  const semester = num(fd, "semester");
  const credits = num(fd, "credits");
  const teacherId = str(fd, "teacherId");

  if (!/^[A-Z]{2,4}\d{3}$/.test(code)) return fail(prev, "Course code should look like HM105.");
  if (title.length < 3) return fail(prev, "Enter a course title.");
  if (!Number.isInteger(semester) || semester < 1 || semester > SEMESTERS_PER_PROGRAMME)
    return fail(prev, `Semester must be 1–${SEMESTERS_PER_PROGRAMME}.`);
  if (!Number.isInteger(credits) || credits < 1 || credits > 6) return fail(prev, "Credits must be 1–6.");

  const outcome = await mutate((db) => {
    if (db.courses.some((c) => c.code === code)) return "duplicate";
    const teacher = teacherId ? db.users.find((u) => u.id === teacherId && u.role === "teacher") : undefined;
    if (teacherId && !teacher) return "no-teacher";
    db.courses.push({
      id: newId(), code, title, description, semester, credits,
      teacherId: teacher?.id ?? null, createdAt: new Date().toISOString(),
    });
    return teacher?.name ?? "";
  });
  if (outcome === "duplicate") return fail(prev, `A course with code ${code} already exists.`);
  if (outcome === "no-teacher") return fail(prev, "That teacher account no longer exists.");
  revalidatePath("/", "layout");
  return succeed(prev, outcome ? `${code} created and assigned to ${outcome}.` : `${code} created. Assign a teacher from the list below.`);
}

/** Admin: remove a course with everything attached to it. */
export async function deleteCourse(courseId: string): Promise<void> {
  await requireAdmin();
  const resourceIds = await mutate((db) => {
    if (!db.courses.some((c) => c.id === courseId)) return [];
    const assessmentIds = new Set(db.assessments.filter((a) => a.courseId === courseId).map((a) => a.id));
    const resources = db.resources.filter((r) => r.courseId === courseId).map((r) => r.id);
    db.courses = db.courses.filter((c) => c.id !== courseId);
    db.enrollments = db.enrollments.filter((e) => e.courseId !== courseId);
    db.assessments = db.assessments.filter((a) => a.courseId !== courseId);
    db.submissions = db.submissions.filter((s) => !assessmentIds.has(s.assessmentId));
    db.results = db.results.filter((r) => r.courseId !== courseId);
    db.resources = db.resources.filter((r) => r.courseId !== courseId);
    for (const a of db.announcements) a.courseIds = a.courseIds.filter((id) => id !== courseId);
    db.announcements = db.announcements.filter((a) => a.audience !== "courses" || a.courseIds.length > 0);
    return resources;
  });
  await Promise.all(resourceIds.map(removeResourceFiles));
  revalidatePath("/", "layout");
}
