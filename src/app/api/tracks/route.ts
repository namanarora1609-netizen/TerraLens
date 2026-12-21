import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createTrack, listTracks } from "@/lib/tracks";
import { spendCredits, COSTS, InsufficientCredits } from "@/lib/credits";

export const dynamic = "force-dynamic";

/** GET /api/tracks -> user's tracks + demo tracks. */
export async function GET() {
  const user = await getCurrentUser();
  return new Response(JSON.stringify({ tracks: listTracks(user?.id ?? null) }), {
    headers: { "Content-Type": "application/json" },
  });
}

/** POST /api/tracks { name, place, standingQuestion, cadenceDays } — costs 10 credits. */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response(
      JSON.stringify({ error: "sign_in_required", message: "Sign in to create a track (10 credits)." }),
      { status: 401 }
    );
  }
  const body = (await req.json().catch(() => ({}))) as {
    name?: string;
    place?: string;
    standingQuestion?: string;
    cadenceDays?: number;
  };
  if (!body.name?.trim() || !body.place?.trim()) {
    return new Response(JSON.stringify({ error: "name and place required" }), { status: 400 });
  }
  try {
    const balanceAfter = spendCredits(user, COSTS.trackCreate, `track create: ${body.name.trim()}`);
    const track = await createTrack({
      userId: user.id,
      name: body.name,
      place: body.place,
      standingQuestion: body.standingQuestion ?? "",
      cadenceDays: body.cadenceDays ?? 5,
    });
    return new Response(
      JSON.stringify({ track, credits: balanceAfter }),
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
