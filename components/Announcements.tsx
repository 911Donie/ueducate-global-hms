import { announcementsForUser, coursesForUser, userName } from "@/lib/queries";
import { formatDateTime } from "@/lib/dates";
import { deleteAnnouncement, postAnnouncement } from "@/lib/actions/announcements";
import type { Announcement, DB, SafeUser } from "@/lib/types";
import { ActionForm } from "./ActionForm";
import { SubmitButton } from "./SubmitButton";
import { EmptyState } from "./ui";
import { Icon } from "./Icon";

const SHOWN = 4;

function audienceLabel(db: DB, a: Announcement): string {
  if (a.audience === "everyone") return "Everyone";
  if (a.audience === "students") return "All students";
  if (a.audience === "teachers") return "All teachers";
  return a.courseIds.map((id) => db.courses.find((c) => c.id === id)?.code ?? "Removed course").join(", ");
}

/** Dashboard block: announcements for this user, and a form to post one (admin and teachers). */
export function Announcements({ db, user }: { db: DB; user: SafeUser }) {
  const items = announcementsForUser(db, user);
  const canPost = user.role !== "student";
  const myCourses = user.role === "teacher" ? coursesForUser(db, user) : [];

  const renderItem = (a: Announcement) => {
    const author = db.users.find((u) => u.id === a.authorId);
    return (
      <li className="list-item announcement" key={a.id}>
        <span className="feature-icon announcement-icon" aria-hidden="true"><Icon name="note" size={18} /></span>
        <div className="list-main">
          <div className="row" style={{ gap: 8 }}>
            <h3 className="list-title">{a.title}</h3>
            {user.role !== "student" && <span className="badge">{audienceLabel(db, a)}</span>}
          </div>
          <p className="small" style={{ marginTop: 4, whiteSpace: "pre-wrap" }}>{a.body}</p>
          <div className="list-sub" style={{ marginTop: 6 }}>
            {author ? `${userName(db, a.authorId)}${author.role === "admin" ? " (Admin)" : ""}` : "Removed account"} · {formatDateTime(a.createdAt)}
          </div>
        </div>
        {(a.authorId === user.id || user.role === "admin") && (
          <form action={deleteAnnouncement.bind(null, a.id)}>
            <SubmitButton className="btn btn-ghost btn-sm" pendingText="…" confirmText={`Remove the announcement “${a.title}”?`}>
              <Icon name="trash" size={16} /><span className="sr-only">Remove {a.title}</span>
            </SubmitButton>
          </form>
        )}
      </li>
    );
  };

  return (
    <section className="card" aria-labelledby="ann-title">
      <div className="card-header">
        <h2 id="ann-title">Announcements</h2>
        <span className="badge">{items.length}</span>
      </div>

      {canPost && (
        <details className="announce-compose">
          <summary><Icon name="plus" size={16} /> Post an announcement</summary>
          {user.role === "teacher" && myCourses.length === 0 ? (
            <p className="muted small" style={{ marginTop: 10 }}>You have no courses yet (the admin assigns them). Your announcements go to your courses' students.</p>
          ) : (
            <ActionForm action={postAnnouncement} submitLabel="Post announcement" pendingLabel="Posting…">
              <div className="form-grid">
                <div className="field full">
                  <label htmlFor="ann-t">Title</label>
                  <input id="ann-t" name="title" className="input" required maxLength={120} placeholder="e.g. Mid-term timetable released" />
                </div>
                <div className="field full">
                  <label htmlFor="ann-b">Message</label>
                  <textarea id="ann-b" name="body" className="textarea" required maxLength={2000} />
                </div>
                {user.role === "admin" ? (
                  <div className="field full">
                    <label htmlFor="ann-a">Who should see it</label>
                    <select id="ann-a" name="audience" className="select" defaultValue="everyone">
                      <option value="everyone">Everyone</option>
                      <option value="students">All students</option>
                      <option value="teachers">All teachers</option>
                    </select>
                  </div>
                ) : (
                  <fieldset className="field full" style={{ border: 0, padding: 0, margin: 0 }}>
                    <legend className="label" style={{ marginBottom: 6 }}>Students of</legend>
                    <div className="row" style={{ gap: 14 }}>
                      {myCourses.map((c) => (
                        <label key={c.id} className="row small" style={{ gap: 6, fontWeight: 500 }}>
                          <input type="checkbox" name="courseIds" value={c.id} defaultChecked={myCourses.length === 1} />
                          {c.code} · {c.title}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
              </div>
            </ActionForm>
          )}
        </details>
      )}

      {items.length === 0 ? (
        <EmptyState icon="note" title="No announcements">
          <p>{canPost ? "Post one above and it appears on the right people's dashboards." : "Notices from your teachers and the admin will appear here."}</p>
        </EmptyState>
      ) : (
        <>
          <ul className="list">{items.slice(0, SHOWN).map(renderItem)}</ul>
          {items.length > SHOWN && (
            <details className="announce-older">
              <summary>Older announcements ({items.length - SHOWN})</summary>
              <ul className="list">{items.slice(SHOWN).map(renderItem)}</ul>
            </details>
          )}
        </>
      )}
    </section>
  );
}
