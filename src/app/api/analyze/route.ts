import { NextRequest } from "next/server";
import { getQuery } from "@/lib/queries";
import { getCurrentUser } from "@/lib/auth";
import { rateLimit, clientKey } from "@/lib/ratelimit";
import { spendCredits, COSTS, InsufficientCredits } from "@/lib/credits";
import { runAnalysisPipeline } from "@/lib/ai/pipeline";

export const dynamic = "force-dynamic";

/**
 * POST /api/analyze { queryId }
 * Server-Sent Events stream: plan -> observations -> answer (deltas) -> done.
 */
export async function POST(req: NextRequest) {
  const rl = rateLimit(clientKey(req, "analyze"), 10, 60 * 1000);
  if (!rl.ok) {
    return new Response(JSON.stringify({ error: "rate_limited", retryAfterSec: rl.retryAfterSec }), {
      status: 429,
      headers: { "Retry-After": String(rl.retryAfterSec) },
    });
  }
  const user = await getCurrentUser();
  if (!user) {
    return new Response(
      JSON.stringify({
        error: "sign_in_required",
        message: "Sign in to run the AI analyst (25 credits/month free).",
      }),
      { status: 401 }
    );
  }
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

  let balanceAfter = user.credits;
  try {
    balanceAfter = spendCredits(user, COSTS.aiAnalysis, `AI analysis: ${query.question.slice(0, 80)}`);
  } catch (err) {
    if (err instanceof InsufficientCredits) {
      return new Response(
        JSON.stringify({
          error: "insufficient_credits",
          balance: err.balance,
          needed: err.needed,
          message: "You are out of credits. Upgrade to Pro to keep analysing.",
        }),
        { status: 402 }
      );
    }
    throw err;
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
        send({ stage: "credits", balance: balanceAfter });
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
