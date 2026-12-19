import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Icon, type IconName } from "@/components/Icon";
import { PageTransition } from "@/components/PageTransition";
import { ScrollReveal } from "@/components/ScrollReveal";
import { INSTITUTE, SITE } from "@/lib/constants";
import lobby from "@/public/images/stark-lobby.png";

export const metadata: Metadata = {
  title: { absolute: `${INSTITUTE.name} – ${INSTITUTE.tagline}` },
  description: `${INSTITUTE.name} is a hotel management academy offering degree, diploma and certificate programmes in hospitality, with hands-on training and the ${SITE.name} online learning portal.`,
  alternates: { canonical: "/" },
};

const FACTS: { icon: IconName; title: string; text: string }[] = [
  { icon: "student", title: "Degree, diploma & certificate", text: "Programmes for school leavers and career changers" },
  { icon: "hotel", title: "Hands-on training", text: "Kitchens, bakery, restaurant and mock hotel labs" },
  { icon: "users", title: "Industry internships", text: "Real placements in hotels, resorts and restaurants" },
  { icon: "book", title: "Online learning portal", text: `Courses, assessments and results on ${SITE.name}` },
];

const PROGRAMMES: { title: string; length: string; text: string; tags: string[] }[] = [
  {
    title: "B.Sc. in Hospitality & Hotel Administration",
    length: "3 years · 6 semesters",
    text: "Our flagship degree covering every department of a hotel, from the kitchen to the front desk, with an industrial training semester.",
    tags: ["Food production", "F&B service", "Front office", "Housekeeping"],
  },
  {
    title: "Diploma in Food Production",
    length: "18 months",
    text: "An intensive culinary programme on cooking methods, Indian and continental cuisine, kitchen management and food safety.",
    tags: ["Culinary arts", "Kitchen operations", "HACCP"],
  },
  {
    title: "Diploma in Front Office & Housekeeping",
    length: "1 year",
    text: "Prepares students for guest-facing roles: reservations, check-in and check-out, guest relations and room division operations.",
    tags: ["Guest relations", "Rooms division", "Reservations"],
  },
  {
    title: "Certificate in Bakery & Patisserie",
    length: "6 months",
    text: "Breads, cakes, pastries and chocolate work in a fully equipped bakery lab, taught by experienced pastry chefs.",
    tags: ["Baking science", "Pastry", "Confectionery"],
  },
];

const FACILITIES: { icon: IconName; title: string; text: string }[] = [
  { icon: "hotel", title: "Mock hotel & front desk", text: "Practise check-ins, guest handling and room preparation in a working replica of a hotel." },
  { icon: "note", title: "Training kitchens", text: "Professional kitchens for quantity and à la carte cooking, plus a dedicated bakery lab." },
  { icon: "users", title: "Training restaurant & bar", text: "Students run real service for guests, from table laying to beverage service." },
  { icon: "folder", title: "Library & resource centre", text: "Hospitality journals, cookery books and digital resources for study and research." },
  { icon: "shield", title: "Grooming & soft skills", text: "Personal grooming, communication and etiquette that the hospitality industry expects." },
  { icon: "chart", title: "Career support", text: "Internship placement, interview preparation and campus recruitment drives." },
];

const PORTAL: { icon: IconName; text: string }[] = [
  { icon: "book", text: "Register for semester courses and see your teachers" },
  { icon: "quiz", text: "Take quizzes and submit assignments online" },
  { icon: "calendar", text: "Every deadline on one academic calendar" },
  { icon: "chart", text: "Officially published exam results" },
  { icon: "folder", text: "Notes, documents and videos from faculty" },
];

const NAV = [
  { href: "#about", label: "About" },
  { href: "#programmes", label: "Programmes" },
  { href: "#campus", label: "Campus" },
  { href: "#admissions", label: "Admissions" },
  { href: "#contact", label: "Contact" },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "CollegeOrUniversity",
      name: INSTITUTE.name,
      alternateName: `${INSTITUTE.name} ${INSTITUTE.tagline}`,
      url: SITE.url,
      email: INSTITUTE.email,
      telephone: INSTITUTE.phone,
      description: `${INSTITUTE.name} is a hotel management academy offering degree, diploma and certificate programmes in hospitality.`,
    },
    {
      "@type": "WebApplication",
      name: SITE.name,
      url: `${SITE.url}/login`,
      applicationCategory: "EducationalApplication",
      operatingSystem: "Any (web browser)",
      description: SITE.description,
      audience: { "@type": "EducationalAudience", educationalRole: ["student", "teacher", "administrator"] },
    },
  ],
};

