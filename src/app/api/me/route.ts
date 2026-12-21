import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** GET /api/me -> signed-in user + credit balance, or 401. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response(JSON.stringify({ error: "not signed in" }), { status: 401 });
  return new Response(
    JSON.stringify({ email: user.email, credits: user.credits }),
    { headers: { "Content-Type": "application/json" } }
  );
}
