import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import type { AssessmentType } from "@/lib/types";
import type { AssessmentStatus } from "@/lib/queries";
import { STATUS_LABEL } from "@/lib/queries";
import { MONTHS_LONG, parseISODate } from "@/lib/dates";

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="row">{actions}</div>}
    </header>
  );
}

export function EmptyState({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <span className="empty-icon"><Icon name={icon} size={24} /></span>
      <h3>{title}</h3>
      {children}
    </div>
  );
}

const TYPE_LABEL: Record<AssessmentType, string> = { assignment: "Assignment", quiz: "Quiz", exam: "Exam" };

export function TypeBadge({ type }: { type: AssessmentType }) {
  return <span className={`badge badge-${type}`}>{TYPE_LABEL[type]}</span>;
}

const STATUS_CLASS: Record<AssessmentStatus, string> = {
  upcoming: "badge-warn",
  submitted: "badge-primary",
  graded: "badge-success",
  overdue: "badge-danger",
  closed: "",
  scheduled: "badge-warn",
  done: "",
};

export function StatusBadge({ status }: { status: AssessmentStatus }) {
  return <span className={`badge ${STATUS_CLASS[status]}`}>{STATUS_LABEL[status]}</span>;
}

export function DatePill({ iso }: { iso: string }) {
  const d = parseISODate(iso);
  return (
    <span className="date-pill" aria-hidden="true">
      <b>{d.getDate()}</b>
      <span>{MONTHS_LONG[d.getMonth()].slice(0, 3)}</span>
    </span>
  );
}
