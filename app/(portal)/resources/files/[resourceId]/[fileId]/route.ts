import { getCurrentUser } from "@/lib/auth";
import { readDB } from "@/lib/db";
import { readResourceFile } from "@/lib/uploads";

/**
 * Download a document attached to a resource. Only the course's teacher, its
 * enrolled students and the admin may fetch it. Files are always sent as
 * attachments so the browser never runs them as a page.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ resourceId: string; fileId: string }> }) {
  const { resourceId, fileId } = await params;
  const notFound = () => new Response("Not found", { status: 404 });
  const user = await getCurrentUser();
  if (!user) return notFound();

  const db = await readDB();
  const resource = db.resources.find((r) => r.id === resourceId);
  const meta = resource?.files?.find((f) => f.id === fileId);
  if (!resource || !meta) return notFound();
  const course = db.courses.find((c) => c.id === resource.courseId);
  const allowed =
    user.role === "admin" ||
    (user.role === "teacher" && course?.teacherId === user.id) ||
    (user.role === "student" && db.enrollments.some((e) => e.userId === user.id && e.courseId === resource.courseId));
  if (!allowed) return notFound();

  const data = await readResourceFile(resourceId, fileId);
  if (!data) return notFound();
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": meta.type,
      "Content-Length": String(data.length),
      "Content-Disposition": `attachment; filename="${meta.name.replace(/[^\x20-\x7e]|"/g, "_")}"; filename*=UTF-8''${encodeURIComponent(meta.name)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
