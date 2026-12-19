import type { Assessment, Course, DB, ExamResult, User } from "./types";
import { hashPassword } from "./password";
import { addDays, todayISO } from "./dates";
import { newId } from "./ids";

/* ------------------------------------------------------------------ */
/* Upgrades for data created by older versions of the app.             */
/* ------------------------------------------------------------------ */

export const ADMIN_EMAIL = "admin@hmcampus.edu";
const ADMIN_PASSWORD = "Admin@123";

function adminUser(now: string): User {
  return {
    id: newId(), role: "admin", name: "Campus Admin", dob: "", sex: "", email: ADMIN_EMAIL,
    phone: "", batch: "", passwordHash: hashPassword(ADMIN_PASSWORD), createdAt: now,
  };
}

/** Bring an older database up to date. Returns true if anything changed. */
export function migrate(db: DB): boolean {
  let changed = false;
  if (!Array.isArray(db.announcements)) {
    db.announcements = [];
    changed = true;
  }
  if (!db.users.some((u) => u.role === "admin")) {
    db.users.unshift(adminUser(new Date().toISOString()));
    changed = true;
  }
  for (const r of db.results as (ExamResult & { status?: string })[]) {
    // Results from before the admin workflow were already visible to students.
    if (r.status !== "pending" && r.status !== "published") {
      r.status = "published";
      r.evaluatedBy ??= r.publishedBy ?? "";
      r.evaluatedAt ??= r.publishedAt ?? new Date().toISOString();
      changed = true;
    }
  }
  return changed;
}

/* ------------------------------------------------------------------ */
/* Seed data: the admin, a demo teacher, a demo student and courses.  */
/* ------------------------------------------------------------------ */

const COURSE_SEED: Omit<Course, "id" | "teacherId" | "createdAt">[] = [
  { code: "HM101", title: "Food Production Fundamentals", semester: 1, credits: 4,
    description: "Kitchen organisation, knife skills, cooking methods, stocks, sauces and basic Indian and continental preparations." },
  { code: "HM102", title: "Food & Beverage Service", semester: 1, credits: 4,
    description: "Restaurant layout, service equipment, table laying, types of service, menu knowledge and guest handling." },
  { code: "HM103", title: "Front Office Operations", semester: 1, credits: 3,
    description: "Reservations, registration, guest cycle, room status, check-in and check-out procedures and front desk etiquette." },
  { code: "HM104", title: "Housekeeping Operations", semester: 1, credits: 3,
    description: "Housekeeping department structure, cleaning agents and equipment, room cleaning procedures and linen management." },
  { code: "HM201", title: "Hygiene, Sanitation & Food Safety", semester: 2, credits: 2,
    description: "Personal hygiene, HACCP principles, food-borne illness, pest control and food safety regulations." },
  { code: "HM202", title: "Hotel Accounting", semester: 2, credits: 3,
    description: "Accounting principles for hotels, guest ledger, night audit, departmental accounts and cost control basics." },
  { code: "HM203", title: "Bakery & Confectionery", semester: 2, credits: 3,
    description: "Breads, cakes, pastries, cookies and chocolate work; baking science and bakery equipment." },
  { code: "HM301", title: "Hospitality Marketing", semester: 3, credits: 3,
    description: "Marketing mix for hotels, segmentation, revenue management basics, digital marketing and guest loyalty." },
  { code: "HM302", title: "Nutrition & Food Science", semester: 3, credits: 2,
    description: "Macro and micronutrients, balanced diets, menu planning for special diets and food science fundamentals." },
  { code: "HM303", title: "Communication for Hospitality", semester: 3, credits: 2,
    description: "Professional communication, telephone etiquette, complaint handling, business writing and presentations." },
];

