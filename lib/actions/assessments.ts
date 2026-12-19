"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { mutate, newId, readDB } from "../db";
import { requireStudent, requireTeacher } from "../auth";
import { daysUntil, isValidISODate } from "../dates";
import { fail, num, str, succeed } from "../form";
import type { ActionState, AssessmentType, Question } from "../types";

const TYPES: AssessmentType[] = ["assignment", "quiz", "exam"];

function parseQuestions(raw: string): Question[] | string {
  let data: unknown;
  try {
    data = JSON.parse(raw || "[]");
  } catch {
    return "Quiz questions could not be read.";
  }
  if (!Array.isArray(data) || data.length === 0) return "Add at least one quiz question.";
  const out: Question[] = [];
  for (const [i, q] of data.entries()) {
    const prompt = String(q?.prompt ?? "").trim();
    const options = Array.isArray(q?.options) ? q.options.map((o: unknown) => String(o ?? "").trim()) : [];
    const answer = Number(q?.answer);
    if (!prompt) return `Question ${i + 1} needs a prompt.`;
    if (options.length < 2 || options.some((o: string) => !o)) return `Question ${i + 1} needs at least two filled-in options.`;
    if (!Number.isInteger(answer) || answer < 0 || answer >= options.length) return `Pick the correct answer for question ${i + 1}.`;
    out.push({ id: newId(), prompt, options, answer });
  }
  return out;
}

export async function createAssessment(prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireTeacher();
  const courseId = str(fd, "courseId");
  const type = str(fd, "type") as AssessmentType;
  const title = str(fd, "title");
  const description = str(fd, "description");
  const dueDate = str(fd, "dueDate");

  if (!TYPES.includes(type)) return fail(prev, "Choose an assessment type.");
  if (title.length < 3) return fail(prev, "Enter a title.");
  if (!isValidISODate(dueDate)) return fail(prev, "Pick a valid date.");
  if (daysUntil(dueDate) < 0) return fail(prev, "The date cannot be in the past.");

  let questions: Question[] = [];
  let maxMarks = num(fd, "maxMarks");
  if (type === "quiz") {
    const parsed = parseQuestions(str(fd, "questions"));
    if (typeof parsed === "string") return fail(prev, parsed);
    questions = parsed;
    maxMarks = questions.length; // one mark per question
  } else if (!Number.isFinite(maxMarks) || maxMarks <= 0 || maxMarks > 1000) {
    return fail(prev, "Maximum marks must be between 1 and 1000.");
  }

  const ok = await mutate((db) => {
    const course = db.courses.find((c) => c.id === courseId);
    if (!course || course.teacherId !== user.id) return false;
    db.assessments.push({
      id: newId(), courseId, type, title, description, dueDate, maxMarks, questions,
      createdBy: user.id, createdAt: new Date().toISOString(),
    });
    return true;
  });
  if (!ok) return fail(prev, "Choose one of the courses you teach.");
  revalidatePath("/", "layout");
  return succeed(prev, `“${title}” issued. It now appears on your students' calendars.`);
}

/** Teacher: remove a quiz, assignment or exam (and its submissions) from a course they teach. */
export async function deleteAssessment(id: string, returnTo = "/assessments"): Promise<void> {
  const user = await requireTeacher();
  await mutate((db) => {
    const a = db.assessments.find((x) => x.id === id);
    const course = a && db.courses.find((c) => c.id === a.courseId);
    if (!a || course?.teacherId !== user.id) return;
    db.assessments = db.assessments.filter((x) => x.id !== id);
    db.submissions = db.submissions.filter((s) => s.assessmentId !== id);
  });
  revalidatePath("/", "layout");
  // Only redirect within the assessments section (the value comes from a bound form action).
  redirect(returnTo.startsWith("/assessments") ? returnTo : "/assessments");
}

/** Student: submit a quiz (auto-graded) or an assignment (graded later). */
export async function submitAssessment(id: string, fd: FormData): Promise<void> {
  const user = await requireStudent();
  const db = await readDB();
  const a = db.assessments.find((x) => x.id === id);
  if (!a || a.type === "exam") return;
  if (!db.enrollments.some((e) => e.userId === user.id && e.courseId === a.courseId)) return;
  if (a.type === "quiz" && daysUntil(a.dueDate) < 0) return;

  let answers: number[] = [];
  let response = "";
  let score: number | null = null;
  if (a.type === "quiz") {
    answers = a.questions.map((q) => {
      const v = fd.get(`q_${q.id}`);
      return v === null ? -1 : Number(v);
    });
    score = a.questions.reduce((sum, q, i) => sum + (answers[i] === q.answer ? 1 : 0), 0);
  } else {
    response = str(fd, "response").slice(0, 10_000);
    if (!response) return;
  }

  await mutate((d) => {
    if (d.submissions.some((s) => s.assessmentId === id && s.studentId === user.id)) return;
    d.submissions.push({
      id: newId(), assessmentId: id, studentId: user.id, answers, response, score,
      feedback: "", submittedAt: new Date().toISOString(),
    });
  });
  revalidatePath("/", "layout");
}

/** Teacher: grade an assignment submission. */
export async function gradeSubmission(submissionId: string, fd: FormData): Promise<void> {
  const user = await requireTeacher();
  const score = num(fd, "score");
  const feedback = str(fd, "feedback").slice(0, 1000);
  await mutate((db) => {
    const sub = db.submissions.find((s) => s.id === submissionId);
    const a = sub && db.assessments.find((x) => x.id === sub.assessmentId);
    const course = a && db.courses.find((c) => c.id === a.courseId);
    if (!sub || !a || course?.teacherId !== user.id) return;
    if (!Number.isFinite(score) || score < 0 || score > a.maxMarks) return;
    sub.score = score;
    sub.feedback = feedback;
  });
  revalidatePath("/", "layout");
}
