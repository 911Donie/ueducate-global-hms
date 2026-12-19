import type { ActionState } from "./types";

export const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
export const num = (fd: FormData, key: string) => Number(str(fd, key));

export const fail = (prev: ActionState, error: string): ActionState => ({ ok: false, error, n: prev.n });
export const succeed = (prev: ActionState, message: string): ActionState => ({ ok: true, message, n: prev.n + 1 });

export const initialState: ActionState = { ok: false, n: 0 };

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PHONE_RE = /^\+?[0-9]{10,15}$/;

export function isSafeUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}
