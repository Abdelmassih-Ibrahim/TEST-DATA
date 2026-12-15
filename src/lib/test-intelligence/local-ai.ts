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
      return {
        draft: null,
        error:
          "Lokal AI kan endast anslutas till en loopback-adress som Ollama (localhost eller 127.0.0.1).",
      };
    }

    const baseUrl = data.baseUrl.replace(/\/$/, "");
    const systemPrompt =
      data.language === "sv"
        ? "Du är en senior QA-analytiker. Analysera användarens mål och skapa ett konkret E2E-test. Följ JSON-schemat exakt: title, description, preconditions och expectedResults MÅSTE vara strängar; steps MÅSTE vara en array av strängar. Returnera inte arrayer eller objekt för andra fält. title ska vara kort. description ska sammanfatta målet utan att kopiera hela prompten. preconditions ska ange faktiska startkrav. steps ska innehålla 3–8 separata, konkreta UI-åtgärder i rätt ordning, utan numrering. expectedResults ska vara ETT detaljerat stycke med mätbart slutläge: vad som syns, vad som sparas, vad som ska finnas kvar efter omladdning och vilka fel som inte får visas. Härled aldrig knappar eller sidnamn som inte stöds av målet; skriv neutralt när detaljer saknas. Använd syntetiska testdata."
        : "You are a senior QA analyst. Analyze the user's goal and create a concrete E2E test. Follow the JSON schema exactly: title, description, preconditions, and expectedResults MUST be strings; steps MUST be an array of strings. Do not return arrays or objects for other fields. title must be short. description summarizes the goal without copying the entire prompt. preconditions state real prerequisites. steps contains 3–8 distinct concrete UI actions in order, without numbering. expectedResults is ONE detailed paragraph with a measurable final state: what is visible, what is saved, what must persist after reload, and which errors must not appear. Never invent buttons or page names unsupported by the goal; use neutral wording when details are missing. Use synthetic test data.";

    const responseFormat = {
      type: "object",
      properties: {
        title: { type: "string" },
        description: { type: "string" },
        preconditions: { type: "string" },
        steps: { type: "array", items: { type: "string" } },
        expectedResults: { type: "string" },
      },
      required: ["title", "description", "preconditions", "steps", "expectedResults"],
      additionalProperties: false,
    };

    try {
      const response = await fetch(`${baseUrl}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: data.model,
          prompt: `${systemPrompt}\n\nGoal: ${data.prompt}\nFlow type hint: ${data.template}\nLanguage: ${data.language === "sv" ? "Swedish" : "English"}`,
          stream: false,
          format: responseFormat,
          options: { temperature: 0.1, num_predict: 1200 },
        }),
        signal: AbortSignal.timeout(120_000),
      });

      if (!response.ok) {
        const text = await response.text().catch(() => "");
        return {
          draft: null,
          error: `Ollama svarade med HTTP ${response.status}${text ? `: ${text.slice(0, 180)}` : "."}`,
        };
      }

      const result = (await response.json()) as { response?: string };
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
        return {
          draft: null,
          error: "Modellen returnerade inte rätt JSON-format för E2E-scenariot.",
        };
      }

      const steps = parsed.steps
        .map((step) => step.trim())
        .filter(Boolean)
        .slice(0, 20);
      if (
        !parsed.title.trim() ||
        !parsed.description.trim() ||
        steps.length < 2 ||
        !parsed.expectedResults.trim()
      ) {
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
        error:
          error instanceof Error
            ? `Kunde inte nå Ollama: ${error.message}`
            : "Kunde inte nå Ollama.",
      };
    }
  });