export function seed(): DB {
  const now = new Date().toISOString();
  const today = todayISO();
  const admin = adminUser(now);
  const teacherId = newId();
  const studentId = newId();

  const courses: Course[] = COURSE_SEED.map((c) => ({
    ...c,
    id: newId(),
    teacherId: ["HM101", "HM102", "HM103"].includes(c.code) ? teacherId : null,
    createdAt: now,
  }));
  const courseId = (code: string) => courses.find((c) => c.code === code)!.id;

  const pastQuizId = newId();
  const assessments: Assessment[] = [
    {
      id: newId(), courseId: courseId("HM101"), type: "quiz", title: "Kitchen Safety Quiz",
      description: "Ten-minute check on kitchen safety and hygiene basics covered in week 3.",
      dueDate: addDays(today, 4), maxMarks: 3, createdBy: teacherId, createdAt: now,
      questions: [
        { id: newId(), prompt: "What is the safe internal temperature for cooked poultry?", options: ["55 °C", "65 °C", "74 °C", "90 °C"], answer: 2 },
        { id: newId(), prompt: "Which fire extinguisher class is used for cooking-oil fires?", options: ["Class A", "Class C", "Class K / F", "Class D"], answer: 2 },
        { id: newId(), prompt: "The 'danger zone' for bacterial growth is roughly:", options: ["0–4 °C", "5–60 °C", "60–75 °C", "Above 100 °C"], answer: 1 },
      ],
    },
    {
      id: newId(), courseId: courseId("HM102"), type: "assignment", title: "Table Setting Report",
      description: "Submit a short write-up (300–500 words) comparing a la carte and table d'hôte cover layouts, with a labelled sketch description.",
      dueDate: addDays(today, 9), maxMarks: 20, questions: [], createdBy: teacherId, createdAt: now,
    },
    {
      id: newId(), courseId: courseId("HM103"), type: "exam", title: "Mid-term Examination",
      description: "Written exam covering the guest cycle, reservations and registration. Venue: Seminar Hall 2, 10:00 AM.",
      dueDate: addDays(today, 15), maxMarks: 50, questions: [], createdBy: teacherId, createdAt: now,
    },
    {
      id: pastQuizId, courseId: courseId("HM101"), type: "quiz", title: "Knife Skills Basics",
      description: "Identify standard cuts and their dimensions.",
      dueDate: addDays(today, -6), maxMarks: 2, createdBy: teacherId, createdAt: now,
      questions: [
        { id: newId(), prompt: "A julienne cut is approximately:", options: ["2 mm × 2 mm × 5 cm", "1 cm cubes", "Thin round slices", "Roughly chopped"], answer: 0 },
        { id: newId(), prompt: "'Brunoise' is made by dicing which cut?", options: ["Paysanne", "Julienne", "Macédoine", "Chiffonade"], answer: 1 },
      ],
    },
  ];

  return {
    users: [
      admin,
      {
        id: teacherId, role: "teacher", name: "Prof. Anita Rao", dob: "1984-03-12", sex: "Female",
        email: "teacher@hmcampus.edu", phone: "+919800000001", batch: "2026-2028",
        passwordHash: hashPassword("Teacher@123"), createdAt: now,
      },
      {
        id: studentId, role: "student", name: "Rahul Menon", dob: "2005-07-21", sex: "Male",
        email: "student@hmcampus.edu", phone: "+919800000002", batch: "2026-2028",
        passwordHash: hashPassword("Student@123"), createdAt: now,
      },
    ],
    courses,
    enrollments: ["HM101", "HM102", "HM103", "HM104"].map((code) => ({
      userId: studentId, courseId: courseId(code), enrolledAt: now,
    })),
    assessments,
    submissions: [
      { id: newId(), assessmentId: pastQuizId, studentId, answers: [0, 2], response: "", score: 1, feedback: "", submittedAt: now },
    ],
    results: [
      { id: newId(), studentId, courseId: courseId("HM101"), title: "Unit Test 1", marks: 42, maxMarks: 50,
        remarks: "Good practical understanding.", status: "published", evaluatedBy: teacherId, evaluatedAt: now,
        publishedBy: admin.id, publishedAt: now },
      { id: newId(), studentId, courseId: courseId("HM102"), title: "Unit Test 1", marks: 36, maxMarks: 50,
        remarks: "Revise beverage service sequence.", status: "published", evaluatedBy: teacherId, evaluatedAt: now,
        publishedBy: admin.id, publishedAt: now },
      { id: newId(), studentId, courseId: courseId("HM103"), title: "Unit Test 1", marks: 45, maxMarks: 50,
        remarks: "Excellent.", status: "pending", evaluatedBy: teacherId, evaluatedAt: now,
        publishedBy: null, publishedAt: null },
    ],
    resources: [
      { id: newId(), courseId: courseId("HM101"), kind: "note", title: "Week 3 notes: Kitchen safety",
        description: "Key points: keep raw and cooked food apart, label and date all mise en place, know the location of the fire blanket and first-aid kit.",
        url: "", createdBy: teacherId, createdAt: now },
      { id: newId(), courseId: courseId("HM101"), kind: "link", title: "WHO: Five keys to safer food",
        description: "Short official guide that pairs well with the kitchen safety quiz.",
        url: "https://www.who.int/publications/i/item/9789241594639", createdBy: teacherId, createdAt: now },
      { id: newId(), courseId: courseId("HM102"), kind: "document", title: "Cover layout reference sheet",
        description: "Printable reference for standard cover layouts used in the practical lab.",
        url: "", createdBy: teacherId, createdAt: now },
    ],
    announcements: [
      { id: newId(), title: "Welcome to HM Campus", audience: "everyone", courseIds: [], authorId: admin.id, createdAt: now,
        body: "All course registrations, assessments and results now live here. Your login was created by the admin; the starting password is qwertyui." },
      { id: newId(), title: "Bring your chef's whites on Monday", audience: "courses", courseIds: [courseId("HM101")], authorId: teacherId, createdAt: now,
        body: "Practical session in Kitchen Lab 1. Full uniform, hair net and closed shoes, please." },
    ],
    sessions: [],
  };
}
