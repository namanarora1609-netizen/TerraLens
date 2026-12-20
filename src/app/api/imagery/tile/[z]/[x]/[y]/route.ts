import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Tile proxy: /api/imagery/tile/{z}/{x}/{y}?url=<COG url>
 *
 * The TiTiler demo instance does not send CORS headers, so the browser cannot
 * fetch tiles directly. We proxy them server-side. The ?url= param is the
 * public AWS Open Data COG that TiTiler will read.
 */
const TITILER = process.env.TITILER_URL || "https://titiler.xyz";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ z: string; x: string; y: string }> }
) {
  const { z: zRaw, x: xRaw, y: yRaw } = await params;
  const z = parseInt(zRaw, 10);
  const x = parseInt(xRaw, 10);
  const y = parseInt(yRaw, 10);
  const url = req.nextUrl.searchParams.get("url");

  if (Number.isNaN(z) || Number.isNaN(x) || Number.isNaN(y) || !url) {
    return new NextResponse("missing or invalid params", { status: 400 });
  }
  let target: URL;
  try {
    target = new URL(url);
  } catch {
    return new NextResponse("invalid url", { status: 400 });
  }
  // Only public AWS Open Data COG buckets (earth-search / sentinel-cogs) are
  // forwarded — this keeps the proxy from being used as an open relay.
  if (target.protocol !== "https:" || !/(^|\.)amazonaws\.com$/.test(target.hostname)) {
    return new NextResponse("url host not allowed", { status: 403 });
  }

  const upstream = `${TITILER}/cog/tiles/WebMercatorQuad/${z}/${x}/${y}?url=${encodeURIComponent(url)}`;
  try {
    const res = await fetch(upstream, { signal: AbortSignal.timeout(45000) });
    if (res.status === 404) {
      // tile outside the COG extent — normal for granule neighbours
      return new NextResponse(null, { status: 404 });
    }
    if (!res.ok || !res.body) {
      return new NextResponse(`upstream error ${res.status}`, { status: 502 });
    }
    return new NextResponse(res.body, {
      status: 200,
      headers: {
        "Content-Type": res.headers.get("content-type") ?? "image/png",
        "Cache-Control": "public, max-age=86400, immutable",
      },
    });
  } catch {
    return new NextResponse("tile fetch failed", { status: 502 });
  }
}
