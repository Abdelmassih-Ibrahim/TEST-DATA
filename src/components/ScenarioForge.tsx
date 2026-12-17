import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDownToLine, BrainCircuit, GitBranch, ListChecks, WandSparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { GeneratedDataset, GeneratorConfig } from "@/lib/generator/types";
import {
  forgeBusinessScenario,
  type ScenarioForgeModel,
  type ScenarioTestCandidate,
} from "@/lib/generator/scenario-forge";
import { generateLocalAIFlowFn } from "@/lib/test-intelligence/local-ai";
import { loadScenarios, saveScenarios, type TestScenario } from "@/lib/test-intelligence/workflows";

interface Props {
  language: "sv" | "en";
  config: GeneratorConfig;
  dataset: GeneratedDataset | null;
  onApplyConfig: (config: GeneratorConfig) => void;
}

function candidateFromAI(draft: {
  title: string;
  description: string;
  preconditions: string;
  steps: string[];
  expectedResults: string;
}): ScenarioTestCandidate {
  return draft;
}

export function ScenarioForge({ language, config, dataset, onApplyConfig }: Props) {
  const sv = language === "sv";
  const t = (swedish: string, english: string) => (sv ? swedish : english);
  const generateWithLocalAI = useServerFn(generateLocalAIFlowFn);
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState<ScenarioForgeModel | null>(null);
  const [aiCandidate, setAiCandidate] = useState<ScenarioTestCandidate | null>(null);
  const [ollamaUrl, setOllamaUrl] = useState("http://127.0.0.1:11434");
  const [ollamaModel, setOllamaModel] = useState("llama3.2");
  const [aiGenerating, setAiGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const stale = Boolean(model && model.prompt !== prompt.trim().replace(/\s+/g, " "));
  const candidates = model ? [...model.candidates, ...(aiCandidate ? [aiCandidate] : [])] : [];

  const forge = () => {
    const result = forgeBusinessScenario(prompt, language);
    if (!result) {
      toast.error(t("Beskriv ett affärsscenario först.", "Describe a business scenario first."));
      return;
    }
    setModel(result);
    setAiCandidate(null);
  };

  const generateAICandidate = async () => {
    if (!model || stale) return;
    setAiGenerating(true);
    try {
      const result = await generateWithLocalAI({
        data: {
          prompt: model.prompt,
          template: "checkout",
          language,
          baseUrl: ollamaUrl,
          model: ollamaModel,
        },
      });
      if (result.error || !result.draft) {
        toast.error(
          result.error ??
            t("Lokal AI returnerade inget scenario.", "Local AI did not return a scenario."),
        );
        return;
      }
      setAiCandidate(candidateFromAI(result.draft));
      toast.success(
        t("AI-kandidat genererad via lokal Ollama.", "AI candidate generated with local Ollama."),
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("Kunde inte köra lokal AI.", "Could not run local AI."),
      );
    } finally {
      setAiGenerating(false);
    }
  };

  const saveCandidatesToTestIntelligence = () => {
    if (!model || stale || candidates.length === 0) return;
    setSaving(true);
    try {
      const existing = loadScenarios();
      const createdAt = new Date().toISOString();
      const scenarios: TestScenario[] = candidates.map((candidate, index) => ({
        id: `scenario_forge_${Date.now()}_${index}`,
        title: candidate.title,
        description: `${candidate.description}\n${t("Scenario", "Scenario")}: ${model.prompt}`,
        preconditions: candidate.preconditions,
        steps: candidate.steps,
        expectedResults: candidate.expectedResults,
        actualResults: "",
        status: "draft",
        datasetId: dataset?.id ?? null,
        seed: dataset?.config.seed ?? config.seed,
        updatedAt: createdAt,
      }));
      saveScenarios([...scenarios, ...existing]);
      window.dispatchEvent(new Event("dataforge:qa-updated"));
      toast.success(
        t(
          `${scenarios.length} scenariokandidater sparade i Test Intelligence.`,
          `${scenarios.length} scenario candidates saved to Test Intelligence.`,
        ),
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("Kunde inte spara scenariokandidaterna.", "Could not save scenario candidates."),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <header className="border-b border-border/70 pb-4">
        <div className="mb-1 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.15em] text-signal">
          <WandSparkles className="h-3.5 w-3.5" />
          {t("Scenario Forge", "Scenario Forge")}
        </div>
        <h2 className="font-display text-xl font-semibold">
          {t("Från affärsflöde till testdata", "From business flow to test data")}
        </h2>
        <p className="mt-1 max-w-3xl text-xs leading-5 text-muted-foreground">
          {t(
            "Första versionen använder den verkliga e-handelsmodellen i generatorn. Den visar vad motorn kan skapa och pekar ut krav den inte kan representera ännu.",
            "This first version uses the generator's actual e-commerce model. It shows what the engine can create and flags requirements it cannot represent yet.",
          )}
        </p>
      </header>

      <Card className="overflow-hidden border-primary/20">
        <CardHeader className="border-b border-border/65 px-4 py-3.5">
          <CardTitle className="font-display text-sm">
            {t("Beskriv ett scenario", "Describe a scenario")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 p-4">
          <Textarea
            value={prompt}
            onChange={(event) => setPrompt(event.target.value.slice(0, 4000))}
            placeholder={t(
              "En kund beställer tre produkter, avbeställer en, får en delåterbetalning och gör ett nytt köp.",
              "A customer orders three products, cancels one, receives a partial refund and makes another purchase.",
            )}
            aria-label={t("Affärsscenario", "Business scenario")}
            className="min-h-28 resize-y"
            maxLength={4000}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] text-muted-foreground">
              {prompt.length}/4000 ·{" "}
              {t("Lokal regelbaserad modellering", "Local rule-based modeling")}
            </span>
            <Button onClick={forge} disabled={!prompt.trim()}>
              <GitBranch className="mr-1.5 h-4 w-4" />
              {t("Bygg scenario", "Forge scenario")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {model && (
        <div className="space-y-4">
          {stale && (
            <p
              role="status"
              className="border border-warning/40 bg-warning/5 px-3 py-2 text-xs text-warning"
            >
              {t(
                "Prompten ändrades. Bygg om scenariot innan du använder eller sparar det.",
                "The prompt changed. Rebuild the scenario before applying or saving it.",
              )}
            </p>
          )}

          <div className="grid gap-3 xl:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-mono text-[10px] uppercase tracking-[0.13em] text-muted-foreground">
                  {t("Entiteter och beroenden", "Entities and dependencies")}
                </h3>
                <Badge variant="outline">{t("E-commerce model", "E-commerce model")}</Badge>
              </div>
              <div className="grid gap-2 md:grid-cols-3">
                {model.entities.map((entity) => (
                  <div
                    key={entity.tableName}
                    className="min-w-0 border border-border/75 bg-card p-3"
                  >
                    <div className="font-mono text-[10px] font-semibold">{entity.tableName}</div>
                    <div className="mt-0.5 text-[10px] text-muted-foreground">{entity.label}</div>
                    <p className="mt-2 min-h-8 text-[10px] leading-4 text-muted-foreground">
                      {entity.purpose}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {entity.fields.map((field) => (
                        <span
                          key={field}
                          className="border border-border/70 bg-background/45 px-1.5 py-0.5 font-mono text-[8px] text-muted-foreground"
                        >
                          {field}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {model.relationships.map((relationship) => (
                  <div
                    key={`${relationship.source}.${relationship.sourceField}`}
                    className="flex min-w-0 items-center gap-2 border border-border/65 px-3 py-2"
                  >
                    <GitBranch className="h-3 w-3 shrink-0 text-chart-2" />
                    <span className="truncate font-mono text-[9px]">
                      {relationship.target}.{relationship.targetField}
                      {" ← "}
                      {relationship.source}.{relationship.sourceField}
                    </span>
                    <Badge variant="outline" className="ml-auto shrink-0 text-[8px]">
                      1 → N
                    </Badge>
                  </div>
                ))}
              </div>
            </section>

            <Card className="border-border/75">
              <CardHeader className="border-b border-border/65 px-4 py-3">
                <CardTitle className="font-display text-sm">
                  {t("Genereringskrav", "Generation requirements")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 p-4">
                {model.requirements.map((requirement) => (
                  <div key={requirement} className="flex items-start gap-2 text-[11px]">
                    <ListChecks className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>{requirement}</span>
                  </div>
                ))}
                <div className="border-t border-border/70 pt-3">
                  <div className="mb-2 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                    {t("Förväntade villkor", "Expected conditions")}
                  </div>
                  <ul className="space-y-1.5">
                    {model.expectedConditions.map((condition) => (
                      <li key={condition} className="text-[10px] leading-4 text-muted-foreground">
                        · {condition}
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          </div>

          {model.limitations.length > 0 && (
            <section className="border border-warning/35 bg-warning/5 p-3.5">
              <h3 className="mb-2 font-mono text-[10px] uppercase tracking-[0.13em] text-warning">
                {t("Utanför motorns nuvarande modell", "Outside the current engine model")}
              </h3>
              <ul className="space-y-1.5">
                {model.limitations.map((limitation) => (
                  <li key={limitation} className="text-[11px] leading-5 text-muted-foreground">
                    · {limitation}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.13em] text-muted-foreground">
                {t("Kandidat-testscenarier", "Candidate test scenarios")}
                <span className="ml-2 text-foreground">{candidates.length}</span>
              </h3>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void generateAICandidate()}
                  disabled={stale || aiGenerating}
                >
                  <BrainCircuit className="mr-1.5 h-3.5 w-3.5" />
                  {aiGenerating
                    ? t("Genererar lokalt…", "Generating locally…")
                    : t("Lägg till med lokal AI", "Add with local AI")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={saveCandidatesToTestIntelligence}
                  disabled={stale || saving}
                >
                  <ArrowDownToLine className="mr-1.5 h-3.5 w-3.5" />
                  {saving
                    ? t("Sparar…", "Saving…")
                    : t("Spara till Test Intelligence", "Save to Test Intelligence")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    onApplyConfig(model.config);
                    toast.success(
                      t(
                        "E-handelsprofilen är applicerad. Generera datasetet när du är redo.",
                        "The e-commerce profile is applied. Generate the dataset when ready.",
                      ),
                    );
                  }}
                  disabled={stale}
                >
                  {t("Applicera profil", "Apply profile")}
                </Button>
              </div>
            </div>

            <div className="grid gap-2 lg:grid-cols-2">
              {candidates.map((candidate, index) => (
                <Card key={`${candidate.title}-${index}`} className="border-border/70">
                  <CardHeader className="px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="font-display text-sm">{candidate.title}</CardTitle>
                      {index === candidates.length - 1 && aiCandidate ? (
                        <Badge variant="secondary">{t("Lokal AI", "Local AI")}</Badge>
                      ) : (
                        <Badge variant="outline">{t("Regelbaserad", "Rule-based")}</Badge>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 px-4 pb-4 pt-0">
                    <p className="text-[10px] text-muted-foreground">{candidate.description}</p>
                    <div className="font-mono text-[9px] text-muted-foreground">
                      {candidate.steps.length} {t("steg", "steps")}
                    </div>
                    <p className="border-l-2 border-signal/50 pl-2.5 text-[10px] leading-4">
                      {candidate.expectedResults}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>

          <details className="group border border-border/70 bg-background/30 p-3.5">
            <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              {t("Konfigurera valfri lokal AI", "Configure optional local AI")}
            </summary>
            <p className="mt-2 text-[10px] leading-4 text-muted-foreground">
              {t(
                "AI körs endast via Ollama på loopback-adress. Regelbaserade kandidater fungerar utan AI.",
                "AI runs only through Ollama on a loopback address. Rule-based candidates work without AI.",
              )}
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="scenario-ollama-url" className="text-xs">
                  {t("Ollama-adress", "Ollama URL")}
                </Label>
                <Input
                  id="scenario-ollama-url"
                  value={ollamaUrl}
                  onChange={(event) => setOllamaUrl(event.target.value)}
                  placeholder="http://127.0.0.1:11434"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="scenario-ollama-model" className="text-xs">
                  {t("Modell", "Model")}
                </Label>
                <Input
                  id="scenario-ollama-model"
                  value={ollamaModel}
                  onChange={(event) => setOllamaModel(event.target.value)}
                  placeholder="llama3.2"
                />
              </div>
            </div>
          </details>

          <section className="border-t border-border/70 pt-3">
            <h3 className="mb-2 font-mono text-[10px] uppercase tracking-[0.13em] text-muted-foreground">
              {t("Kandidata edge cases", "Candidate edge cases")}
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {model.edgeCases.map((edgeCase) => (
                <Badge key={edgeCase} variant="outline" className="font-normal">
                  {edgeCase}
                </Badge>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
