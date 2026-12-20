import { NextRequest, NextResponse } from "next/server";
import { geocode } from "@/lib/nominatim";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim();
  if (!q) {
    return NextResponse.json({ error: "Missing ?q= place query" }, { status: 400 });
  }
  const place = await geocode(q);
  if (!place) {
    return NextResponse.json(
      { error: `Could not find "${q}". Try a city or landmark name like "Abilene, Texas".` },
      { status: 404 }
    );
  }
  return NextResponse.json({ place });
}
