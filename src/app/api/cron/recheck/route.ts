import { NextRequest } from "next/server";
import { dueTracks, recheckTrack, type RecheckOutcome } from "@/lib/tracks";

export const dynamic = "force-dynamic";

/**
 * GET /api/cron/recheck — background scheduler endpoint (Vercel Cron / any cron).
 * Optional CRON_SECRET env: request must send `Authorization: Bearer <secret>`.
 * Demo tracks re-check free; user tracks run under the owner's account but the
 * scheduler itself does not deduct credits (re-checks are prepaid via track cost).
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });
  }
  const tracks = dueTracks();
  const results: Array<{ track: string; outcome: RecheckOutcome }> = [];
  for (const t of tracks) {
    try {
      const outcome = await recheckTrack(t);
      results.push({ track: t.name, outcome });
    } catch (err) {
      results.push({
        track: t.name,
        outcome: { status: "no-new-imagery", message: String(err).slice(0, 200) },
      });
    }
  }
  return new Response(JSON.stringify({ ran: results.length, results }), {
    headers: { "Content-Type": "application/json" },
  });
}
