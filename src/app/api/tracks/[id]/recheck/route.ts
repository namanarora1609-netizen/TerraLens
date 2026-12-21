import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getTrack, recheckTrack } from "@/lib/tracks";
import { spendCredits, COSTS, InsufficientCredits } from "@/lib/credits";

export const dynamic = "force-dynamic";

/** POST /api/tracks/[id]/recheck — costs 5 credits; returns a new reading or "no new imagery". */
export async function POST(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response(
      JSON.stringify({ error: "sign_in_required", message: "Sign in to run a re-check (5 credits)." }),
      { status: 401 }
    );
  }
  const { id } = await ctx.params;
  const track = getTrack(id);
  if (!track) return new Response(JSON.stringify({ error: "track not found" }), { status: 404 });

  try {
    const balanceAfter = spendCredits(user, COSTS.trackRecheck, `track re-check: ${track.name}`);
    const outcome = await recheckTrack(track);
    return new Response(
      JSON.stringify({ ...outcome, credits: balanceAfter }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (err) {
    if (err instanceof InsufficientCredits) {
      return new Response(
        JSON.stringify({ error: "insufficient_credits", balance: err.balance, needed: err.needed }),
        { status: 402 }
      );
    }
    return new Response(JSON.stringify({ error: String(err).slice(0, 300) }), { status: 500 });
  }
}
