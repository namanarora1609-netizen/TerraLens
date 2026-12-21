import { NextRequest } from "next/server";
import { getQuery } from "@/lib/queries";
import { runAnalysisPipeline } from "@/lib/ai/pipeline";

export const dynamic = "force-dynamic";

/**
 * POST /api/analyze { queryId }
 * Server-Sent Events stream: plan -> observations -> answer (deltas) -> done.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { queryId?: string };
  const queryId = body.queryId;
  if (!queryId) {
    return new Response(JSON.stringify({ error: "queryId required" }), { status: 400 });
  }
  const query = getQuery(queryId);
  if (!query) {
    return new Response(JSON.stringify({ error: "query not found" }), { status: 404 });
  }

  const left =
    query.captures.find((c) => c.id === query.leftCaptureId) ?? query.captures[0] ?? null;
  const right =
    query.captures.find((c) => c.id === query.rightCaptureId) ??
    query.captures.find((c) => c.id !== left?.id) ??
    null;
  if (!left || !right) {
    return new Response(
      JSON.stringify({ error: "at least two captures are needed for comparison" }),
      { status: 409 }
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      };
      try {
        await runAnalysisPipeline(query, left, right, send, req.nextUrl.origin);
      } catch (err) {
        send({ stage: "error", message: String(err).slice(0, 500) });
      } finally {
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
