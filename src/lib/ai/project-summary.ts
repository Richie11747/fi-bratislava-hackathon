import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { isDemoMode } from "@/lib/env";
import { buildSummaryPrompt, demoSummary, cleanSummary, SUMMARY_SYSTEM, type SummaryInput } from "./summary-prompt";

/**
 * AI overview of a submitted project for judges and the public gallery.
 * Uses Claude when ANTHROPIC_API_KEY is set. In demo mode without a key it returns a clearly
 * labelled sample built from the project's own fields, so the flow can be clicked through.
 */
const SUMMARY_MODEL = "claude-opus-5-5";

type SummaryResult = { text: string; source: "ai" | "demo" };

export class SummaryUnavailableError extends Error {}

export function aiSummariesAvailable(): { ai: boolean; demo: boolean } {
  const ai = Boolean(process.env.ANTHROPIC_API_KEY);
  return { ai, demo: !ai && isDemoMode() };
}

let client: Anthropic | null = null;

export async function summarizeProject(input: SummaryInput): Promise<SummaryResult> {
  const { ai, demo } = aiSummariesAvailable();
  if (!ai) {
    if (demo) return { text: demoSummary(input), source: "demo" };
    throw new SummaryUnavailableError("Chýba ANTHROPIC_API_KEY, AI zhrnutia sú vypnuté.");
  }

  client ??= new Anthropic();
  const response = await client.beta.messages.create({
    model: SUMMARY_MODEL,
    max_tokens: 4000,
    // Plain summarization: low effort is enough and keeps it fast and cheap.
    output_config: { effort: "low" },
    // If the model declines, the API retries on a fallback model inside the same call.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: SUMMARY_SYSTEM,
    messages: [{ role: "user", content: buildSummaryPrompt(input) }],
  });

  if (response.stop_reason === "refusal") throw new SummaryUnavailableError("Model zhrnutie odmietol.");
  const text = cleanSummary(
    response.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n"),
  );
  if (!text) throw new SummaryUnavailableError("Model nevrátil žiadny text.");
  return { text, source: "ai" };
}
