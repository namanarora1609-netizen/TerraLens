import { NextRequest, NextResponse } from "next/server";
import { searchCaptures, type BBox } from "@/lib/stac";

export const dynamic = "force-dynamic";

/**
 * GET /api/imagery?west=&south=&east=&north=&days=90
 * Lists available free-satellite captures (Sentinel-2 + Landsat) for a bbox
 * and date range, with capture dates, cloud cover and render URLs.
 */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const west = parseFloat(p.get("west") ?? "");
  const south = parseFloat(p.get("south") ?? "");
  const east = parseFloat(p.get("east") ?? "");
  const north = parseFloat(p.get("north") ?? "");
  const days = parseInt(p.get("days") ?? "90", 10);

  if ([west, south, east, north].some(Number.isNaN)) {
    return NextResponse.json(
      { error: "Provide west, south, east, north as decimal degrees" },
      { status: 400 }
    );
  }

  try {
    const captures = await searchCaptures([west, south, east, north], { days });
    return NextResponse.json({
      bbox: [west, south, east, north],
      days,
      count: captures.length,
      captures,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Imagery search failed" },
      { status: 502 }
    );
  }
}
