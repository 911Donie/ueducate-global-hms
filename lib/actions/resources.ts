"use server";

import { revalidatePath } from "next/cache";
import { mutate, newId } from "../db";
import { requireTeacher } from "../auth";
import { fail, isSafeUrl, str, succeed } from "../form";
import {
  DOCUMENT_TYPES, MAX_DOCUMENTS, MAX_DOCUMENT_BYTES, MAX_TOTAL_BYTES,
  extensionOf, formatBytes, removeResourceFiles, saveResourceFiles,
} from "../uploads";
import type { ActionState, ResourceFile, ResourceKind } from "../types";

const KINDS: ResourceKind[] = ["link", "document", "video", "note"];

export async function addResource(prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireTeacher();
  const courseId = str(fd, "courseId");
  const title = str(fd, "title");
  const kind = str(fd, "kind") as ResourceKind;
  const url = str(fd, "url");
  const description = str(fd, "description").slice(0, 2000);
  // Browsers send one empty entry when no file was picked; ignore those.
  const uploads = kind === "document"
    ? fd.getAll("files").filter((f): f is File => f instanceof File && f.size > 0)
    : [];

  if (title.length < 3) return fail(prev, "Enter a title.");
  if (!KINDS.includes(kind)) return fail(prev, "Choose a resource type.");
  if (url && !isSafeUrl(url)) return fail(prev, "The link must start with http:// or https://.");
  if ((kind === "link" || kind === "video") && !url) return fail(prev, "Links and videos need a URL.");
  if (kind === "note" && !description) return fail(prev, "Write the note in the description box.");
  if (kind === "document") {
    if (uploads.length === 0 && !url) return fail(prev, "Attach at least one document (or give a shared-drive link).");
    if (uploads.length > MAX_DOCUMENTS) return fail(prev, `You can attach at most ${MAX_DOCUMENTS} documents. You picked ${uploads.length}.`);
    const bad = uploads.find((f) => !DOCUMENT_TYPES[extensionOf(f.name)]);
    if (bad) return fail(prev, `“${bad.name}” is not a supported document. Use PDF, Word, PowerPoint, Excel, text or image files.`);
    const big = uploads.find((f) => f.size > MAX_DOCUMENT_BYTES);
    if (big) return fail(prev, `“${big.name}” is ${formatBytes(big.size)}. Each document must be under ${formatBytes(MAX_DOCUMENT_BYTES)}.`);
    const total = uploads.reduce((s, f) => s + f.size, 0);
    if (total > MAX_TOTAL_BYTES) return fail(prev, `These documents add up to ${formatBytes(total)}. The limit is ${formatBytes(MAX_TOTAL_BYTES)} per upload.`);
  }

  const resourceId = newId();
  const files = await Promise.all(uploads.map(async (f) => ({
    meta: {
      id: newId(),
      name: f.name.replace(/[\\/\0]/g, "_").slice(0, 200),
      size: f.size,
      type: DOCUMENT_TYPES[extensionOf(f.name)],
    } satisfies ResourceFile,
    data: Buffer.from(await f.arrayBuffer()),
  })));

  // Check the course before writing anything to disk.
  const ok = await mutate((db) => {
    const course = db.courses.find((c) => c.id === courseId);
    return !!course && course.teacherId === user.id;
  });
  if (!ok) return fail(prev, "Choose one of the courses you teach.");

  if (files.length) await saveResourceFiles(resourceId, files);
  await mutate((db) => {
    db.resources.push({
      id: resourceId, courseId, title, kind, url, description,
      files: files.map((f) => f.meta),
      createdBy: user.id, createdAt: new Date().toISOString(),
    });
  });
  revalidatePath("/", "layout");
  const attached = files.length ? ` with ${files.length} document${files.length === 1 ? "" : "s"}` : "";
  return succeed(prev, `“${title}” shared with your students${attached}.`);
}

export async function deleteResource(id: string): Promise<void> {
  const user = await requireTeacher();
  const removed = await mutate((db) => {
    const r = db.resources.find((x) => x.id === id);
    const course = r && db.courses.find((c) => c.id === r.courseId);
    if (!r || course?.teacherId !== user.id) return false;
    db.resources = db.resources.filter((x) => x.id !== id);
    return true;
  });
  if (removed) await removeResourceFiles(id);
  revalidatePath("/", "layout");
}
