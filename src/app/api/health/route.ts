import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** GET /api/health — embedded-desktop readiness probe and status. */
export async function GET() {
  let dbOk = true;
  try {
    db.prepare(`SELECT 1`).get();
  } catch {
    dbOk = false;
  }
  return new Response(
    JSON.stringify({ ok: true, db: dbOk, app: "TerraLens", version: "1.0.0" }),
    { headers: { "Content-Type": "application/json" } }
  );
}
