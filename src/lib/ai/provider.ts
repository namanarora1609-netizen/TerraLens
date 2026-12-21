// LLM provider abstraction. Supports:
//  - Gemini (GEMINI_API_KEY, optional GEMINI_MODEL, default gemini-2.5-flash)
//  - any OpenAI-compatible API (OPENAI_API_KEY, optional OPENAI_BASE_URL, OPENAI_MODEL)
//  - a deterministic mock when neither key is configured, so e2e always passes.
// Every call is logged by the caller into the model_calls table.

export type ProviderName = "gemini" | "openai" | "mock";

export interface AiConfig {
  provider: ProviderName;
  model: string;
}

export function aiConfig(): AiConfig {
  if (process.env.GEMINI_API_KEY) {
    return {
      provider: "gemini",
      model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
    };
  }
  if (process.env.OPENAI_API_KEY) {
    return {
      provider: "openai",
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    };
  }
  return { provider: "mock", model: "mock-analyst-v1" };
}

export interface ImageInput {
  mime: string;
  dataBase64: string;
}

export interface TextCallInput {
  system?: string;
  prompt: string;
  maxTokens?: number;
}

function jsonBody(prompt: string, system: string | undefined, maxTokens: number, images: ImageInput[]) {
  return { system, prompt, maxTokens, images: images.length };
}

/** Text (+optional vision) completion. Throws on real-provider errors. */
export async function complete(
  input: TextCallInput & { images?: ImageInput[] }
): Promise<{ text: string; provider: ProviderName; model: string; imagesSent: number }> {
  const cfg = aiConfig();
  const maxTokens = input.maxTokens ?? 1200;

  if (cfg.provider === "mock") {
    return {
      text: mockText(input.prompt, input.images?.length ?? 0),
      provider: "mock",
      model: cfg.model,
      imagesSent: input.images?.length ?? 0,
    };
  }

  if (cfg.provider === "gemini") {
    const parts: Array<Record<string, unknown>> = [{ text: input.prompt }];
    for (const img of input.images ?? []) {
      parts.push({ inline_data: { mime_type: img.mime, data: img.dataBase64 } });
    }
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${cfg.model}:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_instruction: input.system ? { parts: [{ text: input.system }] } : undefined,
          contents: [{ role: "user", parts }],
          generationConfig: { maxOutputTokens: maxTokens, temperature: 0.2 },
        }),
        signal: AbortSignal.timeout(90000),
      }
    );
    if (!res.ok) throw new Error(`Gemini API error ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = (data.candidates?.[0]?.content?.parts ?? [])
      .map((p) => p.text ?? "")
      .join("")
      .trim();
    return { text, provider: "gemini", model: cfg.model, imagesSent: input.images?.length ?? 0 };
  }

  // openai-compatible
  const base = process.env.OPENAI_BASE_URL || "https://api.openai.com/v1";
  const content: Array<Record<string, unknown>> = [{ type: "text", text: input.prompt }];
  for (const img of input.images ?? []) {
    content.push({
      type: "image_url",
      image_url: { url: `data:${img.mime};base64,${img.dataBase64}` },
    });
  }
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: cfg.model,
      messages: [
        ...(input.system ? [{ role: "system", content: input.system }] : []),
        { role: "user", content },
      ],
      max_tokens: maxTokens,
      temperature: 0.2,
    }),
    signal: AbortSignal.timeout(90000),
  });
  if (!res.ok) throw new Error(`OpenAI-compatible API error ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return {
    text: (data.choices?.[0]?.message?.content ?? "").trim(),
    provider: "openai",
    model: cfg.model,
    imagesSent: input.images?.length ?? 0,
  };
}

// The mock keeps the pipeline testable without keys. It is deterministic and
// deliberately honest: it never invents visual observations.
function mockText(prompt: string, imageCount: number): string {
  void jsonBody; // keeps jsonBody referenced for potential debugging
  if (prompt.includes("ANALYSIS PLAN") || prompt.includes("analysis plan")) {
    return JSON.stringify({
      compareDates: ["__LEFT__", "__RIGHT__"],
      lookFor: [
        "new buildings or building footprints",
        "construction activity (excavation, cranes, staging areas)",
        "vehicles or equipment where resolution allows",
        "ground disturbance or land clearing",
      ],
      measurements: [
        "approximate area of disturbed/new-construction ground (in hectares, coarse estimate)",
        "count of distinguishable large structures (only if clearly visible)",
      ],
      rationale:
        "Compare the two most recent cloud-free captures; report only what is plausibly visible at 10 m/px.",
    });
  }
  if (prompt.includes("OBSERVATIONS")) {
    return JSON.stringify({
      changed: [
        `MOCK MODE — no AI key configured, so no model actually looked at the ${imageCount} rendered images.`,
      ],
      measurements: [],
      confidence:
        "none — this is a mock response. Set GEMINI_API_KEY or OPENAI_API_KEY to enable real image analysis.",
    });
  }
  return "MOCK MODE — configure GEMINI_API_KEY or OPENAI_API_KEY in .env for real analysis.";
}
