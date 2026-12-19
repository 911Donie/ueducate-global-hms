"use server";

import { revalidatePath } from "next/cache";
import { mutate, newId } from "../db";
import { requireAdmin, requireTeacher, requireUser } from "../auth";
import { fail, num, str, succeed } from "../form";
import type { ActionState } from "../types";

/**
 * Teacher: record a student's exam marks. The result stays "pending" (hidden
 * from the student) until the admin publishes it. Entering marks again for the
 * same exam updates the pending entry.
 */
export async function evaluateResult(prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireTeacher();
  const [courseId, studentId] = str(fd, "target").split(":");
  const title = str(fd, "title");
  const marks = num(fd, "marks");
  const maxMarks = num(fd, "maxMarks");
  const remarks = str(fd, "remarks").slice(0, 500);

  if (!courseId || !studentId) return fail(prev, "Choose a student.");
  if (title.length < 2) return fail(prev, "Enter the exam name, e.g. Mid-term.");
  if (!Number.isFinite(maxMarks) || maxMarks <= 0) return fail(prev, "Maximum marks must be greater than 0.");
  if (!Number.isFinite(marks) || marks < 0 || marks > maxMarks) return fail(prev, `Marks must be between 0 and ${maxMarks}.`);

  const outcome = await mutate((db) => {
    const course = db.courses.find((c) => c.id === courseId);
    if (!course || course.teacherId !== user.id) return { error: "not-enrolled" as const };
    if (!db.enrollments.some((e) => e.courseId === courseId && e.userId === studentId)) return { error: "not-enrolled" as const };
    const name = db.users.find((u) => u.id === studentId)?.name ?? "student";
    const now = new Date().toISOString();
    const existing = db.results.find(
      (r) => r.studentId === studentId && r.courseId === courseId && r.title.toLowerCase() === title.toLowerCase(),
    );
    if (existing?.status === "published") return { error: "published" as const, name };
    if (existing) {
      Object.assign(existing, { title, marks, maxMarks, remarks, evaluatedBy: user.id, evaluatedAt: now });
      return { name, updated: true };
    }
    db.results.push({
      id: newId(), studentId, courseId, title, marks, maxMarks, remarks,
      status: "pending", evaluatedBy: user.id, evaluatedAt: now, publishedBy: null, publishedAt: null,
    });
    return { name, updated: false };
  });

  if (outcome.error === "not-enrolled") return fail(prev, "That student is not enrolled in one of your courses.");
  if (outcome.error === "published") return fail(prev, `“${title}” for ${outcome.name} is already published. Ask the admin to unpublish it before changing the marks.`);
  revalidatePath("/", "layout");
  return succeed(prev, `Marks ${outcome.updated ? "updated" : "saved"} for ${outcome.name}. The admin will publish them to the student.`);
}

/** Teacher: remove a result they evaluated that has not been published yet. Admin: remove any result. */
export async function deleteResult(id: string): Promise<void> {
  const user = await requireUser();
  await mutate((db) => {
    const r = db.results.find((x) => x.id === id);
    if (!r) return;
    if (user.role === "teacher") {
      const course = db.courses.find((c) => c.id === r.courseId);
      if (r.status !== "pending" || course?.teacherId !== user.id) return;
    } else if (user.role !== "admin") return;
    db.results = db.results.filter((x) => x.id !== id);
  });
  revalidatePath("/", "layout");
}

/**
 * Admin: publish pending results. With ids = null, publishes every pending
 * result, limited to one course when courseId is not "". Bind both arguments
 * when using it as a form action (the form's FormData arrives after them).
 */
export async function publishResults(ids: string[] | null, courseId: string): Promise<void> {
  const admin = await requireAdmin();
  const wanted = ids && new Set(ids);
  const now = new Date().toISOString();
  await mutate((db) => {
    for (const r of db.results) {
      if (r.status !== "pending") continue;
      if (wanted && !wanted.has(r.id)) continue;
      if (courseId && r.courseId !== courseId) continue;
      r.status = "published";
      r.publishedBy = admin.id;
      r.publishedAt = now;
    }
  });
  revalidatePath("/", "layout");
}

/** Admin: hide a published result from the student again so the teacher can correct it. */
export async function unpublishResult(id: string): Promise<void> {
  await requireAdmin();
  await mutate((db) => {
    const r = db.results.find((x) => x.id === id);
    if (!r || r.status !== "published") return;
    r.status = "pending";
    r.publishedBy = null;
    r.publishedAt = null;
  });
  revalidatePath("/", "layout");
}