/** Marks an element to fade in on scroll; `i` staggers items in a row. */
const reveal = (i = 0) => ({ "data-reveal": "", style: { "--i": i } as React.CSSProperties });

function LoginButton({ className = "", children = "Log in" }: { className?: string; children?: React.ReactNode }) {
  return (
    <Link href="/login" transitionTypes={["nav-forward"]} className={`inst-btn inst-btn-gold ${className}`}>
      {children} <Icon name="arrowRight" size={18} />
    </Link>
  );
}

export default function InstitutePage() {
  return (
    <PageTransition>
    <div className="inst">
      <ScrollReveal />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <header className="inst-header">
        <div className="wrap">
          <Link href="/" className="inst-brand" aria-label={`${INSTITUTE.name} home`}>
            <span className="inst-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round">
                <path d="M5 13l7-7 7 7M5 19l7-7 7 7" />
              </svg>
            </span>
            <span>
              <span className="inst-brand-name">{INSTITUTE.name}</span>
              <span className="inst-brand-sub">{INSTITUTE.tagline}</span>
            </span>
          </Link>
          <nav aria-label="Sections" className="inst-nav">
            {NAV.map((n) => <a key={n.href} href={n.href}>{n.label}</a>)}
          </nav>
          <LoginButton className="inst-btn-sm" />
        </div>
      </header>

      <main id="main">
        {/* Hero */}
        <section className="inst-hero" aria-labelledby="hero-title">
          <Image
            src={lobby}
            alt={`Students of ${INSTITUTE.name} in uniform at the front desk of the training hotel lobby`}
            fill
            sizes="100vw"
            placeholder="blur"
            loading="eager"
            fetchPriority="high"
            className="inst-hero-img"
          />
          <div className="inst-hero-shade" aria-hidden="true" />
          <div className="wrap inst-hero-body">
            <span className="inst-eyebrow">{INSTITUTE.tagline} · Online</span>
            <h1 id="hero-title">Where hospitality careers begin.</h1>
            <p className="inst-lead">
              {INSTITUTE.name} trains the hoteliers, chefs and guest-service professionals of tomorrow through
              practical, industry-led education and a modern online learning portal.
            </p>
            <div className="inst-cta">
              <LoginButton className="inst-btn-lg">Log in to {SITE.name}</LoginButton>
              <a href="#programmes" className="inst-btn inst-btn-ghost inst-btn-lg">Explore programmes</a>
            </div>
            <p className="inst-hero-note">
              Students and faculty: log in with the account your campus admin created for you.
            </p>
          </div>
        </section>

        {/* Quick facts */}
        <section className="inst-facts" aria-label="At a glance">
          <div className="wrap inst-facts-grid">
            {FACTS.map((f, i) => (
              <div className="inst-fact" key={f.title} {...reveal(i)}>
                <span className="inst-icon"><Icon name={f.icon} size={22} /></span>
                <div>
                  <strong>{f.title}</strong>
                  <span>{f.text}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* About */}
        <section className="inst-section" id="about" aria-labelledby="about-title">
          <div className="wrap inst-about">
            <div {...reveal()}>
              <span className="inst-kicker">About the institute</span>
              <h2 id="about-title">Learning the craft of hospitality, the way the industry works.</h2>
            </div>
            <div className="inst-prose" {...reveal(1)}>
              <p>
                {INSTITUTE.name} is a hotel management academy dedicated to {INSTITUTE.established.toLowerCase()}.
                Our programmes combine classroom learning with hours of practical training in kitchens, restaurants
                and a working mock hotel, so students graduate ready for the floor, not just the exam hall.
              </p>
              <p>
                Faculty with years of industry experience teach every core department of a hotel: food production,
                food and beverage service, front office and housekeeping. Students also learn the accounting,
                marketing, hygiene and communication skills that hospitality careers demand.
              </p>
              <ul className="inst-values">
                <li><strong>Service</strong> Guests first, always.</li>
                <li><strong>Craft</strong> Skills practised until they are second nature.</li>
                <li><strong>Integrity</strong> Professional standards in every task.</li>
              </ul>
            </div>
          </div>
        </section>

        {/* Programmes */}
        <section className="inst-section inst-section-alt" id="programmes" aria-labelledby="prog-title">
          <div className="wrap">
            <div {...reveal()}>
              <span className="inst-kicker">Programmes</span>
              <h2 id="prog-title">Courses for every hospitality career</h2>
              <p className="inst-sub">From a full degree to short specialist certificates, every programme includes practical training and industry exposure.</p>
            </div>
            <div className="inst-programmes">
              {PROGRAMMES.map((p, i) => (
                <article className="inst-card" key={p.title} {...reveal(i % 2)}>
                  <span className="inst-length">{p.length}</span>
                  <h3>{p.title}</h3>
                  <p>{p.text}</p>
                  <ul className="inst-tags">{p.tags.map((t) => <li key={t}>{t}</li>)}</ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Campus */}
        <section className="inst-section" id="campus" aria-labelledby="campus-title">
          <div className="wrap">
            <div {...reveal()}>
              <span className="inst-kicker">Campus &amp; training</span>
              <h2 id="campus-title">Learn by doing, in real working spaces</h2>
              <p className="inst-sub">Our campus is built around the spaces you will work in after graduation.</p>
            </div>
            <div className="inst-facilities">
              {FACILITIES.map((f, i) => (
                <article className="inst-facility" key={f.title} {...reveal(i % 3)}>
                  <span className="inst-icon"><Icon name={f.icon} size={22} /></span>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Portal */}
        <section className="inst-portal" aria-labelledby="portal-title">
          <div className="wrap inst-portal-grid">
            <div {...reveal()}>
              <span className="inst-kicker inst-kicker-light">For enrolled students &amp; faculty</span>
              <h2 id="portal-title">{SITE.name}, our online learning portal</h2>
              <p>
                Everything about your course lives in one place. Teachers issue assessments and share resources,
                students keep track of deadlines and results, and the campus admin manages accounts and publishes
                exam results.
              </p>
              <LoginButton className="inst-btn-lg">Log in to {SITE.name}</LoginButton>
            </div>
            <ul className="inst-portal-list">
              {PORTAL.map((p, i) => (
                <li key={p.text} {...reveal(i)}><span className="inst-icon"><Icon name={p.icon} size={20} /></span>{p.text}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* Admissions */}
        <section className="inst-section inst-section-alt" id="admissions" aria-labelledby="adm-title">
          <div className="wrap">
            <div {...reveal()}>
              <span className="inst-kicker">Admissions</span>
              <h2 id="adm-title">Joining {INSTITUTE.name}</h2>
              <p className="inst-sub">Applicants who have completed 10+2 (any stream) can apply for the degree programme; diplomas and certificates are open to school leavers and working professionals.</p>
            </div>
            <ol className="inst-steps">
              <li {...reveal(0)}><strong>Apply</strong><span>Contact the admissions office for the application form and programme details.</span></li>
              <li {...reveal(1)}><strong>Interview</strong><span>Attend a short aptitude test and personal interview on campus.</span></li>
              <li {...reveal(2)}><strong>Enrol</strong><span>Confirm your seat, collect your uniform and receive your {SITE.name} login.</span></li>
            </ol>
          </div>
        </section>

        {/* Contact */}
        <section className="inst-section" id="contact" aria-labelledby="contact-title">
          <div className="wrap inst-contact">
            <div {...reveal()}>
              <span className="inst-kicker">Contact</span>
              <h2 id="contact-title">Visit or get in touch</h2>
              <p className="inst-sub">Our admissions team is happy to answer questions about programmes, fees and campus visits.</p>
            </div>
            <dl className="inst-contact-list" {...reveal(1)}>
              <div><dt>Email</dt><dd><a href={`mailto:${INSTITUTE.email}`}>{INSTITUTE.email}</a></dd></div>
              <div><dt>Phone</dt><dd><a href={`tel:${INSTITUTE.phone.replace(/\s/g, "")}`}>{INSTITUTE.phone}</a></dd></div>
              <div><dt>Address</dt><dd>{INSTITUTE.address}</dd></div>
              <div><dt>Office hours</dt><dd>{INSTITUTE.hours}</dd></div>
            </dl>
          </div>
        </section>
      </main>

      <footer className="inst-footer">
        <div className="wrap">
          <span>© {new Date().getFullYear()} {INSTITUTE.name} · {INSTITUTE.tagline}</span>
          <nav aria-label="Footer" className="row">
            <a href="#programmes">Programmes</a>
            <a href="#admissions">Admissions</a>
            <Link href="/login" transitionTypes={["nav-forward"]}>{SITE.name} login</Link>
          </nav>
        </div>
      </footer>
    </div>
    </PageTransition>
  );
}
