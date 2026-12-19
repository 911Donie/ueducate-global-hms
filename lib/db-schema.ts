import type { DB } from "./types";

/**
 * PostgreSQL schema and the mapping between table rows and the objects the
 * app works with (lib/types.ts). Every table has a `seq` identity column so
 * rows load in the order they were created.
 */
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  seq           bigint GENERATED ALWAYS AS IDENTITY,
  id            uuid PRIMARY KEY,
  role          text NOT NULL CHECK (role IN ('admin','student','teacher')),
  name          text NOT NULL,
  dob           date,
  sex           text NOT NULL DEFAULT '',
  email         text NOT NULL,
  phone         text NOT NULL DEFAULT '',
  batch         text NOT NULL DEFAULT '',
  created_by    uuid,
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_key ON users (lower(email));

CREATE TABLE IF NOT EXISTS courses (
  seq         bigint GENERATED ALWAYS AS IDENTITY,
  id          uuid PRIMARY KEY,
  code        text NOT NULL UNIQUE,
  title       text NOT NULL,
  description text NOT NULL DEFAULT '',
  credits     integer NOT NULL CHECK (credits > 0),
  semester    integer NOT NULL CHECK (semester > 0),
  teacher_id  uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS enrollments (
  seq         bigint GENERATED ALWAYS AS IDENTITY,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id   uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  enrolled_at timestamptz NOT NULL,
  PRIMARY KEY (user_id, course_id)
);

CREATE TABLE IF NOT EXISTS assessments (
  seq         bigint GENERATED ALWAYS AS IDENTITY,
  id          uuid PRIMARY KEY,
  course_id   uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title       text NOT NULL,
  type        text NOT NULL CHECK (type IN ('assignment','quiz','exam')),
  description text NOT NULL DEFAULT '',
  due_date    date NOT NULL,
  max_marks   double precision NOT NULL,
  questions   jsonb NOT NULL DEFAULT '[]',
  created_by  uuid NOT NULL,
  created_at  timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS submissions (
  seq           bigint GENERATED ALWAYS AS IDENTITY,
  id            uuid PRIMARY KEY,
  assessment_id uuid NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  student_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  answers       jsonb NOT NULL DEFAULT '[]',
  response      text NOT NULL DEFAULT '',
  score         double precision,
  feedback      text NOT NULL DEFAULT '',
  submitted_at  timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS results (
  seq          bigint GENERATED ALWAYS AS IDENTITY,
  id           uuid PRIMARY KEY,
  student_id   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id    uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title        text NOT NULL,
  marks        double precision NOT NULL,
  max_marks    double precision NOT NULL,
  remarks      text NOT NULL DEFAULT '',
  status       text NOT NULL CHECK (status IN ('pending','published')),
  evaluated_by uuid,
  evaluated_at timestamptz NOT NULL,
  published_by uuid,
  published_at timestamptz
);

CREATE TABLE IF NOT EXISTS resources (
  seq         bigint GENERATED ALWAYS AS IDENTITY,
  id          uuid PRIMARY KEY,
  course_id   uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title       text NOT NULL,
  kind        text NOT NULL CHECK (kind IN ('link','document','video','note')),
  url         text NOT NULL DEFAULT '',
  files       jsonb,
  description text NOT NULL DEFAULT '',
  created_by  uuid NOT NULL,
  created_at  timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS announcements (
  seq        bigint GENERATED ALWAYS AS IDENTITY,
  id         uuid PRIMARY KEY,
  title      text NOT NULL,
  body       text NOT NULL,
  audience   text NOT NULL CHECK (audience IN ('everyone','students','teachers','courses')),
  course_ids uuid[] NOT NULL DEFAULT '{}',
  author_id  uuid NOT NULL,
  created_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  seq        bigint GENERATED ALWAYS AS IDENTITY,
  token_hash text PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at bigint NOT NULL
);

CREATE INDEX IF NOT EXISTS enrollments_course_idx ON enrollments (course_id);
CREATE INDEX IF NOT EXISTS assessments_course_idx ON assessments (course_id);
CREATE INDEX IF NOT EXISTS submissions_assessment_idx ON submissions (assessment_id);
CREATE INDEX IF NOT EXISTS results_course_idx ON results (course_id);
CREATE INDEX IF NOT EXISTS resources_course_idx ON resources (course_id);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);
`;

/**
 * How a property is stored:
 *  - plain:    as is (text, numbers, uuid)
 *  - ts:       timestamptz <-> ISO string
 *  - date:     date <-> "YYYY-MM-DD", where "" is stored as NULL
 *  - ref:      optional uuid, where ""/undefined are stored as NULL
 *  - optional: NULL <-> property left out
 *  - json:     jsonb
 */
type Kind = "plain" | "ts" | "date" | "ref" | "optional" | "json" | "optionalJson";

interface Column {
  prop: string;
  col: string;
  kind: Kind;
  /** Value used when the stored value is NULL (for "ref" and "date"). */
  empty?: unknown;
}

export interface Table {
  key: keyof DB;
  name: string;
  primaryKey: string[];
  columns: Column[];
}

const c = (prop: string, col: string, kind: Kind = "plain", empty?: unknown): Column => ({ prop, col, kind, empty });

/** Tables in dependency order: parents before children. */
export const TABLES: Table[] = [
  {
    key: "users", name: "users", primaryKey: ["id"],
    columns: [
      c("id", "id"), c("role", "role"), c("name", "name"), c("dob", "dob", "date", ""), c("sex", "sex"),
      c("email", "email"), c("phone", "phone"), c("batch", "batch"), c("createdBy", "created_by", "optional"),
      c("passwordHash", "password_hash"), c("createdAt", "created_at", "ts"),
    ],
  },
  {
    key: "courses", name: "courses", primaryKey: ["id"],
    columns: [
      c("id", "id"), c("code", "code"), c("title", "title"), c("description", "description"),
      c("credits", "credits"), c("semester", "semester"), c("teacherId", "teacher_id", "ref", null),
      c("createdAt", "created_at", "ts"),
    ],
  },
  {
    key: "enrollments", name: "enrollments", primaryKey: ["user_id", "course_id"],
    columns: [c("userId", "user_id"), c("courseId", "course_id"), c("enrolledAt", "enrolled_at", "ts")],
  },
  {
    key: "assessments", name: "assessments", primaryKey: ["id"],
    columns: [
      c("id", "id"), c("courseId", "course_id"), c("title", "title"), c("type", "type"),
      c("description", "description"), c("dueDate", "due_date", "date", ""), c("maxMarks", "max_marks"),
      c("questions", "questions", "json"), c("createdBy", "created_by"), c("createdAt", "created_at", "ts"),
    ],
  },
  {
    key: "submissions", name: "submissions", primaryKey: ["id"],
    columns: [
      c("id", "id"), c("assessmentId", "assessment_id"), c("studentId", "student_id"),
      c("answers", "answers", "json"), c("response", "response"), c("score", "score"),
      c("feedback", "feedback"), c("submittedAt", "submitted_at", "ts"),
    ],
  },
  {
    key: "results", name: "results", primaryKey: ["id"],
    columns: [
      c("id", "id"), c("studentId", "student_id"), c("courseId", "course_id"), c("title", "title"),
      c("marks", "marks"), c("maxMarks", "max_marks"), c("remarks", "remarks"), c("status", "status"),
      c("evaluatedBy", "evaluated_by", "ref", ""), c("evaluatedAt", "evaluated_at", "ts"),
      c("publishedBy", "published_by", "ref", null), c("publishedAt", "published_at", "ts"),
    ],
  },
  {
    key: "resources", name: "resources", primaryKey: ["id"],
    columns: [
      c("id", "id"), c("courseId", "course_id"), c("title", "title"), c("kind", "kind"), c("url", "url"),
      c("files", "files", "optionalJson"), c("description", "description"), c("createdBy", "created_by"),
      c("createdAt", "created_at", "ts"),
    ],
  },
  {
    key: "announcements", name: "announcements", primaryKey: ["id"],
    columns: [
      c("id", "id"), c("title", "title"), c("body", "body"), c("audience", "audience"),
      c("courseIds", "course_ids"), c("authorId", "author_id"), c("createdAt", "created_at", "ts"),
    ],
  },
  {
    key: "sessions", name: "sessions", primaryKey: ["token_hash"],
    columns: [c("tokenHash", "token_hash"), c("userId", "user_id"), c("expiresAt", "expires_at")],
  },
];

/** Turn a database row into the app's object. */
export function fromRow(table: Table, row: Record<string, unknown>): Record<string, unknown> {
  const obj: Record<string, unknown> = {};
  for (const { prop, col, kind, empty } of table.columns) {
    const v = row[col];
    switch (kind) {
      case "ts":
        obj[prop] = v instanceof Date ? v.toISOString() : v ?? null;
        break;
      case "date":
      case "ref":
        obj[prop] = v ?? empty;
        break;
      case "optional":
      case "optionalJson":
        if (v !== null && v !== undefined) obj[prop] = v;
        break;
      default:
        obj[prop] = v;
    }
  }
  return obj;
}

/** Turn the app's object into query parameters, in column order. */
export function toParams(table: Table, obj: Record<string, unknown>): unknown[] {
  return table.columns.map(({ prop, kind }) => {
    const v = obj[prop];
    switch (kind) {
      case "date":
      case "ref":
      case "optional":
        return v === "" || v === undefined ? null : v;
      case "json":
        return JSON.stringify(v ?? []);
      case "optionalJson":
        return v === undefined || v === null ? null : JSON.stringify(v);
      default:
        return v === undefined ? null : v;
    }
  });
}

/** Primary-key value(s) of an object, as one string. */
export function rowKey(table: Table, obj: Record<string, unknown>): string {
  return table.primaryKey
    .map((col) => String(obj[table.columns.find((x) => x.col === col)!.prop]))
    .join("|");
}
