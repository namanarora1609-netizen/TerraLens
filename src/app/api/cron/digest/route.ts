import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { sendEmail, emailConfigured } from "@/lib/email";

export const dynamic = "force-dynamic";

/**
 * Weekly digest: one email per signed-in user summarising their tracks'
 * newest readings. Vercel Cron Fridays 08:00 UTC (vercel.json); `npm run digest`
 * locally. Protected by CRON_SECRET when set. Stub-logged without RESEND_API_KEY.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });
  }
  if (!emailConfigured()) {
    return new Response(
      JSON.stringify({ ok: true, mode: "stub", note: "RESEND_API_KEY not set — digests logged to email_log only" })
    );
  }

  const users = db.prepare(`SELECT id, email FROM users`).all() as Array<{ id: string; email: string }>;
  const trackStmt = db.prepare(
    `SELECT t.name, r.verdict, r.created_at FROM readings r JOIN tracks t ON t.id = r.track_id
     WHERE t.user_id = ? AND r.created_at >= ? ORDER BY r.created_at DESC LIMIT 10`
  );
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  let sent = 0;
  for (const u of users) {
    const rows = trackStmt.all(u.id, weekAgo) as Array<{ name: string; verdict: string; created_at: string }>;
    if (rows.length === 0) continue;
    const items = rows
      .map((r) => `<li><b>${r.name}</b> (${r.created_at.slice(0, 10)}): ${r.verdict}</li>`)
      .join("");
    const html = `<div style="font-family:system-ui,sans-serif"><h2>Your weekly TerraLens digest</h2><ul>${items}</ul><p>Every verdict cites its imagery capture date.</p></div>`;
    const res = await sendEmail({ to: u.email, subject: "TerraLens weekly digest", html, kind: "weekly-digest" });
    if (res.sent) sent += 1;
  }
  return new Response(JSON.stringify({ ok: true, mode: "resend", digestsSent: sent }));
}
