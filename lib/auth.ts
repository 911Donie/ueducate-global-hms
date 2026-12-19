import crypto from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { mutate, readDB } from "./db";
import type { SafeUser } from "./types";

const COOKIE = "hm_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // one week

const sha256 = (value: string) => crypto.createHash("sha256").update(value).digest("hex");

export async function createSession(userId: string): Promise<void> {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = Date.now() + MAX_AGE_SECONDS * 1000;
  await mutate((db) => {
    db.sessions = db.sessions.filter((s) => s.expiresAt > Date.now());
    db.sessions.push({ tokenHash: sha256(token), userId, expiresAt });
  });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) {
    const hash = sha256(token);
    await mutate((db) => {
      db.sessions = db.sessions.filter((s) => s.tokenHash !== hash);
    });
  }
  store.delete(COOKIE);
}

/** The signed-in user, or null. Cached per request. */
export const getCurrentUser = cache(async (): Promise<SafeUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const db = await readDB();
  const hash = sha256(token);
  const session = db.sessions.find((s) => s.tokenHash === hash);
  if (!session || session.expiresAt < Date.now()) return null;
  const user = db.users.find((u) => u.id === session.userId);
  if (!user) return null;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { passwordHash, ...safe } = user;
  return safe;
});

export async function requireUser(): Promise<SafeUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireTeacher(): Promise<SafeUser> {
  const user = await requireUser();
  if (user.role !== "teacher") redirect("/dashboard");
  return user;
}

export async function requireAdmin(): Promise<SafeUser> {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/dashboard");
  return user;
}

/** A student or teacher. The admin has its own pages and is sent to the dashboard. */
export async function requireMember(): Promise<SafeUser> {
  const user = await requireUser();
  if (user.role === "admin") redirect("/dashboard");
  return user;
}

export async function requireStudent(): Promise<SafeUser> {
  const user = await requireUser();
  if (user.role !== "student") redirect("/dashboard");
  return user;
}
