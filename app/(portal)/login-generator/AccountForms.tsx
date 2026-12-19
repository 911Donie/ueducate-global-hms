"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { ActionForm } from "@/components/ActionForm";
import { Icon } from "@/components/Icon";
import { bulkCreateAccounts, createAccount } from "@/lib/actions/admin";
import { BATCHES, SEX_OPTIONS } from "@/lib/constants";
import type { MemberRole } from "@/lib/types";

type Mode = "single" | "bulk";

const TABS: { role: MemberRole; label: string; icon: "student" | "teacher" }[] = [
  { role: "student", label: "Student accounts", icon: "student" },
  { role: "teacher", label: "Teacher accounts", icon: "teacher" },
];

/**
 * Admin: one card with a tab per account type (Student, Teacher) and a
 * dropdown choosing between creating one account or many from a file.
 * Every tab and mode keeps its own form, so typed values survive switching.
 */
export function AccountCreator() {
  const [role, setRole] = useState<MemberRole>("student");
  const [mode, setMode] = useState<Mode>("single");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Arrow keys, Home and End move between tabs, as in a browser.
  function onTabKey(e: KeyboardEvent, index: number) {
    let next = index;
    if (e.key === "ArrowRight") next = (index + 1) % TABS.length;
    else if (e.key === "ArrowLeft") next = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = TABS.length - 1;
    else return;
    e.preventDefault();
    setRole(TABS[next].role);
    tabRefs.current[next]?.focus();
  }

  return (
    <section className="card tabbed-card" aria-label="Create accounts">
      <div className="tab-strip" role="tablist" aria-label="Account type">
        {TABS.map((t, i) => {
          const active = t.role === role;
          return (
            <button
              key={t.role}
              ref={(el) => { tabRefs.current[i] = el; }}
              type="button"
              role="tab"
              id={`tab-${t.role}`}
              aria-selected={active}
              aria-controls={`panel-${t.role}`}
              tabIndex={active ? 0 : -1}
              className="tab"
              onClick={() => setRole(t.role)}
              onKeyDown={(e) => onTabKey(e, i)}
            >
              <Icon name={t.icon} size={18} /> {t.label}
            </button>
          );
        })}
      </div>

      {TABS.map((t) => (
        <div
          key={t.role}
          role="tabpanel"
          id={`panel-${t.role}`}
          aria-labelledby={`tab-${t.role}`}
          hidden={t.role !== role}
          className="card-body stack"
          style={{ gap: 20 }}
        >
          <div className="field mode-field">
            <label htmlFor={`mode-${t.role}`}>How do you want to add {t.role}s?</label>
            <select
              id={`mode-${t.role}`}
              className="select"
              value={mode}
              onChange={(e) => setMode(e.target.value as Mode)}
            >
              <option value="single">One {t.role} account</option>
              <option value="bulk">Many {t.role} accounts from a CSV or Excel file</option>
            </select>
          </div>

          <div hidden={mode !== "single"}><SingleAccountForm role={t.role} /></div>
          <div hidden={mode !== "bulk"}><BulkUploadForm role={t.role} /></div>
        </div>
      ))}
    </section>
  );
}

/** Create one account of the given type. */
function SingleAccountForm({ role }: { role: MemberRole }) {
  const isTeacher = role === "teacher";
  const today = new Date().toISOString().slice(0, 10);
  const id = (field: string) => `${role}-${field}`;

  return (
    <ActionForm action={createAccount} submitLabel={`Create ${role} account`} pendingLabel="Creating…">
      <input type="hidden" name="role" value={role} />
      <div className="form-grid">
        <div className="field full">
          <label htmlFor={id("name")}>Full name</label>
          <input id={id("name")} name="name" className="input" required minLength={2} maxLength={80}
            placeholder={isTeacher ? "e.g. Prof. Anita Rao" : "e.g. Rahul Menon"} />
        </div>
        <div className="field">
          <label htmlFor={id("email")}>Email (used to log in)</label>
          <input id={id("email")} name="email" type="email" className="input" required />
        </div>
        <div className="field">
          <label htmlFor={id("batch")}>{isTeacher ? "Batch they teach (optional)" : "Batch year"}</label>
          <select id={id("batch")} name="batch" className="select" required={!isTeacher} defaultValue="">
            <option value="">{isTeacher ? "None" : "Select year…"}</option>
            {BATCHES.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor={id("phone")}>Phone (optional)</label>
          <input id={id("phone")} name="phone" type="tel" className="input" placeholder="+91 98765 43210" />
        </div>
        <div className="field">
          <label htmlFor={id("dob")}>Date of birth (optional)</label>
          <input id={id("dob")} name="dob" type="date" className="input" max={today} min="1920-01-01" />
        </div>
        <div className="field">
          <label htmlFor={id("sex")}>Sex (optional)</label>
          <select id={id("sex")} name="sex" className="select" defaultValue="">
            <option value="">Not recorded</option>
            {SEX_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>
    </ActionForm>
  );
}

/** Create many accounts of the given type from a CSV or Excel file. */
function BulkUploadForm({ role }: { role: MemberRole }) {
  const fileId = `${role}-file`;
  return (
    <ActionForm action={bulkCreateAccounts} submitLabel={`Create ${role} accounts from file`} pendingLabel="Creating accounts…">
      <input type="hidden" name="role" value={role} />
      <div className="field">
        <label htmlFor={fileId}>CSV or Excel file</label>
        <input id={fileId} name="file" type="file" className="input" required
          accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" />
        <span className="hint">
          First row: column headings. Required: <strong>name</strong>, <strong>email</strong>
          {role === "student" && <>, <strong>batch</strong></>}. Optional: phone, dob, sex, and role (overrides
          this tab for that row). <a href="/login-template.csv" download>Download the template</a>.
        </span>
      </div>
    </ActionForm>
  );
}
