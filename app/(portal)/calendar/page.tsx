import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { readDB } from "@/lib/db";
import { assessmentsForUser, courseById, statusFor, submissionFor } from "@/lib/queries";
import { MONTHS_LONG, formatDate, relativeDue, toISODate, todayISO } from "@/lib/dates";
import { DatePill, EmptyState, PageHeader, StatusBadge, TypeBadge } from "@/components/ui";
import { Icon } from "@/components/Icon";
import type { Assessment } from "@/lib/types";

export const metadata: Metadata = {
  title: "Calendar",
  description: "Monthly academic calendar showing every assignment, quiz and exam on its due date.",
  alternates: { canonical: "/calendar" },
};

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthKey = (y: number, m: number) => `${y}-${String(m + 1).padStart(2, "0")}`;

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const user = await requireMember();
  const db = await readDB();
  const today = todayISO();

  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth();
  if (m && /^\d{4}-\d{2}$/.test(m)) {
    const [y, mo] = m.split("-").map(Number);
    if (mo >= 1 && mo <= 12 && y > 1970 && y < 3000) { year = y; month = mo - 1; }
  }

  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // Monday-first grid
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cellCount = Math.ceil((offset + daysInMonth) / 7) * 7;
  const cells = Array.from({ length: cellCount }, (_, i) => new Date(year, month, 1 - offset + i));

  const byDate = new Map<string, Assessment[]>();
  for (const a of assessmentsForUser(db, user)) {
    const list = byDate.get(a.dueDate) ?? [];
    list.push(a);
    byDate.set(a.dueDate, list);
  }

  const prev = new Date(year, month - 1, 1);
  const next = new Date(year, month + 1, 1);
  const thisMonth = monthKey(year, month);
  const monthItems = [...byDate.entries()]
    .filter(([d]) => d.startsWith(thisMonth))
    .sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([, list]) => list);

  return (
    <div className="stack" style={{ gap: 24 }}>
      <PageHeader
        title="Calendar"
        description={
          user.role === "student"
            ? "Every assessment your teachers issue is placed on its due date."
            : "Assessments you have issued, shown on their dates."
        }
        actions={
          <div className="legend" aria-label="Legend">
            <span><i className="dot assignment" /> Assignment</span>
            <span><i className="dot quiz" /> Quiz</span>
            <span><i className="dot exam" /> Exam</span>
          </div>
        }
      />

      <div className="split split-wide">
        <section className="card" aria-labelledby="cal-title" style={{ overflow: "hidden" }}>
          <div className="cal-toolbar">
            <h2 id="cal-title">{MONTHS_LONG[month]} {year}</h2>
            <nav className="row" style={{ gap: 6 }} aria-label="Change month">
              <Link href={`/calendar?m=${monthKey(prev.getFullYear(), prev.getMonth())}`} className="btn btn-secondary btn-sm" aria-label={`Previous month, ${MONTHS_LONG[prev.getMonth()]}`}>
                <Icon name="chevronLeft" size={18} />
              </Link>
              <Link href="/calendar" className="btn btn-secondary btn-sm">Today</Link>
              <Link href={`/calendar?m=${monthKey(next.getFullYear(), next.getMonth())}`} className="btn btn-secondary btn-sm" aria-label={`Next month, ${MONTHS_LONG[next.getMonth()]}`}>
                <Icon name="chevronRight" size={18} />
              </Link>
            </nav>
          </div>

          <div className="cal-grid" role="grid" aria-labelledby="cal-title">
            <div role="row" style={{ display: "contents" }}>
              {DOW.map((d) => <div className="cal-dow" role="columnheader" key={d}>{d}</div>)}
            </div>
            {Array.from({ length: cellCount / 7 }, (_, w) => (
              <div role="row" key={w} style={{ display: "contents" }}>
                {cells.slice(w * 7, w * 7 + 7).map((d) => {
                  const iso = toISODate(d);
                  const events = byDate.get(iso) ?? [];
                  const outside = d.getMonth() !== month;
                  return (
                    <div
                      key={iso}
                      role="gridcell"
                      className={`cal-cell${outside ? " outside" : ""}${iso === today ? " today" : ""}`}
                      aria-label={`${formatDate(iso)}${events.length ? `, ${events.length} due` : ""}`}
                    >
                      <span className="cal-day" aria-hidden="true">{d.getDate()}</span>
                      {events.slice(0, 3).map((a) => (
                        <Link key={a.id} href={`/assessments/${a.id}`} className={`cal-event ${a.type}`} title={`${a.title} (${courseById(db, a.courseId)?.title})`}>
                          {a.title}
                        </Link>
                      ))}
                      {events.length > 3 && <span className="small muted">+{events.length - 3} more</span>}
                      {events.length > 0 && (
                        <span className="cal-dots" aria-hidden="true">
                          {events.map((a) => <i key={a.id} className={`dot ${a.type}`} />)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </section>

        <section className="card" aria-labelledby="agenda-title">
          <div className="card-header">
            <h2 id="agenda-title">{MONTHS_LONG[month]} agenda</h2>
            <span className="badge">{monthItems.length}</span>
          </div>
          {monthItems.length === 0 ? (
            <EmptyState icon="calendar" title="Nothing scheduled"><p>No assessments fall in this month.</p></EmptyState>
          ) : (
            <ul className="list">
              {monthItems.map((a) => (
                <li className="list-item" key={a.id} style={{ padding: "12px 18px" }}>
                  <DatePill iso={a.dueDate} />
                  <div className="list-main">
                    <Link href={`/assessments/${a.id}`} className="list-title">{a.title}</Link>
                    <div className="list-sub">{courseById(db, a.courseId)?.title} · {relativeDue(a.dueDate)}</div>
                    <div className="row" style={{ gap: 6, marginTop: 6 }}>
                      <TypeBadge type={a.type} />
                      {user.role === "student" && <StatusBadge status={statusFor(a, submissionFor(db, a.id, user.id))} />}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
