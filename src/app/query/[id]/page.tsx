import { notFound } from "next/navigation";
import Link from "next/link";
import QueryExperience from "@/components/QueryExperience";
import AnalysisPanel from "@/components/AnalysisPanel";
import { getQuery } from "@/lib/queries";
import { getStoredAnalysis } from "@/lib/ai/pipeline";

export const dynamic = "force-dynamic";

export default async function QueryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const stored = getQuery(id);
  if (!stored) notFound();

  return (
    <div className="flex flex-col gap-6 pt-6">
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="text-sm text-white/50 transition hover:text-cyan-300"
        >
          ← New question
        </Link>
        <span className="text-xs uppercase tracking-widest text-white/30">
          query mode
        </span>
      </div>
      <QueryExperience
        query={{
          id: stored.id,
          question: stored.question,
          placeQuery: stored.placeQuery,
          placeResolved: stored.placeResolved,
          geocodeFallback: stored.geocodeFallback,
          bbox: stored.bbox,
          createdAt: stored.createdAt,
        }}
        captures={stored.captures}
        initialLeftId={stored.leftCaptureId}
        initialRightId={stored.rightCaptureId}
      />
      <AnalysisPanel
        queryId={stored.id}
        captures={stored.captures}
        leftId={stored.leftCaptureId}
        rightId={stored.rightCaptureId}
        bbox={stored.bbox}
        stored={
          (() => {
            const a = getStoredAnalysis(stored.id);
            return a
              ? { answerMd: a.answerMd, provider: a.provider, model: a.model, createdAt: a.createdAt }
              : null;
          })()
        }
      />
    </div>
  );
}
