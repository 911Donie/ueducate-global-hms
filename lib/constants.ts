export const SITE = {
  name: "HM Campus",
  tagline: "Hotel Management Learning Portal",
  description:
    "HM Campus is a learning portal for hotel management students and faculty: course registration, assessments and quizzes, exam results, study resources and an academic calendar in one place.",
  url: (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, ""),
};

/** Batches run in two-year intervals, e.g. 2024-2026. */
export const BATCHES: string[] = (() => {
  const list: string[] = [];
  for (let start = 2016; start <= 2030; start += 2) list.push(`${start}-${start + 2}`);
  return list;
})();

export const SEX_OPTIONS = ["Male", "Female", "Other", "Prefer not to say"] as const;

export const ASSESSMENT_TYPES = [
  { value: "assignment", label: "Assignment" },
  { value: "quiz", label: "Quiz" },
  { value: "exam", label: "Exam" },
] as const;

export const RESOURCE_KINDS = [
  { value: "link", label: "Web link" },
  { value: "document", label: "Document" },
  { value: "video", label: "Video" },
  { value: "note", label: "Note" },
] as const;

export const MAX_CREDITS_PER_STUDENT = 24;

/**
 * Password given to every account the admin generates. Temporary: users should
 * be able to change it once a change-password page exists.
 */
export const DEFAULT_PASSWORD = "qwertyui";

/** Most accounts one bulk upload may create. */
export const MAX_BULK_ACCOUNTS = 2000;

/* ---------------- Documents uploaded with resources ---------------- */

export const MAX_DOCUMENTS = 5;
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024; // per file
export const MAX_TOTAL_BYTES = 25 * 1024 * 1024; // per upload

/** Extensions teachers may upload as documents, with the type they are served as. */
export const DOCUMENT_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  odt: "application/vnd.oasis.opendocument.text",
  odp: "application/vnd.oasis.opendocument.presentation",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
  rtf: "application/rtf",
  txt: "text/plain",
  csv: "text/csv",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
};

export const extensionOf = (name: string) => name.toLowerCase().split(".").pop() ?? "";

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * The institution shown on the public landing page (/). Generic placeholder
 * details: replace them with the institute's real contact information.
 */
export const INSTITUTE = {
  name: "Stark Institute",
  tagline: "Hotel Management Academy",
  established: "Hospitality education for the next generation of hoteliers",
  email: "admissions@starkinstitute.edu",
  phone: "+91 98765 43210",
  address: "Hospitality Avenue, Campus Road",
  hours: "Monday to Saturday, 9:00 AM – 5:00 PM",
};
