"use server";

import { revalidatePath } from "next/cache";
import { mutate, newId } from "../db";
import { requireAdmin } from "../auth";
import { hashPassword } from "../password";
import { BATCHES, DEFAULT_PASSWORD, MAX_BULK_ACCOUNTS, SEX_OPTIONS } from "../constants";
import { isValidISODate, toISODate } from "../dates";
import { EMAIL_RE, PHONE_RE, fail, str, succeed } from "../form";
import { readSpreadsheet } from "../spreadsheet";
import type { ActionState, MemberRole, Sex, User } from "../types";

const MAX_UPLOAD_BYTES = 900 * 1024; // stays under the 1 MB server-action body limit

type AccountInput = Record<"role" | "name" | "email" | "batch" | "phone" | "dob" | "sex", string>;
type NewAccount = Omit<User, "id" | "passwordHash" | "createdAt" | "createdBy">;

/* ---------------- Normalising what the admin typed or uploaded ---------------- */

function normRole(v: string): MemberRole | null {
  const k = v.trim().toLowerCase();
  if (["student", "students", "s"].includes(k)) return "student";
  if (["teacher", "teachers", "t", "professor", "faculty", "staff"].includes(k)) return "teacher";
  return null;
}

/** Accepts "2026-2028", "2026 – 2028", "2026/28" or just the start year "2026". */
function normBatch(v: string): string | null {
  const m = v.trim().match(/^(\d{4})(?:\s*[-–—/]\s*(\d{2}|\d{4}))?$/);
  if (!m) return null;
  const batch = `${m[1]}-${Number(m[1]) + 2}`;
  if (m[2] && !batch.endsWith(m[2])) return null;
  return BATCHES.includes(batch) ? batch : null;
}

