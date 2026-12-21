import { NextRequest } from "next/server";
import { verifyMagicCode, createSessionForUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** POST /api/auth/verify { email, code } -> sets session cookie. */
export async function POST(req: NextRequest) {
  const { email, code } = (await req.json().catch(() => ({}))) as { email?: string; code?: string };
  const clean = (email ?? "").trim().toLowerCase();
  if (!clean || !code) {
    return new Response(JSON.stringify({ error: "email and code required" }), { status: 400 });
  }
  const user = verifyMagicCode(clean, code);
  if (!user) {
    return new Response(JSON.stringify({ error: "invalid or expired code" }), { status: 401 });
  }
  await createSessionForUser(user.id);
  return new Response(
    JSON.stringify({ ok: true, email: user.email, credits: user.credits }),
    { headers: { "Content-Type": "application/json" } }
  );
}
