import { ImageResponse } from "next/og";
import { db } from "@/lib/db";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "TerraLens reading";

export default async function OgImage({ params }: { params: Promise<{ readingId: string }> }) {
  const { readingId } = await params;
  const row = db
    .prepare(
      `SELECT r.verdict, r.created_at, r.evidence_json, t.name FROM readings r JOIN tracks t ON t.id = r.track_id WHERE r.id = ?`
    )
    .get(readingId) as { verdict: string; created_at: string; evidence_json: string; name: string } | undefined;

  const verdict = row?.verdict ?? "Reading not found";
  const trackName = row?.name ?? "TerraLens";
  const date = row ? `${row.created_at.slice(0, 10)}` : "";
  const ev = row ? (JSON.parse(row.evidence_json) as Array<{ dateLabel: string }>) : [];
  const dates = ev.map((e) => e.dateLabel).join("  vs  ");

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column",
          justifyContent: "space-between", background: "linear-gradient(135deg, #0b1220 0%, #10253a 100%)",
          padding: 56, color: "white", fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", fontSize: 30, fontWeight: 700 }}>🛰️ TerraLens</div>
          <div style={{ display: "flex", fontSize: 22, color: "#7dd3fc" }}>{date}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", fontSize: 26, color: "#94a3b8" }}>{trackName}</div>
          <div style={{ display: "flex", fontSize: 52, fontWeight: 800, lineHeight: 1.15 }}>
            {verdict.slice(0, 110)}
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 24, color: "#94a3b8" }}>
          <div style={{ display: "flex" }}>🗓️ imagery: {dates || "—"}</div>
          <div style={{ display: "flex" }}>every claim dated</div>
        </div>
      </div>
    ),
    size
  );
}
