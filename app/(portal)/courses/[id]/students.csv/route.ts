import { getCurrentUser } from "@/lib/auth";
import { readDB } from "@/lib/db";

/** Escape a value for CSV, and stop spreadsheet apps from running it as a formula. */
const cell = (v: string) => {
  // Phone numbers like "+91 98…" are fine; anything else starting with = + - @ is neutralised.
  const looksLikeFormula = /^[=@\t\r]/.test(v) || (/^[+-]/.test(v) && !/^[+-][\d\s]+$/.test(v));
  const safe = looksLikeFormula ? `'${v}` : v;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** Teacher: download the enrolled-student list of a course they teach. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user || user.role !== "teacher") return new Response("Not found", { status: 404 });
  const db = await readDB();
  const course = db.courses.find((c) => c.id === id);
  if (!course || course.teacherId !== user.id) return new Response("Not found", { status: 404 });

  const rows = db.enrollments
    .filter((e) => e.courseId === id)
    .map((e) => ({ e, s: db.users.find((u) => u.id === e.userId && u.role === "student") }))
    .filter((x) => x.s)
    .sort((a, b) => a.s!.name.localeCompare(b.s!.name))
    .map(({ e, s }, i) => [String(i + 1), s!.name, s!.email, s!.phone, s!.batch, e.enrolledAt.slice(0, 10)]);

  const csv = [["No", "Name", "Email", "Phone", "Batch", "Registered on"], ...rows]
    .map((r) => r.map(cell).join(","))
    .join("\r\n");
  return new Response("\uFEFF" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${course.code}-students.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
