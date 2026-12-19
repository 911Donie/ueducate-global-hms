"use server";

import { revalidatePath } from "next/cache";
import { mutate, newId } from "../db";
import { requireUser } from "../auth";
import { fail, str, succeed } from "../form";
import type { ActionState, AnnouncementAudience } from "../types";

const ADMIN_AUDIENCES: AnnouncementAudience[] = ["everyone", "students", "teachers"];

/** Admin or teacher: post an announcement to the dashboard. */
export async function postAnnouncement(prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (user.role === "student") return fail(prev, "Only teachers and the admin can post announcements.");
  const title = str(fd, "title").slice(0, 120);
  const body = str(fd, "body").slice(0, 2000);
  if (title.length < 3) return fail(prev, "Give the announcement a short title.");
  if (!body) return fail(prev, "Write the announcement message.");

  let audience: AnnouncementAudience;
  let courseIds: string[] = [];
  if (user.role === "admin") {
    audience = str(fd, "audience") as AnnouncementAudience;
    if (!ADMIN_AUDIENCES.includes(audience)) return fail(prev, "Choose who should see this.");
  } else {
    audience = "courses";
    courseIds = [...new Set(fd.getAll("courseIds").map(String))];
    if (courseIds.length === 0) return fail(prev, "Tick at least one of your courses.");
  }

  const ok = await mutate((db) => {
    if (user.role === "teacher" && !courseIds.every((id) => db.courses.some((c) => c.id === id && c.teacherId === user.id))) return false;
    db.announcements.push({ id: newId(), title, body, audience, courseIds, authorId: user.id, createdAt: new Date().toISOString() });
    return true;
  });
  if (!ok) return fail(prev, "You can only post to courses you teach.");
  revalidatePath("/dashboard");
  return succeed(prev, "Announcement posted.");
}

/** Remove an announcement: its author, or the admin. */
export async function deleteAnnouncement(id: string): Promise<void> {
  const user = await requireUser();
  await mutate((db) => {
    const a = db.announcements.find((x) => x.id === id);
    if (!a || (a.authorId !== user.id && user.role !== "admin")) return;
    db.announcements = db.announcements.filter((x) => x.id !== id);
  });
  revalidatePath("/dashboard");
}
