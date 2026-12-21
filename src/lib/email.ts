// Email via Resend, behind an env var. Without RESEND_API_KEY everything
// degrades to an honest logged stub so the app stays fully runnable.

import { db } from "./db";

const FROM = process.env.EMAIL_FROM ?? "TerraLens <noreply@terralens.app>";

interface SendArgs {
  to: string;
  subject: string;
  html: string;
  kind: string; // audit label: "magic-code" | "weekly-digest" | ...
}

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

export async function sendEmail({ to, subject, html, kind }: SendArgs): Promise<{ sent: boolean; note: string }> {
  if (!emailConfigured()) {
    // Stub: record it so behaviour is observable in dev without a key.
    db.prepare(`INSERT INTO email_log (id, to_email, subject, kind, sent, note, created_at) VALUES (?, ?, ?, ?, 0, ?, ?)`)
      .run(crypto.randomUUID(), to, subject, kind, "stub — RESEND_API_KEY not set", new Date().toISOString());
    return { sent: false, note: "stub — RESEND_API_KEY not set" };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: FROM, to: [to], subject, html }),
    });
    const ok = res.ok;
    const note = ok ? "sent via Resend" : `resend error ${res.status}`;
    db.prepare(`INSERT INTO email_log (id, to_email, subject, kind, sent, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run(crypto.randomUUID(), to, subject, kind, ok ? 1 : 0, note, new Date().toISOString());
    return { sent: ok, note };
  } catch (err) {
    const note = `resend unreachable: ${String(err).slice(0, 120)}`;
    db.prepare(`INSERT INTO email_log (id, to_email, subject, kind, sent, note, created_at) VALUES (?, ?, ?, ?, 0, ?, ?)`)
      .run(crypto.randomUUID(), to, subject, kind, note, new Date().toISOString());
    return { sent: false, note };
  }
}

export function magicCodeEmail(code: string): string {
  return `<div style="font-family:system-ui,sans-serif;max-width:480px">
  <h2>Your TerraLens sign-in code</h2>
  <p style="font-size:32px;font-weight:700;letter-spacing:6px">${code}</p>
  <p>This code expires in 15 minutes. If you did not request it, ignore this email.</p>
</div>`;
}
