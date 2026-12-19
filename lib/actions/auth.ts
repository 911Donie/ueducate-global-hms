"use server";

import { redirect } from "next/navigation";
import { mutate, readDB } from "../db";
import { createSession, destroySession } from "../auth";
import { hashPassword, verifyPassword } from "../password";
import { isValidISODate } from "../dates";
import { EMAIL_RE, fail, str, succeed } from "../form";
import type { ActionState } from "../types";

/** One login for everyone: the account decides whether it is an admin, teacher or student. */
export async function loginAction(prev: ActionState, fd: FormData): Promise<ActionState> {
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!email || !password) return fail(prev, "Enter your email and password.");

  const db = await readDB();
  const user = db.users.find((u) => u.email === email);
  if (!user || !verifyPassword(password, user.passwordHash)) return fail(prev, "Incorrect email or password.");
  await createSession(user.id);
  redirect("/dashboard");
}

/* ---------------- Forgot password ---------------- */

// Simple in-memory brake on guessing: 5 failed attempts per email per 15 minutes.
const RESET_WINDOW_MS = 15 * 60 * 1000;
const RESET_MAX_FAILS = 5;
const resetFails = new Map<string, { count: number; since: number }>();

function tooManyResetAttempts(email: string): boolean {
  const entry = resetFails.get(email);
  if (!entry) return false;
  if (Date.now() - entry.since > RESET_WINDOW_MS) {
    resetFails.delete(email);
    return false;
  }
  return entry.count >= RESET_MAX_FAILS;
}

function recordResetFail(email: string) {
  const entry = resetFails.get(email);
  if (!entry || Date.now() - entry.since > RESET_WINDOW_MS) resetFails.set(email, { count: 1, since: Date.now() });
  else entry.count++;
}

/**
 * Reset a password by confirming the details given at sign-up (email, date of
 * birth and phone number). The app has no email service, so this stands in for
 * an emailed reset link. All existing sessions for the account are signed out.
 */
export async function resetPasswordAction(prev: ActionState, fd: FormData): Promise<ActionState> {
  const email = str(fd, "email").toLowerCase();
  const dob = str(fd, "dob");
  const phone = str(fd, "phone").replace(/[\s-]/g, "");
  const password = String(fd.get("password") ?? "");
  const confirm = String(fd.get("confirm") ?? "");

  if (!EMAIL_RE.test(email)) return fail(prev, "Enter the email you signed up with.");
  if (!isValidISODate(dob)) return fail(prev, "Enter your date of birth.");
  if (!phone) return fail(prev, "Enter the phone number you signed up with.");
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password))
    return fail(prev, "New password must be at least 8 characters and include a letter and a number.");
  if (password !== confirm) return fail(prev, "New passwords do not match.");
  if (tooManyResetAttempts(email)) return fail(prev, "Too many attempts. Please wait 15 minutes and try again.");

  const norm = (p: string) => p.replace(/^\+?91(?=\d{10}$)/, ""); // accept with or without +91
  const ok = await mutate((db) => {
    const user = db.users.find((u) => u.email === email);
    if (!user || user.dob !== dob || norm(user.phone) !== norm(phone)) return false;
    user.passwordHash = hashPassword(password);
    db.sessions = db.sessions.filter((s) => s.userId !== user.id);
    return true;
  });

  if (!ok) {
    recordResetFail(email);
    // Same message whether or not the email exists, so accounts can't be discovered.
    return fail(prev, "Those details don't match our records. Check your email, date of birth and phone number.");
  }
  resetFails.delete(email);
  return succeed(prev, "Your password has been reset. You can now log in with your new password.");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/login");
}
