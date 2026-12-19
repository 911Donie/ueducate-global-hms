const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const pad = (n: number) => String(n).padStart(2, "0");

/** Local calendar date as YYYY-MM-DD. */
export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

/** Parse YYYY-MM-DD as a local date (not UTC). */
export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function isValidISODate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const d = parseISODate(iso);
  return toISODate(d) === iso;
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function formatDate(iso: string): string {
  const d = parseISODate(iso.slice(0, 10));
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Whole days from today to the given date (negative if past). */
export function daysUntil(iso: string): number {
  const ms = parseISODate(iso).getTime() - parseISODate(todayISO()).getTime();
  return Math.round(ms / 86_400_000);
}

export function relativeDue(iso: string): string {
  const n = daysUntil(iso);
  if (n === 0) return "Due today";
  if (n === 1) return "Due tomorrow";
  if (n > 1) return `Due in ${n} days`;
  if (n === -1) return "Was due yesterday";
  return `Was due ${-n} days ago`;
}

/** A two-year programme has four semesters. */
export const SEMESTERS_PER_PROGRAMME = 4;

/**
 * The semester a batch is currently in. The academic year starts in July:
 * Jul–Dec of the start year is semester 1, Jan–Jun is semester 2, and so on.
 * Batches that have not started yet are in semester 1; finished ones stay at the last.
 */
export function currentSemester(batch: string, on = new Date()): number {
  const start = parseInt(batch.slice(0, 4), 10);
  if (!start) return 1;
  const monthsSinceStart = (on.getFullYear() - start) * 12 + (on.getMonth() - 6);
  const sem = Math.floor(monthsSinceStart / 6) + 1;
  return Math.min(SEMESTERS_PER_PROGRAMME, Math.max(1, sem));
}

export function ageOn(dobIso: string, onIso = todayISO()): number {
  const dob = parseISODate(dobIso);
  const on = parseISODate(onIso);
  let age = on.getFullYear() - dob.getFullYear();
  if (on.getMonth() < dob.getMonth() || (on.getMonth() === dob.getMonth() && on.getDate() < dob.getDate())) age--;
  return age;
}
