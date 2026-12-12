import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { E2ETemplate, E2EFlowDraft } from "@/lib/test-intelligence/workflows";

const localAIInput = z.object({
  prompt: z.string().trim().min(3).max(4000),
  template: z.enum(["auto", "login", "registration", "checkout", "crud", "custom"]),
  language: z.enum(["sv", "en"]),
  baseUrl: z.string().trim().min(1).max(300),
  model: z.string().trim().min(1).max(200),
});

function isLoopbackUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" && ["127.0.0.1", "localhost", "::1"].includes(url.hostname);
  } catch {
    return false;
  }
}

export const generateLocalAIFlowFn = createServerFn({ method: "POST" })
  .inputValidator(localAIInput)
  .handler(async ({ data }): Promise<{ draft: E2EFlowDraft | null; error: string | null }> => {
    if (!isLoopbackUrl(data.baseUrl)) {
      return { draft: null, error: "Lokal AI kan endast anslutas till en loopback-adress som Ollama (localhost eller 127.0.0.1)." };
    }

    const baseUrl = data.baseUrl.replace(/\/$/, "");
    const systemPrompt = data.language === "sv"
      ? "Du är en senior QA-analytiker. Skapa ett exakt, körbart E2E-testscenario för målet. Återge endast JSON med dessa nycklar: title, description, preconditions, steps, expectedResults. title: kort och specifikt. description: vad målet är. preconditions: verkliga startförutsättningar. steps: konkreta, ordnade användarhandlingar, en handling per rad. expectedResults: en enda mycket detaljerad verifierbar slutstate, inte en upprepning av målet. Inga generiska steg som 'verifiera resultatet'. Ange synligt UI, sparning, kvarstående data efter omladdning och fel som ska undvikas. Använd endast syntetiska uppgifter."
      : "You are a senior QA analyst. Create an exact, executable E2E test scenario for the goal. Return only JSON with these keys: title, description, preconditions, steps, expectedResults. title: short and specific. description: what the goal is. preconditions: real starting conditions. steps: concrete ordered user actions, one action per item. expectedResults: one highly detailed, verifiable final state, not a repetition of the goal. No generic steps such as 'verify the result'. Include visible UI state, persistence after reload, and errors to avoid. Use synthetic data only.";

    try {
      const response = await fetch(`${baseUrl}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: data.model,
          prompt: `${systemPrompt}\n\nGoal: ${data.prompt}\nFlow type hint: ${data.template}\nLanguage: ${data.language === "sv" ? "Swedish" : "English"}`,
          stream: false,
          format: "json",
          options: { temperature: 0.15, num_predict: 900 },
        }),
        signal: AbortSignal.timeout(120_000),
      });

      if (!response.ok) {
        const text = await response.text().catch(() => "");
        return { draft: null, error: `Ollama svarade med HTTP ${response.status}${text ? `: ${text.slice(0, 180)}` : "."}` };
      }

      const result = await response.json() as { response?: string };
      if (!result.response) return { draft: null, error: "Ollama returnerade inget svar." };

      const parsed = JSON.parse(result.response) as Partial<E2EFlowDraft>;
      if (
        typeof parsed.title !== "string" ||
        typeof parsed.description !== "string" ||
        typeof parsed.preconditions !== "string" ||
        !Array.isArray(parsed.steps) ||
        !parsed.steps.every((step) => typeof step === "string") ||
        typeof parsed.expectedResults !== "string"
      ) {
        return { draft: null, error: "Modellen returnerade inte rätt JSON-format för E2E-scenariot." };
      }

      const steps = parsed.steps.map((step) => step.trim()).filter(Boolean).slice(0, 20);
      if (!parsed.title.trim() || !parsed.description.trim() || steps.length < 2 || !parsed.expectedResults.trim()) {
        return { draft: null, error: "Modellen returnerade ett ofullständigt E2E-utkast." };
      }

      return {
        draft: {
          title: parsed.title.trim().slice(0, 120),
          description: parsed.description.trim().slice(0, 600),
          preconditions: parsed.preconditions.trim().slice(0, 600),
          steps,
          expectedResults: parsed.expectedResults.trim().slice(0, 1200),
        },
        error: null,
      };
    } catch (error) {
      return {
        draft: null,
        error: error instanceof Error
          ? `Kunde inte nå Ollama: ${error.message}`
          : "Kunde inte nå Ollama.",
      };
    }
  });
