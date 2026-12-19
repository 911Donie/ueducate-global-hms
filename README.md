# HM Campus: Hotel Management Learning Portal

An educational web application for hotel management courses, built with **Next.js 16 (App Router)**, React 19 and TypeScript.

## Features

- **Three roles**: Admin, Teacher / Professor and Student. Everyone uses the same login page; the account decides which portal opens.
- **No self sign-up**: the admin creates every student and teacher account in the **Login Generator**. One card has a **Student accounts** tab and a **Teacher accounts** tab, and a dropdown in each chooses how to add them:
  - **one account** at a time, or
  - **many accounts from a CSV or Excel** (`.xlsx`) file. The open tab sets the type for the whole file; an optional `role` column overrides it per row. Download the template from the page (`/login-template.csv`). Rows with problems are skipped and listed.
  - Every generated account gets the standard password **`qwertyui`**. The admin can reset a password back to it or delete an account.
- **Sidebar navigation**: Dashboard, My Courses, Assessments & Quizzes, Calendar, Exam Results, Resources and Course Registration. On phones the sidebar becomes a slide-out drawer.
- **Assessments & quizzes**: teachers issue assignments, multiple-choice quizzes (marked automatically) and exams, and can remove any of them from the list or the detail page. Students submit work; teachers grade assignments and add feedback.
- **Calendar**: every assessment appears on its due date, colour-coded by type, with a monthly agenda.
- **Exam results**: teachers evaluate exams and enter marks; only the admin publishes them (one at a time or all at once, and can unpublish). Students see published results only, with percentages, grades and their quiz and assignment scores.
- **Resources**: teachers share links, documents, videos and notes for each course. Choosing **Document** shows a file picker for up to **5 files** (PDF, Word, PowerPoint, Excel, text or images; 10 MB each, 25 MB per upload). Files are stored in `data/uploads/` and only the course's teacher, its enrolled students and the admin can download them.
- **Course registration**: students only see their batch's current semester (academic year starts in July). The credit bar and limit are per semester: the limit is the total credits that semester offers, capped at 24, so the bar fits each semester. Teachers no longer pick their own courses.
- **Courses (admin)**: only the admin creates courses, assigns or changes each course's teacher, and removes courses.
- **Announcements**: a block on every dashboard, under the summary cells. The admin posts to everyone, all students or all teachers; teachers post to the students of the courses they choose. Authors (and the admin) can remove them.
- **Class lists**: teachers open **Students** on a course card to see everyone enrolled (name, email, phone, batch) and download the list as CSV.

## Landing page

The home page (`/`) is the public site of **Stark Institute, Hotel Management Academy**: hero photo (`public/images/stark-lobby.png`), about, programmes, campus, the HM Campus portal, admissions and contact. Its **Log in** buttons open the portal's login page. The institute's name and contact details are placeholders in `INSTITUTE` in `lib/constants.ts`.

## Run it

Requires Node.js 20 or newer. Data is stored in **PostgreSQL**.

```bash
npm install
cp .env.example .env.local   # once: database connection settings
npm run db           # terminal 1: local PostgreSQL 18 on port 5432 (keep it open)
npm run dev          # terminal 2: http://localhost:3000
# or
npm run build && npm start   # production
```

On Windows you can instead double-click `start-app.bat`: it creates `.env.local` if needed and starts the database and the app.

`npm run db` runs the official PostgreSQL binaries from `node_modules` (package `embedded-postgres`), so nothing needs installing system-wide. Its data lives in `.postgres/`. The app connects through `DATABASE_URL` in `.env.local`:

```
DATABASE_URL=postgres://hmcampus:hmcampus@localhost:5432/hmcampus
```

To use another server (a hosted database, or PostgreSQL installed on the machine), change `DATABASE_URL` and skip `npm run db`. The tables are created automatically on the first request.

When the database is empty, it is filled on the first request from an existing `data/db.json` (the JSON store used by earlier versions), so existing accounts and courses carry over. Without that file it starts with demo data:

| Role    | Email                  | Password    |
|---------|------------------------|-------------|
| Admin   | admin@hmcampus.edu     | Admin@123   |
| Teacher | teacher@hmcampus.edu   | Teacher@123 |
| Student | student@hmcampus.edu   | Student@123 |

Data imported from an older `data/db.json` is upgraded on the way in: the admin account is added and results already shown to students stay published. After the import that file is no longer used.

To reset everything, stop both servers, delete `.postgres/` (and `data/db.json`, unless you want it imported again), then start them again.

## SEO

- Per-page `<title>`, meta description and canonical URL through the Next.js Metadata API
- `robots.txt`, `sitemap.xml`, a web manifest, an Open Graph image and an SVG favicon, all generated by the app
- JSON-LD structured data (`WebSite` and `WebApplication`) on the home page
- Semantic HTML, `lang="en"`, descriptive link text, a skip link and accessible forms
- Public pages are statically pre-rendered

Lighthouse (production build): **SEO 100** on every page tested, and 96–100 for performance, accessibility and best practices.

When you deploy, set your real domain so canonical URLs and the sitemap point to it:

```bash
NEXT_PUBLIC_SITE_URL=https://your-domain.example npm run build
```

## Project structure

```
app/
  page.tsx              Landing page (public, SEO)
  (auth)/login          One login page for every role (plus forgot-password)
  (portal)/login-generator  Admin: create accounts one by one or from CSV / Excel
  (portal)/...          Signed-in pages that share the sidebar layout
  robots.ts, sitemap.ts, manifest.ts, opengraph-image.tsx
components/             Sidebar, ActionForm, icons, UI helpers
lib/
  db.ts                 PostgreSQL store: readDB() snapshot and mutate() transactions
  db-schema.ts          Table definitions (SQL) and row <-> object mapping
  seed.ts               Demo data and upgrades for older data
scripts/db-server.mjs   Local PostgreSQL for development (npm run db)
  auth.ts, password.ts  Sessions (httpOnly cookie) and scrypt password hashing
  actions/              Server actions (auth, admin, courses, assessments, results, resources)
  spreadsheet.ts        Dependency-free CSV and .xlsx reader for bulk account creation
  queries.ts, dates.ts  Shared helpers
```

## Notes

Every collection is a real PostgreSQL table with primary keys, foreign keys (deleting a course or an account cascades to its enrollments, submissions and results) and a case-insensitive unique email. The rest of the app only calls `readDB()` and `mutate(fn)`: `mutate` runs in one transaction under an advisory lock and writes only the rows that changed, so writes stay consistent even with several server processes. Uploaded documents are still kept on disk in `data/uploads/`; move them to object storage (e.g. S3) for a multi-server deployment.
