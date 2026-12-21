// Credit system: 1,000 free credits/month. Deduct on use, log every movement,
// gate actions at zero with an upgrade prompt.

import { randomUUID } from "crypto";
import { db } from "./db";
import { FREE_MONTHLY_CREDITS, type User } from "./auth";

export const COSTS = {
  aiAnalysis: 25, // query-mode AI analyst run (imagery fetch + 3 model calls)
  trackCreate: 10, // save a new track
  trackRecheck: 5, // scheduled/on-demand re-check of a track
} as const;

export class InsufficientCredits extends Error {
  constructor(public balance: number, public needed: number) {
    super(`Insufficient credits: need ${needed}, balance ${balance}`);
  }
}

export function spendCredits(user: User, amount: number, reason: string): number {
  const fresh = db.prepare(`SELECT credits FROM users WHERE id = ?`).get(user.id) as
    | { credits: number }
    | undefined;
  const balance = fresh?.credits ?? 0;
  if (balance < amount) throw new InsufficientCredits(balance, amount);
  const after = balance - amount;
  const tx = db.transaction(() => {
    db.prepare(`UPDATE users SET credits = ? WHERE id = ?`).run(after, user.id);
    db.prepare(
      `INSERT INTO credit_events (id, user_id, delta, reason, balance_after, created_at) VALUES (?, ?, ?, ?, ?, ?)`
    ).run(randomUUID(), user.id, -amount, reason, after, new Date().toISOString());
  });
  tx();
  return after;
}

export interface CreditEvent {
  delta: number;
  reason: string;
  balanceAfter: number;
  createdAt: string;
}

export function creditHistory(userId: string, limit = 30): CreditEvent[] {
  const rows = db
    .prepare(`SELECT * FROM credit_events WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`)
    .all(userId, limit) as Array<{ delta: number; reason: string; balance_after: number; created_at: string }>;
  return rows.map((r) => ({
    delta: r.delta,
    reason: r.reason,
    balanceAfter: r.balance_after,
    createdAt: r.created_at,
  }));
}

export function refillDemoUserIfNeeded(userId: string) {
  db.prepare(`UPDATE users SET credits = ? WHERE id = ? AND credits < ?`).run(
    FREE_MONTHLY_CREDITS,
    userId,
    FREE_MONTHLY_CREDITS
  );
}
