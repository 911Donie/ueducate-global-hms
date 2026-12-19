import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { readDB } from "@/lib/db";
import { formatDate } from "@/lib/dates";
import { DEFAULT_PASSWORD } from "@/lib/constants";
import { deleteAccount, resetAccountPassword } from "@/lib/actions/admin";
import { EmptyState, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { Icon } from "@/components/Icon";
import { AccountCreator } from "./AccountForms";

export const metadata: Metadata = {
  title: "Login Generator",
  description: "Create student and teacher accounts one at a time or in bulk from a CSV or Excel file.",
  alternates: { canonical: "/login-generator" },
};

const FILTERS = [
  { value: "", label: "Everyone" },
  { value: "student", label: "Students" },
  { value: "teacher", label: "Teachers" },
] as const;

const PAGE_SIZE = 50;

export default async function LoginGeneratorPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; q?: string; page?: string }>;
}) {
  await requireAdmin();
  const { role = "", q = "", page = "1" } = await searchParams;
  const db = await readDB();

  const members = db.users.filter((u) => u.role !== "admin");
  const query = q.trim().toLowerCase();
  const list = members
    .filter((u) => !role || u.role === role)
    .filter((u) => !query || u.name.toLowerCase().includes(query) || u.email.includes(query) || u.batch.includes(query))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.name.localeCompare(b.name));
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const current = Math.min(pages, Math.max(1, Number(page) || 1));
  const shown = list.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const href = (params: { role?: string; q?: string; page?: number }) => {
    const sp = new URLSearchParams();
    const r = params.role ?? role;
    const s = params.q ?? q;
    if (r) sp.set("role", r);
    if (s) sp.set("q", s);
    if (params.page && params.page > 1) sp.set("page", String(params.page));
    const str = sp.toString();
    return `/login-generator${str ? `?${str}` : ""}#accounts`;
  };

  const students = members.filter((u) => u.role === "student").length;

  return (
    <div className="stack" style={{ gap: 28 }}>
      <PageHeader
        title="Login Generator"
        description="Create accounts for students and teachers. They can log in straight away, no sign-up needed."
      />

      <p className="alert alert-info">
        Every account created here gets the standard password <strong>{DEFAULT_PASSWORD}</strong>. Users log in with
        their email address and this password.
      </p>

      <AccountCreator />

      <section className="card" id="accounts" aria-labelledby="accounts-title">
        <div className="card-header">
          <h2 id="accounts-title">Accounts</h2>
          <span className="muted small">{students} students · {members.length - students} teachers</span>
        </div>
        <div className="card-body row between" style={{ gap: 12, paddingBottom: 0 }}>
          <nav className="chips" aria-label="Filter accounts">
            {FILTERS.map((f) => (
              <Link key={f.value} href={href({ role: f.value, page: 1 })} className="chip" aria-current={role === f.value ? "true" : undefined}>
                {f.label}
              </Link>
            ))}
          </nav>
          <form action="/login-generator" className="row" style={{ gap: 8, flexWrap: "nowrap" }} role="search">
            {role && <input type="hidden" name="role" value={role} />}
            <label htmlFor="acc-q" className="sr-only">Search accounts</label>
            <input id="acc-q" name="q" className="input" defaultValue={q} placeholder="Search name, email or batch" style={{ minWidth: 220 }} />
            <button type="submit" className="btn btn-secondary">Search</button>
          </form>
        </div>

        {shown.length === 0 ? (
          <EmptyState icon="users" title={members.length ? "No accounts match" : "No accounts yet"}>
            <p>{members.length ? "Try another filter or search." : "Create the first accounts with the forms above."}</p>
          </EmptyState>
        ) : (
          <div className="table-wrap" style={{ marginTop: 12 }}>
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Name</th><th scope="col">Email</th><th scope="col">Type</th>
                  <th scope="col">Batch</th><th scope="col">Created</th>
                  <th scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {shown.map((u) => (
                  <tr key={u.id}>
                    <td><strong>{u.name}</strong></td>
                    <td className="small">{u.email}</td>
                    <td><span className={`badge ${u.role === "teacher" ? "badge-primary" : ""}`}>{u.role === "teacher" ? "Teacher" : "Student"}</span></td>
                    <td className="small">{u.batch || "—"}</td>
                    <td className="small muted">{formatDate(u.createdAt)}</td>
                    <td>
                      <div className="row" style={{ gap: 4, justifyContent: "flex-end", flexWrap: "nowrap" }}>
                        <form action={resetAccountPassword.bind(null, u.id)}>
                          <SubmitButton className="btn btn-ghost btn-sm" pendingText="Resetting…"
                            confirmText={`Reset ${u.name}'s password to “${DEFAULT_PASSWORD}”? They will be logged out.`}>
                            Reset password
                          </SubmitButton>
                        </form>
                        <form action={deleteAccount.bind(null, u.id)}>
                          <SubmitButton className="btn btn-ghost btn-sm" pendingText="…"
                            confirmText={`Delete ${u.name}'s account? Their enrolments, submissions and results are removed too.`}>
                            <Icon name="trash" size={16} /><span className="sr-only">Delete {u.name}</span>
                          </SubmitButton>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pages > 1 && (
          <nav className="card-body row between" aria-label="Account pages">
            {current > 1 ? <Link href={href({ page: current - 1 })} className="btn btn-secondary btn-sm">Previous</Link> : <span />}
            <span className="muted small">Page {current} of {pages} · {list.length} accounts</span>
            {current < pages ? <Link href={href({ page: current + 1 })} className="btn btn-secondary btn-sm">Next</Link> : <span />}
          </nav>
        )}
      </section>
    </div>
  );
}
