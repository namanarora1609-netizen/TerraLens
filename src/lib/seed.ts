// Seeds 2-3 demo tracks with real historical readings so the app looks alive
// on first visit. Runs lazily and once; failures are per-track and non-fatal.

import { db } from "./db";
import { createTrack } from "./tracks";

let seeding: Promise<void> | null = null;

export function ensureSeed(): Promise<void> {
  if (!seeding) seeding = seedIfEmpty().catch(() => {});
  return seeding;
}

async function seedIfEmpty(): Promise<void> {
  const row = db.prepare(`SELECT COUNT(*) AS n FROM tracks WHERE is_demo = 1`).get() as { n: number };
  if (row.n > 0) return;

  const demos = [
    {
      name: "AI data centre, Abilene",
      place: "Abilene, Texas",
      standingQuestion: "Is construction at the Stargate data centre site progressing?",
      cadenceDays: 5,
    },
    {
      name: "Strait of Hormuz tanker traffic",
      place: "Strait of Hormuz",
      standingQuestion: "How has shipping activity changed in the strait?",
      cadenceDays: 7,
    },
    {
      name: "Port of Singapore expansion",
      place: "Singapore",
      standingQuestion: "Is reclaimed land or new port infrastructure appearing?",
      cadenceDays: 10,
    },
  ];

  for (const d of demos) {
    try {
      await createTrack({
        userId: null,
        name: d.name,
        place: d.place,
        standingQuestion: d.standingQuestion,
        cadenceDays: d.cadenceDays,
        isDemo: true,
      });
    } catch {
      // skip a demo track whose geocoding/imagery failed — never break the page
    }
  }
}
