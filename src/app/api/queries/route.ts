import { NextRequest, NextResponse } from "next/server";
import { createQuery, listQueries, PlaceNotFoundError } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ queries: listQueries() });
}

export async function POST(req: NextRequest) {
  let body: { question?: string; place?: string; days?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const question = (body.question ?? "").toString();
  const place = (body.place ?? "").toString();
  if (!place.trim()) {
    return NextResponse.json({ error: "A place is required" }, { status: 400 });
  }

  try {
    const stored = await createQuery({ question, place, days: body.days });
    return NextResponse.json({
      id: stored.id,
      place: stored.placeResolved,
      captureCount: stored.captures.length,
    });
  } catch (err) {
    if (err instanceof PlaceNotFoundError) {
      return NextResponse.json(
        {
          error: `We couldn't find "${err.placeQuery}". Try a nearby city or landmark, e.g. "Abilene, Texas".`,
        },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Query failed" },
      { status: 500 }
    );
  }
}
