"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon, type IconName } from "./Icon";
import { Brand } from "./Brand";
import { logoutAction } from "@/lib/actions/auth";
import type { Role } from "@/lib/types";

type NavItem = { href: string; label: string; icon: IconName };

const MEMBER_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "home" },
  { href: "/courses", label: "My Courses", icon: "book" },
  { href: "/assessments", label: "Assessments & Quizzes", icon: "quiz" },
  { href: "/calendar", label: "Calendar", icon: "calendar" },
  { href: "/results", label: "Exam Results", icon: "chart" },
  { href: "/resources", label: "Resources", icon: "folder" },
  { href: "/registration", label: "Course Registration", icon: "register" },
];

const ADMIN_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "home" },
  { href: "/login-generator", label: "Login Generator", icon: "users" },
  { href: "/manage-courses", label: "Courses", icon: "book" },
  { href: "/results", label: "Publish Results", icon: "chart" },
];

const ROLE_LABEL: Record<Role, string> = { admin: "Administrator", teacher: "Teacher", student: "Student" };

interface Props {
  name: string;
  role: Role;
  batch: string;
  pendingCount: number;
}

export function Sidebar({ name, role, batch, pendingCount }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // Course registration is for students; the admin assigns teachers to courses.
  const nav = role === "admin" ? ADMIN_NAV : role === "teacher" ? MEMBER_NAV.filter((n) => n.href !== "/registration") : MEMBER_NAV;
  // The count badge sits on Assessments for students and teachers, on Publish Results for the admin.
  const badgeHref = role === "admin" ? "/results" : "/assessments";

  // Close the drawer after navigating on small screens.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const initials = name
    .replace(/^(prof|dr|mr|ms|mrs)\.?\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  return (
    <>
      <div className="topbar">
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          aria-label="Open navigation menu"
          aria-expanded={open}
          aria-controls="app-sidebar"
          onClick={() => setOpen(true)}
        >
          <Icon name="menu" />
        </button>
        <Brand href="/dashboard" className="topbar-brand" />
      </div>

      <div className="backdrop" data-open={open} onClick={() => setOpen(false)} aria-hidden="true" />

      <aside id="app-sidebar" className="sidebar" data-open={open} aria-label="Main navigation">
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <Brand href="/dashboard" />
        </div>

        <nav>
          <p className="nav-label">Menu</p>
          <ul className="nav">
            {nav.map((item) => {
              const active = pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <li key={item.href}>
                  <Link href={item.href} aria-current={active ? "page" : undefined}>
                    <Icon name={item.icon} />
                    <span>{item.label}</span>
                    {item.href === badgeHref && pendingCount > 0 && (
                      <span className="nav-count" aria-label={`${pendingCount} pending`}>{pendingCount}</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <span className="avatar" aria-hidden="true">{initials || "?"}</span>
            <div className="user-meta">
              <div className="user-name" title={name}>{name}</div>
              <div className="user-role">{ROLE_LABEL[role]}</div>
              {batch && <div className="user-role">Batch {batch}</div>}
            </div>
          </div>
          <form action={logoutAction}>
            <button type="submit" className="btn btn-ghost btn-sm" style={{ width: "100%", justifyContent: "flex-start" }}>
              <Icon name="logout" size={18} /> Log out
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}
