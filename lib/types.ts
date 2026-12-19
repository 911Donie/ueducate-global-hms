export type Role = "admin" | "student" | "teacher";
/** Roles the admin can create accounts for. */
export type MemberRole = Exclude<Role, "admin">;
export type Sex = "Male" | "Female" | "Other" | "Prefer not to say" | "";
export type AssessmentType = "assignment" | "quiz" | "exam";
export type ResourceKind = "link" | "document" | "video" | "note";

export interface User {
  id: string;
  role: Role;
  name: string;
  dob: string; // YYYY-MM-DD, or "" when the admin did not enter it
  sex: Sex;
  email: string;
  phone: string; // may be ""
  batch: string; // e.g. "2024-2026"; "" for the admin
  /** Id of the admin who generated the account, if any. */
  createdBy?: string;
  passwordHash: string;
  createdAt: string;
}

export type SafeUser = Omit<User, "passwordHash">;

export interface Course {
  id: string;
  code: string;
  title: string;
  description: string;
  credits: number;
  semester: number;
  teacherId: string | null;
  createdAt: string;
}

export interface Enrollment {
  userId: string;
  courseId: string;
  enrolledAt: string;
}

export interface Question {
  id: string;
  prompt: string;
  options: string[];
  answer: number; // index into options
}

export interface Assessment {
  id: string;
  courseId: string;
  title: string;
  type: AssessmentType;
  description: string;
  dueDate: string; // YYYY-MM-DD
  maxMarks: number;
  questions: Question[];
  createdBy: string;
  createdAt: string;
}

export interface Submission {
  id: string;
  assessmentId: string;
  studentId: string;
  answers: number[];
  response: string;
  score: number | null;
  feedback: string;
  submittedAt: string;
}

export type ResultStatus = "pending" | "published";

/**
 * Exam marks. A teacher evaluates (status "pending"); only the admin publishes,
 * after which students can see the result.
 */
export interface ExamResult {
  id: string;
  studentId: string;
  courseId: string;
  title: string;
  marks: number;
  maxMarks: number;
  remarks: string;
  status: ResultStatus;
  evaluatedBy: string;
  evaluatedAt: string;
  publishedBy: string | null;
  publishedAt: string | null;
}

/** A document uploaded with a resource. Stored at data/uploads/<resourceId>/<id>. */
export interface ResourceFile {
  id: string;
  name: string;
  size: number;
  type: string;
}

export interface Resource {
  id: string;
  courseId: string;
  title: string;
  kind: ResourceKind;
  url: string;
  /** Uploaded documents (kind "document"), at most 5. */
  files?: ResourceFile[];
  description: string;
  createdBy: string;
  createdAt: string;
}

export type AnnouncementAudience = "everyone" | "students" | "teachers" | "courses";

/**
 * A notice on the dashboard. The admin writes to everyone, all students or all
 * teachers; a teacher writes to the students of chosen courses they teach.
 */
export interface Announcement {
  id: string;
  title: string;
  body: string;
  audience: AnnouncementAudience;
  /** Courses whose students see it, when audience is "courses". */
  courseIds: string[];
  authorId: string;
  createdAt: string;
}

export interface Session {
  tokenHash: string;
  userId: string;
  expiresAt: number;
}

export interface DB {
  users: User[];
  courses: Course[];
  enrollments: Enrollment[];
  assessments: Assessment[];
  submissions: Submission[];
  results: ExamResult[];
  resources: Resource[];
  announcements: Announcement[];
  sessions: Session[];
}

/** Shape returned by server actions used with useActionState. */
export interface ActionState {
  ok: boolean;
  message?: string;
  error?: string;
  /** Increments on every success so forms can reset themselves. */
  n: number;
  /** Optional line-by-line notes, e.g. rows skipped in a bulk upload. */
  details?: string[];
}
