import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { readDB } from "@/lib/db";
import { courseById, coursesForUser, userName } from "@/lib/queries";
import { formatDate } from "@/lib/dates";
import { formatBytes } from "@/lib/constants";
import { ResourceFields } from "./ResourceFields";
import { addResource, deleteResource } from "@/lib/actions/resources";
import { EmptyState, PageHeader } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { Icon, type IconName } from "@/components/Icon";
import type { ResourceKind } from "@/lib/types";

export const metadata: Metadata = {
  title: "Resources",
  description: "Notes, documents, videos and links shared by faculty for each hotel management course.",
  alternates: { canonical: "/resources" },
};

const KIND_ICON: Record<ResourceKind, IconName> = { link: "link", document: "doc", video: "video", note: "note" };
const KIND_LABEL: Record<ResourceKind, string> = { link: "Web link", document: "Document", video: "Video", note: "Note" };

export default async function ResourcesPage({ searchParams }: { searchParams: Promise<{ course?: string }> }) {
  const { course: courseFilter } = await searchParams;
  const user = await requireMember();
  const db = await readDB();
  const isTeacher = user.role === "teacher";
  const courses = coursesForUser(db, user);
  const ids = new Set(courses.map((c) => c.id));
  const resources = db.resources
    .filter((r) => ids.has(r.courseId) && (!courseFilter || r.courseId === courseFilter))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="stack" style={{ gap: 28 }}>
      <PageHeader
        title="Resources"
        description={isTeacher ? "Share notes, documents, videos and links with the students in your courses." : "Study material shared by your teachers."}
      />

      {courses.length > 1 && (
        <nav className="chips" aria-label="Filter by course">
          <Link href="/resources" className="chip" aria-current={!courseFilter ? "true" : undefined}>All courses</Link>
          {courses.map((c) => (
            <Link key={c.id} href={`/resources?course=${c.id}`} className="chip" aria-current={courseFilter === c.id ? "true" : undefined}>{c.title}</Link>
          ))}
        </nav>
      )}

      <div className={isTeacher ? "split" : ""}>
        <section aria-label="Resource list">
          {resources.length === 0 ? (
            <div className="card">
              <EmptyState icon="folder" title="No resources yet">
                <p>{isTeacher ? "Use the form to share your first resource." : "Your teachers have not shared anything for these courses yet."}</p>
              </EmptyState>
            </div>
          ) : (
            <div className="card">
              <ul className="list">
                {resources.map((r) => {
                  const c = courseById(db, r.courseId);
                  return (
                    <li className="list-item" key={r.id} style={{ alignItems: "flex-start" }}>
                      <span className="feature-icon" style={{ flexShrink: 0 }}><Icon name={KIND_ICON[r.kind]} /></span>
                      <div className="list-main">
                        <div className="row" style={{ gap: 8 }}>
                          {r.url ? (
                            <a href={r.url} target="_blank" rel="noopener noreferrer" className="list-title">
                              {r.title} <span className="sr-only">(opens in a new tab)</span>
                            </a>
                          ) : (
                            <span className="list-title">{r.title}</span>
                          )}
                          <span className="badge">{KIND_LABEL[r.kind]}</span>
                        </div>
                        {r.description && <p className="small" style={{ marginTop: 6, whiteSpace: "pre-wrap" }}>{r.description}</p>}
                        {r.files && r.files.length > 0 && (
                          <ul className="file-list" aria-label={`Documents in ${r.title}`}>
                            {r.files.map((f) => (
                              <li key={f.id}>
                                <a href={`/resources/files/${r.id}/${f.id}`} download={f.name}>
                                  <Icon name="doc" size={16} /> {f.name}
                                </a>
                                <span className="muted">{formatBytes(f.size)}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                        <div className="list-sub" style={{ marginTop: 6 }}>
                          {c?.title} · {userName(db, r.createdBy)} · {formatDate(r.createdAt)}
                        </div>
                      </div>
                      {isTeacher && r.createdBy === user.id && (
                        <form action={deleteResource.bind(null, r.id)}>
                          <SubmitButton className="btn btn-ghost btn-sm" pendingText="…" confirmText="Delete this resource?">
                            <Icon name="trash" size={16} /><span className="sr-only">Delete {r.title}</span>
                          </SubmitButton>
                        </form>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>

        {isTeacher && (
          <section className="card" aria-labelledby="add-title">
            <div className="card-header"><h2 id="add-title">Share a resource</h2></div>
            <div className="card-body">
              {courses.length === 0 ? (
                <p className="muted">You have no courses yet. The admin assigns courses to teachers.</p>
              ) : (
                <ActionForm action={addResource} submitLabel="Share resource" pendingLabel="Sharing…">
                  <ResourceFields courses={courses.map((c) => ({ id: c.id, title: c.title }))}
                    defaultCourse={courseFilter && ids.has(courseFilter) ? courseFilter : ""} />
                </ActionForm>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
