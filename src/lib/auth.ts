// Lightweight, DB-backed email sign-in (magic code). No third-party dependency.
// In development the code is returned in the API response (documented honestly);
// Phase 4 wires optional email delivery (Resend) behind an env var.

import { randomUUID, randomInt } from "crypto";
import { cookies } from "next/headers";
import { db } from "./db";

export const SESSION_COOKIE = "terralens_session";
export const FREE_MONTHLY_CREDITS = 1000;
const SESSION_DAYS = 30;

export interface User {
  id: string;
  email: string;
  credits: number;
  creditsMonth: string;
}

function rowToUser(r: { id: string; email: string; credits: number; credits_month: string }): User {
  return { id: r.id, email: r.email, credits: r.credits, creditsMonth: r.credits_month };
}

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

export function issueMagicCode(email: string): { code: string; expiresAt: string } {
  const code = String(randomInt(100000, 1000000));
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  db.prepare(`INSERT OR REPLACE INTO auth_codes (email, code, expires_at, created_at) VALUES (?, ?, ?, ?)`).run(
    email.toLowerCase(),
    code,
    expiresAt,
    new Date().toISOString()
  );
  return { code, expiresAt };
}

/** Validate a magic code; create the account on first sign-in. Returns null on bad/expired code. */
export function verifyMagicCode(email: string, code: string): User | null {
  const row = db.prepare(`SELECT * FROM auth_codes WHERE email = ?`).get(email.toLowerCase()) as
    | { code: string; expires_at: string }
    | undefined;
  if (!row || row.code !== code.trim() || new Date(row.expires_at).getTime() < Date.now()) return null;
  db.prepare(`DELETE FROM auth_codes WHERE email = ?`).run(email.toLowerCase());

  const existing = db.prepare(`SELECT * FROM users WHERE email = ?`).get(email.toLowerCase()) as
    | { id: string; email: string; credits: number; credits_month: string }
    | undefined;
  if (existing) {
    const user = rowToUser(existing);
    if (user.creditsMonth !== currentMonth()) {
      db.prepare(`UPDATE users SET credits = ?, credits_month = ? WHERE id = ?`).run(
        FREE_MONTHLY_CREDITS,
        currentMonth(),
        user.id
      );
      db.prepare(
        `INSERT INTO credit_events (id, user_id, delta, reason, balance_after, created_at) VALUES (?, ?, ?, ?, ?, ?)`
      ).run(
        randomUUID(),
        user.id,
        FREE_MONTHLY_CREDITS,
        "monthly free allowance refresh",
        FREE_MONTHLY_CREDITS,
        new Date().toISOString()
      );
      return { ...user, credits: FREE_MONTHLY_CREDITS, creditsMonth: currentMonth() };
    }
    return user;
  }

  const user: User = {
    id: randomUUID(),
    email: email.toLowerCase(),
    credits: FREE_MONTHLY_CREDITS,
    creditsMonth: currentMonth(),
  };
  db.prepare(`INSERT INTO users (id, email, credits, credits_month, created_at) VALUES (?, ?, ?, ?, ?)`).run(
    user.id,
    user.email,
    user.credits,
    user.creditsMonth,
    new Date().toISOString()
  );
  db.prepare(
    `INSERT INTO credit_events (id, user_id, delta, reason, balance_after, created_at) VALUES (?, ?, ?, ?, ?, ?)`
  ).run(randomUUID(), user.id, FREE_MONTHLY_CREDITS, "monthly free allowance", FREE_MONTHLY_CREDITS, new Date().toISOString());
  return user;
}

export async function setSessionCookie(token: string) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 3600,
  });
}

export async function createSessionForUser(userId: string): Promise<string> {
  const token = randomUUID() + randomUUID().replace(/-/g, "");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000).toISOString();
  db.prepare(`INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)`).run(
    token,
    userId,
    expiresAt,
    new Date().toISOString()
  );
  await setSessionCookie(token);
  return token;
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) db.prepare(`DELETE FROM sessions WHERE token = ?`).run(token);
  jar.delete(SESSION_COOKIE);
}

export async function getCurrentUser(): Promise<User | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?`
    )
    .get(token, new Date().toISOString()) as
    | { id: string; email: string; credits: number; credits_month: string }
    | undefined;
  if (!row) return null;
  const user = rowToUser(row);
  if (user.creditsMonth !== currentMonth()) {
    db.prepare(`UPDATE users SET credits = ?, credits_month = ? WHERE id = ?`).run(
      FREE_MONTHLY_CREDITS,
      currentMonth(),
      user.id
    );
    return { ...user, credits: FREE_MONTHLY_CREDITS, creditsMonth: currentMonth() };
  }
  return user;
}