/** Accepts YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY or an Excel date number. */
function normDob(v: string): string | null {
  const s = v.trim();
  if (!s) return "";
  if (isValidISODate(s)) return s;
  const dmy = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmy) {
    const iso = `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
    return isValidISODate(iso) ? iso : null;
  }
  if (/^\d{4,5}(\.\d+)?$/.test(s)) {
    // Excel stores dates as days since 1899-12-30.
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 86_400_000);
    return toISODate(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  }
  return null;
}

function normSex(v: string): Sex | null {
  const k = v.trim().toLowerCase();
  if (!k) return "";
  if (k === "m" || k === "male") return "Male";
  if (k === "f" || k === "female") return "Female";
  return SEX_OPTIONS.find((o) => o.toLowerCase() === k) ?? null;
}

/** Validate one account. Returns the cleaned account, or an error message. */
function validate(input: AccountInput): NewAccount | string {
  const role = normRole(input.role);
  const name = input.name.trim().replace(/\s+/g, " ");
  const email = input.email.trim().toLowerCase();
  const phone = input.phone.replace(/[\s\-()]/g, "");
  const dob = normDob(input.dob);
  const sex = normSex(input.sex);
  const batch = input.batch.trim() ? normBatch(input.batch) : "";

  if (!role) return `Account type must be student or teacher (got “${input.role}”).`;
  if (name.length < 2 || name.length > 80) return "Name must be 2–80 characters.";
  if (!EMAIL_RE.test(email)) return `“${input.email}” is not a valid email address.`;
  if (batch === null) return `Batch “${input.batch}” is not valid. Use a two-year batch such as ${BATCHES[5]}.`;
  if (role === "student" && !batch) return "Students need a batch year, e.g. 2026-2028.";
  if (phone && !PHONE_RE.test(phone)) return `Phone “${input.phone}” must be 10–15 digits, optional +.`;
  if (dob === null) return `Date of birth “${input.dob}” is not a valid date (use YYYY-MM-DD).`;
  if (sex === null) return `Sex “${input.sex}” should be Male, Female, Other or Prefer not to say.`;
  return { role, name, email, phone, dob, sex, batch };
}

/** Add accounts in one write, skipping emails that already exist. */
async function insertAccounts(adminId: string, accounts: { line: string; account: NewAccount }[]) {
  // Every generated account shares the same temporary password, so hash it once.
  const passwordHash = hashPassword(DEFAULT_PASSWORD);
  const now = new Date().toISOString();
  return mutate((db) => {
    const taken = new Set(db.users.map((u) => u.email));
    const created: User[] = [];
    const skipped: string[] = [];
    for (const { line, account } of accounts) {
      if (taken.has(account.email)) {
        skipped.push(`${line}: ${account.email} already has an account.`);
        continue;
      }
      taken.add(account.email);
      const user: User = { ...account, id: newId(), passwordHash, createdAt: now, createdBy: adminId };
      db.users.push(user);
      created.push(user);
    }
    return { created, skipped };
  });
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/* ---------------- Actions ---------------- */

export async function createAccount(prev: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const result = validate({
    role: str(fd, "role"), name: str(fd, "name"), email: str(fd, "email"), batch: str(fd, "batch"),
    phone: str(fd, "phone"), dob: str(fd, "dob"), sex: str(fd, "sex"),
  });
  if (typeof result === "string") return fail(prev, result);

  const { created } = await insertAccounts(admin.id, [{ line: "", account: result }]);
  if (created.length === 0) return fail(prev, `An account with ${result.email} already exists.`);
  revalidatePath("/", "layout");
  return succeed(prev, `${result.role === "teacher" ? "Teacher" : "Student"} account created for ${result.name}. They can log in with ${result.email} and the password “${DEFAULT_PASSWORD}”.`);
}

const HEADER_ALIASES: Record<keyof AccountInput, string[]> = {
  name: ["name", "fullname", "studentname", "teachername"],
  email: ["email", "emailaddress", "emailid", "mail"],
  batch: ["batch", "batchyear", "year"],
  phone: ["phone", "phonenumber", "mobile", "mobilenumber", "contact", "contactnumber"],
  dob: ["dob", "dateofbirth", "birthdate", "birthday"],
  sex: ["sex", "gender"],
  role: ["role", "type", "accounttype"],
};

export async function bulkCreateAccounts(prev: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const defaultRole = normRole(str(fd, "role"));
  const file = fd.get("file");

  if (!defaultRole) return fail(prev, "Choose whether these are student or teacher accounts.");
  if (!(file instanceof File) || file.size === 0) return fail(prev, "Choose a CSV or Excel (.xlsx) file to upload.");
  if (file.size > MAX_UPLOAD_BYTES) return fail(prev, "That file is larger than 900 KB. Split it into smaller files.");

  let rows: string[][];
  try {
    rows = readSpreadsheet(file.name, Buffer.from(await file.arrayBuffer()));
  } catch (err) {
    return fail(prev, err instanceof Error ? err.message : "Could not read that file.");
  }
  if (rows.length < 2) return fail(prev, "The file needs a header row and at least one row of data.");

  // Match columns by their header, in any order.
  const headers = rows[0].map((h) => h.toLowerCase().replace(/[^a-z]/g, ""));
  const col = Object.fromEntries(
    Object.entries(HEADER_ALIASES).map(([key, aliases]) => [key, headers.findIndex((h) => aliases.includes(h))]),
  ) as Record<keyof AccountInput, number>;
  if (col.name < 0 || col.email < 0) {
    return fail(prev, "The first row must contain column headings, including at least “name” and “email”. Download the template to see the layout.");
  }

  const dataRows = rows.slice(1);
  if (dataRows.length > MAX_BULK_ACCOUNTS) return fail(prev, `One upload can create at most ${MAX_BULK_ACCOUNTS} accounts.`);

  const valid: { line: string; account: NewAccount }[] = [];
  const problems: string[] = [];
  const seen = new Set<string>();
  dataRows.forEach((r, i) => {
    const cell = (key: keyof AccountInput) => (col[key] >= 0 ? r[col[key]] ?? "" : "");
    const line = `Row ${i + 2}`;
    const result = validate({
      role: cell("role") || defaultRole,
      name: cell("name"), email: cell("email"), batch: cell("batch"),
      phone: cell("phone"), dob: cell("dob"), sex: cell("sex"),
    });
    if (typeof result === "string") problems.push(`${line}: ${result}`);
    else if (seen.has(result.email)) problems.push(`${line}: ${result.email} appears more than once in the file.`);
    else {
      seen.add(result.email);
      valid.push({ line, account: result });
    }
  });

  const { created, skipped } = valid.length ? await insertAccounts(admin.id, valid) : { created: [], skipped: [] };
  const details = [...problems, ...skipped];
  if (created.length) revalidatePath("/", "layout");

  const students = created.filter((u) => u.role === "student").length;
  const teachers = created.length - students;
  const summary = created.length
    ? `Created ${[students && plural(students, "student account"), teachers && plural(teachers, "teacher account")].filter(Boolean).join(" and ")}. Everyone can log in with their email and the password “${DEFAULT_PASSWORD}”.`
    : "No accounts were created.";
  const note = details.length ? ` ${plural(details.length, "row")} skipped (listed below).` : "";

  if (!created.length) return { ...fail(prev, summary + note), details };
  return { ...succeed(prev, summary + note), details };
}

/** Set an account's password back to the default and sign it out everywhere. */
export async function resetAccountPassword(userId: string): Promise<void> {
  await requireAdmin();
  const passwordHash = hashPassword(DEFAULT_PASSWORD);
  await mutate((db) => {
    const user = db.users.find((u) => u.id === userId && u.role !== "admin");
    if (!user) return;
    user.passwordHash = passwordHash;
    db.sessions = db.sessions.filter((s) => s.userId !== userId);
  });
  revalidatePath("/login-generator");
}

/** Remove a student or teacher and their personal records. Courses they taught become unassigned. */
export async function deleteAccount(userId: string): Promise<void> {
  await requireAdmin();
  await mutate((db) => {
    const user = db.users.find((u) => u.id === userId && u.role !== "admin");
    if (!user) return;
    db.users = db.users.filter((u) => u.id !== userId);
    db.sessions = db.sessions.filter((s) => s.userId !== userId);
    db.enrollments = db.enrollments.filter((e) => e.userId !== userId);
    db.submissions = db.submissions.filter((s) => s.studentId !== userId);
    db.results = db.results.filter((r) => r.studentId !== userId);
    for (const c of db.courses) if (c.teacherId === userId) c.teacherId = null;
  });
  revalidatePath("/", "layout");
}
