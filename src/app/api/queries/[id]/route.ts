import { NextResponse } from "next/server";
import { getQuery } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const stored = getQuery(id);
  if (!stored) {
    return NextResponse.json({ error: "Query not found" }, { status: 404 });
  }
  return NextResponse.json(stored);
}
