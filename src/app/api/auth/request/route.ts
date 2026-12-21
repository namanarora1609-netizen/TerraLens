import { NextRequest } from "next/server";
import { issueMagicCode } from "@/lib/auth";
import { sendEmail, magicCodeEmail, emailConfigured } from "@/lib/email";
import { rateLimit, clientKey } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

/** POST /api/auth/request { email } -> magic code. Dev mode returns the code in the response. */
export async function POST(req: NextRequest) {
  const { email } = (await req.json().catch(() => ({}))) as { email?: string };
  const clean = (email ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) {
    return new Response(JSON.stringify({ error: "valid email required" }), { status: 400 });
  }
  const rl = rateLimit(clientKey(req, "auth-request"), 5, 10 * 60 * 1000);
  if (!rl.ok) {
    return new Response(JSON.stringify({ error: "too many requests", retryAfterSec: rl.retryAfterSec }), {
      status: 429,
      headers: { "Retry-After": String(rl.retryAfterSec) },
    });
  }

  const { code, expiresAt } = issueMagicCode(clean);
  const emailDeliveryConfigured = emailConfigured();
  if (emailDeliveryConfigured) await sendEmail({ to: clean, subject: "Your TerraLens sign-in code", html: magicCodeEmail(code), kind: "magic-code" });
  return new Response(
    JSON.stringify({
      ok: true,
      expiresAt,
      // Honest dev behaviour: without email delivery configured, the code is
      // surfaced here so sign-in works end to end. Phase 4 adds Resend.
      devCode: emailDeliveryConfigured ? undefined : code,
      note: emailDeliveryConfigured
        ? "check your inbox"
        : "email delivery not configured — code shown for development",
    }),
    { headers: { "Content-Type": "application/json" } }
  );
}
