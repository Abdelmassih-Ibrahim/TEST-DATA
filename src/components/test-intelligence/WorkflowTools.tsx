import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Download, Play, Plus, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { GeneratedDataset, GeneratorConfig } from "@/lib/generator/types";
import { generateLocalAIFlowFn } from "@/lib/test-intelligence/local-ai";
import {
  createWorkItemId,
  loadApiFixtures,
  loadBugReports,
  loadScenarios,
  generateE2EFlow,
  serializeScenarioAsPlaywright,
  saveApiFixtures,
  saveBugReports,
  saveScenarios,
  simulateApiResponse,
  SIMULATED_STATUS_CODES,
  type ApiFixture,
  type ApiMethod,
  type ApiSimulationInput,
  type ApiSimulationResult,
  type BugPriority,
  type BugReport,
  type BugStatus,
  type E2ETemplate,
  type ScenarioStatus,
  type TestScenario,
} from "@/lib/test-intelligence/workflows";

type Props = {
  language: "sv" | "en";
  config: GeneratorConfig;
  dataset: GeneratedDataset | null;
  runGenerate: (override?: GeneratorConfig) => GeneratedDataset;
};

const METHODS: ApiMethod[] = ["GET", "POST", "PUT", "PATCH", "DELETE"];

function saveDownload(name: string, value: unknown): void {
  const blob = new Blob([JSON.stringify(value, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function FormField({
  id,
  label,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}

function WorkflowTools({ language, config, dataset, runGenerate }: Props) {
  const t = (sv: string, en: string) => (language === "sv" ? sv : en);
  const generateWithLocalAI = useServerFn(generateLocalAIFlowFn);
  const [scenarios, setScenarios] = useState<TestScenario[]>([]);
  const [bugs, setBugs] = useState<BugReport[]>([]);
  const [apiFixtures, setApiFixtures] = useState<ApiFixture[]>([]);
  const [storageReady, setStorageReady] = useState(false);
  const [editingScenarioId, setEditingScenarioId] = useState<string | null>(null);
  const [scenarioTitle, setScenarioTitle] = useState("");
  const [scenarioDescription, setScenarioDescription] = useState("");
  const [scenarioPreconditions, setScenarioPreconditions] = useState("");
  const [scenarioSteps, setScenarioSteps] = useState("");
  const [scenarioExpected, setScenarioExpected] = useState("");
  const [scenarioActual, setScenarioActual] = useState("");
  const [e2eTemplate, setE2eTemplate] = useState<E2ETemplate>("auto");
  const [e2ePrompt, setE2ePrompt] = useState("");
  const [e2eBaseUrl, setE2eBaseUrl] = useState("http://127.0.0.1:3000");
  const [localAIEnabled, setLocalAIEnabled] = useState(false);
  const [ollamaUrl, setOllamaUrl] = useState("http://127.0.0.1:11434");
  const [ollamaModel, setOllamaModel] = useState("llama3.2");
  const [e2eGenerating, setE2eGenerating] = useState(false);
  const [e2eProviderStatus, setE2eProviderStatus] = useState<"idle" | "ai" | "fallback" | "error">(
    "idle",
  );
  const [editingBugId, setEditingBugId] = useState<string | null>(null);
  const [bugConfigOverride, setBugConfigOverride] = useState<GeneratorConfig | null>(null);
  const [bugSeedOverride, setBugSeedOverride] = useState<number | null>(null);
  const [editingApiFixtureId, setEditingApiFixtureId] = useState<string | null>(null);
  const [apiFixtureName, setApiFixtureName] = useState("");
  const [bugTitle, setBugTitle] = useState("");
  const [bugDescription, setBugDescription] = useState("");
  const [bugEnvironment, setBugEnvironment] = useState("");
  const [bugExpected, setBugExpected] = useState("");
  const [bugActual, setBugActual] = useState("");
  const [bugSteps, setBugSteps] = useState("");
  const [bugPriority, setBugPriority] = useState<BugPriority>("medium");
  const [apiInput, setApiInput] = useState<ApiSimulationInput>({
    method: "GET",
    endpoint: "/api/example",
    requestHeaders: "Content-Type: application/json",
    responseHeaders: "Content-Type: application/json",
    requestBody: "",
    statusCode: 200,
    delayMs: 0,
    responseBody: '{\n  "ok": true,\n  "data": []\n}',
  });
  const [apiResult, setApiResult] = useState<ApiSimulationResult | null>(null);
  const [apiRunning, setApiRunning] = useState(false);

  useEffect(() => {
    try {
      setScenarios(loadScenarios());
      setBugs(loadBugReports());
      setApiFixtures(loadApiFixtures());
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : language === "sv"
            ? "Kunde inte läsa lokalt sparat QA-arbete."
            : "Could not read locally saved QA work.",
      );
    } finally {
      setStorageReady(true);
    }
  }, [language]);

  const persistScenarios = (next: TestScenario[]) => {
    try {
      saveScenarios(next);
      setScenarios(next);
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("Scenariot kunde inte sparas.", "The scenario could not be saved."),
      );
      return false;
    }
  };

  const persistBugs = (next: BugReport[]) => {
    try {
      saveBugReports(next);
      setBugs(next);
      window.dispatchEvent(new Event("dataforge:bugs-updated"));
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("Buggrapporten kunde inte sparas.", "The bug report could not be saved."),
      );
      return false;
    }
  };

  const persistApiFixtureList = (next: ApiFixture[]) => {
    try {
      saveApiFixtures(next);
      setApiFixtures(next);
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("API-fixturen kunde inte sparas.", "The API fixture could not be saved."),
      );
      return false;
    }
  };

  const saveApiFixture = () => {
    if (!apiFixtureName.trim()) {
      toast.error(t("Ange ett namn för API-fixturen.", "Enter a name for the API fixture."));
      return;
    }
    const existing = apiFixtures.find((fixture) => fixture.id === editingApiFixtureId);
    const now = new Date().toISOString();
    const fixture: ApiFixture = {
      id: existing?.id ?? `api_fixture_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name: apiFixtureName.trim(),
      input: apiInput,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    const next = existing
      ? apiFixtures.map((item) => (item.id === fixture.id ? fixture : item))
      : [fixture, ...apiFixtures];
    if (persistApiFixtureList(next)) {
      setApiFixtureName("");
      setEditingApiFixtureId(null);
      toast.success(
        existing
          ? t("API-fixturen uppdaterades.", "API fixture updated.")
          : t("API-fixturen sparades lokalt.", "API fixture saved locally."),
      );
    }
  };

  const loadApiFixture = (fixture: ApiFixture, edit: boolean) => {
    setApiFixtureName(edit ? fixture.name : "");
    setApiInput(fixture.input);
    setEditingApiFixtureId(edit ? fixture.id : null);
    setApiResult(null);
  };

  const duplicateApiFixture = (fixture: ApiFixture) => {
    setApiFixtureName(`${fixture.name} (${t("kopia", "copy")})`);
    setApiInput(fixture.input);
    setEditingApiFixtureId(null);
    setApiResult(null);
  };

  const generateScenarioDraft = async () => {
    if (!e2ePrompt.trim()) {
      toast.error(
        t("Beskriv vad användaren ska uppnå.", "Describe what the user should accomplish."),
      );
      return;
    }
    setE2eGenerating(true);
    let draft = generateE2EFlow(e2ePrompt, e2eTemplate, language);
    if (localAIEnabled) {
      try {
        const result = await generateWithLocalAI({
          data: {
            prompt: e2ePrompt,
            template: e2eTemplate,
            language,
            baseUrl: ollamaUrl,
            model: ollamaModel,
          },
        });
        if (result.draft) {
          draft = result.draft;
          setE2eProviderStatus("ai");
          toast.success(
            t("Lokalt AI-utkast genererat via Ollama.", "Local AI draft generated via Ollama."),
          );
        } else if (result.error) {
          setE2eProviderStatus("error");
          toast.error(
            `${t("Lokalt AI misslyckades. Regelgeneratorn användes.", "Local AI failed. The rule generator was used.")} ${result.error}`,
          );
        }
      } catch (error) {
        setE2eProviderStatus("error");
        toast.error(
          error instanceof Error
            ? error.message
            : t("Lokalt AI kunde inte startas.", "Could not start local AI."),
        );
      }
    } else {
      setE2eProviderStatus("fallback");
    }
    setEditingScenarioId(null);
    setScenarioTitle(draft.title);
    setScenarioDescription(
      e2ePrompt.trim()
        ? `${draft.description}\n${t("Behov", "Requirement")}: ${e2ePrompt.trim()}`
        : draft.description,
    );
    setScenarioPreconditions(draft.preconditions);
    setScenarioSteps(draft.steps.join("\n"));
    setScenarioExpected(draft.expectedResults);
    setScenarioActual("");
    setE2eGenerating(false);
    toast.success(
      t("E2E-utkast skapat. Granska och spara det.", "E2E draft created. Review and save it."),
    );
  };

  const addScenario = () => {
    if (!scenarioTitle.trim() || !scenarioSteps.trim() || !scenarioExpected.trim()) {
      toast.error(
        t(
          "Ange titel, minst ett steg och förväntat resultat.",
          "Enter a title, at least one step, and an expected result.",
        ),
      );
      return;
    }
    const now = new Date().toISOString();
    const existing = scenarios.find((item) => item.id === editingScenarioId);
    const scenario: TestScenario = {
      id: existing?.id ?? createWorkItemId("scenario"),
      title: scenarioTitle.trim(),
      description: scenarioDescription.trim(),
      preconditions: scenarioPreconditions.trim(),
      steps: scenarioSteps
        .split(/\r?\n/)
        .map((step) => step.trim())
        .filter(Boolean),
      expectedResults: scenarioExpected.trim(),
      actualResults: scenarioActual.trim(),
      status: existing?.status ?? "draft",
      datasetId: existing?.datasetId ?? dataset?.id ?? null,
      seed: existing?.seed ?? dataset?.config.seed ?? config.seed,
      updatedAt: now,
    };
    const next = existing
      ? scenarios.map((item) => (item.id === scenario.id ? scenario : item))
      : [scenario, ...scenarios];
    if (persistScenarios(next)) {
      setEditingScenarioId(null);
      setScenarioTitle("");
      setScenarioDescription("");
      setScenarioPreconditions("");
      setScenarioSteps("");
      setScenarioExpected("");
      setScenarioActual("");
      toast.success(
        existing
          ? t("Testscenario uppdaterat.", "Test scenario updated.")
          : t("Testscenario sparat lokalt.", "Test scenario saved locally."),
      );
    }
  };

  const editScenario = (scenario: TestScenario) => {
    setEditingScenarioId(scenario.id);
    setScenarioTitle(scenario.title);
    setScenarioDescription(scenario.description);
    setScenarioPreconditions(scenario.preconditions);
    setScenarioSteps(scenario.steps.join("\n"));
    setScenarioExpected(scenario.expectedResults);
    setScenarioActual(scenario.actualResults);
  };

  const duplicateScenario = (scenario: TestScenario) => {
    setEditingScenarioId(null);
    setScenarioTitle(`${scenario.title} (${t("kopia", "copy")})`);
    setScenarioDescription(scenario.description);
    setScenarioPreconditions(scenario.preconditions);
    setScenarioSteps(scenario.steps.join("\n"));
    setScenarioExpected(scenario.expectedResults);
    setScenarioActual("");
  };

  const setScenarioStatus = (scenario: TestScenario, status: ScenarioStatus) => {
    persistScenarios(
      scenarios.map((item) =>
        item.id === scenario.id ? { ...item, status, updatedAt: new Date().toISOString() } : item,
      ),
    );
  };

  const addBug = () => {
    if (!bugTitle.trim() || !bugDescription.trim() || !bugSteps.trim()) {
      toast.error(
        t(
          "Ange titel, beskrivning och reproduktionssteg.",
          "Enter a title, description, and reproduction steps.",
        ),
      );
      return;
    }
    const previous = bugs.find((item) => item.id === editingBugId);
    const report: BugReport = {
      id: previous?.id ?? createWorkItemId("bug"),
      title: bugTitle.trim(),
      description: bugDescription.trim(),
      environment: bugEnvironment.trim(),
      expectedResult: bugExpected.trim(),
      actualResult: bugActual.trim(),
      reproductionSteps: bugSteps
        .split(/\r?\n/)
        .map((step) => step.trim())
        .filter(Boolean),
      priority: bugPriority,
      status: previous?.status ?? "open",
      datasetId: previous?.datasetId ?? dataset?.id ?? null,
      seed: previous?.seed ?? bugSeedOverride ?? dataset?.config.seed ?? config.seed,
      config: previous?.config ?? bugConfigOverride ?? dataset?.config ?? config,
      updatedAt: new Date().toISOString(),
    };
    const next = previous
      ? bugs.map((item) => (item.id === report.id ? report : item))
      : [report, ...bugs];
    if (persistBugs(next)) {
      setEditingBugId(null);
      setBugTitle("");
      setBugDescription("");
      setBugEnvironment("");
      setBugExpected("");
      setBugActual("");
      setBugSteps("");
      setBugConfigOverride(null);
      setBugSeedOverride(null);
      toast.success(
        previous
          ? t("Buggrapport uppdaterad.", "Bug report updated.")
          : t(
              "Buggrapport sparad med seed och konfiguration.",
              "Bug report saved with its seed and generator configuration.",
            ),
      );
    }
  };

  const editBug = (bug: BugReport) => {
    setEditingBugId(bug.id);
    setBugTitle(bug.title);
    setBugDescription(bug.description);
    setBugEnvironment(bug.environment);
    setBugExpected(bug.expectedResult);
    setBugActual(bug.actualResult);
    setBugSteps(bug.reproductionSteps.join("\n"));
    setBugPriority(bug.priority);
    setBugConfigOverride(bug.config);
    setBugSeedOverride(bug.seed);
  };

  const duplicateBug = (bug: BugReport) => {
    setEditingBugId(null);
    setBugTitle(`${bug.title} (${t("kopia", "copy")})`);
    setBugDescription(bug.description);
    setBugEnvironment(bug.environment);
    setBugExpected(bug.expectedResult);
    setBugActual(bug.actualResult);
    setBugSteps(bug.reproductionSteps.join("\n"));
    setBugPriority(bug.priority);
    setBugConfigOverride(bug.config);
    setBugSeedOverride(bug.seed);
  };

  const updateBugStatus = (bug: BugReport, status: BugStatus) => {
    persistBugs(
      bugs.map((item) =>
        item.id === bug.id ? { ...item, status, updatedAt: new Date().toISOString() } : item,
      ),
    );
  };

  const reproduceBug = (bug: BugReport) => {
    try {
      const reproducibleConfig = {
        ...bug.config,
        seed: bug.seed,
        randomization: "deterministic" as const,
      };
      runGenerate(reproducibleConfig);
      toast.success(
        t(
          "Datasetet återskapas deterministiskt med buggrapportens konfiguration och seed.",
          "Regenerating the dataset deterministically with the bug report's configuration and seed.",
        ),
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("Kunde inte återskapa datasetet.", "Could not reproduce the dataset."),
      );
    }
  };

  const runApiSimulation = async () => {
    setApiRunning(true);
    setApiResult(null);
    try {
      const result = await simulateApiResponse(apiInput);
      setApiResult(result);
      toast.success(
        t(
          "Simulerat API-svar klart. Ingen nätverksbegäran skickades.",
          "API response simulated. No network request was sent.",
        ),
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("Kunde inte simulera API-svaret.", "Could not simulate the API response."),
      );
    } finally {
      setApiRunning(false);
    }
  };

  return (
    <Tabs defaultValue="scenarios" className="pt-4">
      <TabsList className="grid h-auto w-full grid-cols-3 gap-1">
        <TabsTrigger value="scenarios">{t("Scenarier", "Scenarios")}</TabsTrigger>
        <TabsTrigger value="bugs">{t("Buggreproduktion", "Bug reproduction")}</TabsTrigger>
        <TabsTrigger value="api">{t("API-simulator", "API simulator")}</TabsTrigger>
      </TabsList>

      <TabsContent value="scenarios" className="space-y-4 pt-4">
        <Card className="border-primary/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-primary" />
              {t("Skapa ett E2E-flöde", "Create an E2E flow")}
            </CardTitle>
            <CardDescription>
              {t(
                "Beskriv målet i naturligt språk. AUTO analyserar resan och skapar ett redigerbart scenario. Lokalt AI via Ollama är valbart.",
                "Describe the goal in natural language. AUTO analyzes the journey and creates an editable scenario. Local AI via Ollama is optional.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t("Flödestyp", "Flow type")}</Label>
              <Select
                value={e2eTemplate}
                onValueChange={(value) => setE2eTemplate(value as E2ETemplate)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">
                    {t("AUTO — analysera beskrivningen", "AUTO — analyze the description")}
                  </SelectItem>
                  <SelectItem value="custom">{t("Anpassat flöde", "Custom flow")}</SelectItem>
                  <SelectItem value="login">{t("Inloggning", "Login")}</SelectItem>
                  <SelectItem value="registration">{t("Registrering", "Registration")}</SelectItem>
                  <SelectItem value="checkout">
                    {t("Köp och kassa", "Checkout and purchase")}
                  </SelectItem>
                  <SelectItem value="crud">
                    {t("Skapa, ändra, ta bort", "Create, update, delete")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <FormField
              id="e2e-base-url"
              label={t("Basadress", "Base URL")}
              value={e2eBaseUrl}
              onChange={setE2eBaseUrl}
              placeholder="http://127.0.0.1:3000"
            />
            <div className="flex items-center gap-2 sm:col-span-2 rounded-md border border-border p-3">
              <input
                id="local-ai-enabled"
                type="checkbox"
                checked={localAIEnabled}
                onChange={(event) => setLocalAIEnabled(event.target.checked)}
                className="h-4 w-4"
              />
              <Label htmlFor="local-ai-enabled">
                {t("Använd gratis lokal AI via Ollama", "Use free local AI via Ollama")}
              </Label>
            </div>
            {localAIEnabled && (
              <>
                <p className="text-xs text-muted-foreground sm:col-span-2">
                  {t(
                    "Ollama måste köras på samma dator som DataForge-servern. En publicerad eller molnbaserad förhandsvisning kan inte nå Ollama på din dator.",
                    "Ollama must run on the same computer as the DataForge server. A published or cloud preview cannot reach Ollama on your computer.",
                  )}
                </p>
                <FormField
                  id="ollama-url"
                  label={t("Ollama-adress", "Ollama URL")}
                  value={ollamaUrl}
                  onChange={setOllamaUrl}
                  placeholder="http://127.0.0.1:11434"
                />
                <FormField
                  id="ollama-model"
                  label={t("Lokal modell", "Local model")}
                  value={ollamaModel}
                  onChange={setOllamaModel}
                  placeholder="llama3.2"
                />
              </>
            )}
            {e2eProviderStatus !== "idle" && (
              <div className="sm:col-span-2">
                <Badge
                  variant={
                    e2eProviderStatus === "ai"
                      ? "secondary"
                      : e2eProviderStatus === "error"
                        ? "destructive"
                        : "outline"
                  }
                >
                  {e2eProviderStatus === "ai"
                    ? t("Senaste utkast: Ollama/lokal AI", "Latest draft: Ollama/local AI")
                    : e2eProviderStatus === "error"
                      ? t(
                          "Senaste utkast: lokal AI misslyckades, regelgenerator använd",
                          "Latest draft: local AI failed, rule generator used",
                        )
                      : t("Senaste utkast: regelgenerator", "Latest draft: rule generator")}
                </Badge>
              </div>
            )}
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="e2e-prompt">{t("Beskriv E2E-flödet", "Describe the E2E flow")}</Label>
              <Textarea
                id="e2e-prompt"
                value={e2ePrompt}
                onChange={(event) => setE2ePrompt(event.target.value)}
                placeholder={t(
                  "Beskriv målflödet, till exempel: användaren loggar in, öppnar sin profil och uppdaterar kontaktuppgifterna.",
                  "Describe the target journey, for example: the user signs in, opens their profile, and updates their contact details.",
                )}
              />
            </div>
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <Button onClick={() => void generateScenarioDraft()} disabled={e2eGenerating}>
                <Sparkles className="mr-1.5 h-4 w-4" />
                {e2eGenerating
                  ? t("Analyserar målet…", "Analyzing the goal…")
                  : t("Generera E2E-utkast", "Generate E2E draft")}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t("Test Scenario Builder", "Test Scenario Builder")}
            </CardTitle>
            <CardDescription>
              {t(
                "Skriv återanvändbara scenarier med förutsättningar, steg och förväntat resultat.",
                "Create reusable scenarios with preconditions, steps, and expected results.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="scenario-title"
              label={t("Titel", "Title")}
              value={scenarioTitle}
              onChange={setScenarioTitle}
            />
            <FormField
              id="scenario-description"
              label={t("Beskrivning", "Description")}
              value={scenarioDescription}
              onChange={setScenarioDescription}
            />
            <div className="space-y-1.5">
              <Label htmlFor="scenario-preconditions">
                {t("Förutsättningar", "Preconditions")}
              </Label>
              <Textarea
                id="scenario-preconditions"
                value={scenarioPreconditions}
                onChange={(event) => setScenarioPreconditions(event.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <Label>{t("Teststeg", "Test steps")}</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const steps = scenarioSteps
                      .split(/\r?\n/)
                      .map((step) => step.trim())
                      .filter(Boolean);
                    setScenarioSteps(
                      [...steps, t("Lägg till nästa åtgärd", "Add the next action")].join("\n"),
                    );
                  }}
                >
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  {t("Lägg till steg", "Add step")}
                </Button>
              </div>
              {scenarioSteps
                .split(/\r?\n/)
                .map((step) => step.trim())
                .filter(Boolean).length > 0 ? (
                <ol className="space-y-2 rounded-md border border-border bg-surface-subtle p-3">
                  {scenarioSteps
                    .split(/\r?\n/)
                    .map((step) => step.trim())
                    .filter(Boolean)
                    .map((step, index, allSteps) => (
                      <li key={`draft-step-${index}`} className="flex items-center gap-2">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                          {index + 1}.
                        </span>
                        <Input
                          aria-label={t(`Teststeg ${index + 1}`, `Test step ${index + 1}`)}
                          value={step}
                          onChange={(event) => {
                            const next = [...allSteps];
                            next[index] = event.target.value;
                            setScenarioSteps(next.join("\n"));
                          }}
                        />
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          aria-label={t("Ta bort teststeg", "Remove test step")}
                          onClick={() =>
                            setScenarioSteps(
                              allSteps.filter((_, stepIndex) => stepIndex !== index).join("\n"),
                            )
                          }
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </li>
                    ))}
                </ol>
              ) : (
                <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                  {t(
                    "Inga teststeg ännu. Generera ett E2E-utkast eller lägg till ett steg.",
                    "No test steps yet. Generate an E2E draft or add a step.",
                  )}
                </p>
              )}
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="scenario-expected">
                {t("Förväntat resultat", "Expected result")}
              </Label>
              <Textarea
                id="scenario-expected"
                value={scenarioExpected}
                onChange={(event) => setScenarioExpected(event.target.value)}
                placeholder={t(
                  "Beskriv exakt vad som ska vara sant efter flödet.",
                  "Describe exactly what must be true after the flow.",
                )}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="scenario-actual">
                {t("Faktiskt resultat (valfritt)", "Actual result (optional)")}
              </Label>
              <Textarea
                id="scenario-actual"
                value={scenarioActual}
                onChange={(event) => setScenarioActual(event.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <Button onClick={addScenario} disabled={!storageReady}>
                <Plus className="mr-1.5 h-4 w-4" />{" "}
                {editingScenarioId
                  ? t("Uppdatera scenario", "Update scenario")
                  : t("Spara scenario", "Save scenario")}
              </Button>
              {editingScenarioId && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setEditingScenarioId(null);
                    setScenarioTitle("");
                    setScenarioDescription("");
                    setScenarioPreconditions("");
                    setScenarioSteps("");
                    setScenarioExpected("");
                    setScenarioActual("");
                  }}
                >
                  {t("Avbryt", "Cancel")}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
        <p className="text-xs text-muted-foreground">
          {t(
            "Scenarier sparas endast i den här webbläsaren. Ange aldrig lösenord, API-nycklar eller riktiga personuppgifter.",
            "Scenarios are stored only in this browser. Never enter passwords, API keys, or real personal data.",
          )}
        </p>
        <div className="space-y-3">
          {scenarios.map((scenario) => (
            <Card key={scenario.id}>
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-medium">{scenario.title}</h3>
                    <Badge variant={scenario.status === "failed" ? "destructive" : "outline"}>
                      {scenario.status}
                    </Badge>
                  </div>
                  {scenario.description && (
                    <p className="whitespace-pre-line text-sm text-muted-foreground">
                      {scenario.description}
                    </p>
                  )}
                  {scenario.preconditions && (
                    <p className="text-sm">
                      <span className="font-medium">{t("Förutsättningar", "Preconditions")}:</span>{" "}
                      {scenario.preconditions}
                    </p>
                  )}
                  {scenario.steps.length > 0 && (
                    <ol className="space-y-1 text-sm">
                      {scenario.steps.map((step, index) => (
                        <li key={`${scenario.id}-step-${index}`} className="flex gap-2">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                            {index + 1}.
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                  <p className="rounded-md border border-border bg-surface-subtle p-3 text-sm">
                    <span className="font-medium">
                      {t("Förväntat resultat", "Expected result")}:
                    </span>{" "}
                    {scenario.expectedResults}
                  </p>
                  {scenario.actualResults && (
                    <p className="text-sm">
                      <span className="font-medium">{t("Utfall", "Actual")}:</span>{" "}
                      {scenario.actualResults}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {scenario.steps.length} {t("numrerade steg", "numbered steps")} · seed{" "}
                    {scenario.seed}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => editScenario(scenario)}>
                    {t("Redigera", "Edit")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => duplicateScenario(scenario)}>
                    {t("Duplicera", "Duplicate")}
                  </Button>
                  <Select
                    value={scenario.status}
                    onValueChange={(value) => setScenarioStatus(scenario, value as ScenarioStatus)}
                  >
                    <SelectTrigger
                      className="w-32"
                      aria-label={t("Scenariostatus", "Scenario status")}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(["draft", "passed", "failed", "blocked"] as const).map((status) => (
                        <SelectItem key={status} value={status}>
                          {status}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    size="icon"
                    variant="outline"
                    aria-label={t("Exportera Playwright", "Export Playwright")}
                    onClick={() => {
                      const blob = new Blob(
                        [serializeScenarioAsPlaywright(scenario, e2eBaseUrl, language)],
                        { type: "text/typescript;charset=utf-8" },
                      );
                      const url = URL.createObjectURL(blob);
                      const anchor = document.createElement("a");
                      anchor.href = url;
                      anchor.download = `${scenario.id}.spec.ts`;
                      document.body.appendChild(anchor);
                      anchor.click();
                      anchor.remove();
                      URL.revokeObjectURL(url);
                      toast.success(
                        t("Playwright-test exporterades.", "Playwright test exported."),
                      );
                    }}
                  >
                    <Play className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="outline"
                    aria-label={t("Exportera scenario som JSON", "Export scenario as JSON")}
                    onClick={() => saveDownload(`${scenario.id}.json`, scenario)}
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="outline"
                    aria-label={t("Ta bort scenario", "Delete scenario")}
                    onClick={() =>
                      persistScenarios(scenarios.filter((item) => item.id !== scenario.id))
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          {scenarios.length === 0 && (
            <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
              {t("Inga sparade scenarier ännu.", "No saved scenarios yet.")}
            </p>
          )}
        </div>
      </TabsContent>

      <TabsContent value="bugs" className="space-y-4 pt-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t("Bug Reproduction Studio", "Bug Reproduction Studio")}
            </CardTitle>
            <CardDescription>
              {t(
                "Knyt reproduktionssteg till exakt generator-konfiguration och seed.",
                "Attach reproduction steps to the exact generator configuration and seed.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="bug-title"
              label={t("Titel", "Title")}
              value={bugTitle}
              onChange={setBugTitle}
            />
            <div className="space-y-1.5">
              <Label>{t("Prioritet", "Priority")}</Label>
              <Select
                value={bugPriority}
                onValueChange={(value) => setBugPriority(value as BugPriority)}
              >
                <SelectTrigger aria-label={t("Prioritet", "Priority")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(["low", "medium", "high", "critical"] as const).map((priority) => (
                    <SelectItem key={priority} value={priority}>
                      {priority}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="bug-description">{t("Beskrivning", "Description")}</Label>
              <Textarea
                id="bug-description"
                value={bugDescription}
                onChange={(event) => setBugDescription(event.target.value)}
              />
            </div>
            <FormField
              id="bug-environment"
              label={t("Miljö / build", "Environment / build")}
              value={bugEnvironment}
              onChange={setBugEnvironment}
              placeholder="QA · Chrome · build 1.2.3"
            />
            <div className="space-y-1.5">
              <Label htmlFor="bug-steps">
                {t("Reproduktionssteg (ett per rad)", "Reproduction steps (one per line)")}
              </Label>
              <Textarea
                id="bug-steps"
                value={bugSteps}
                onChange={(event) => setBugSteps(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bug-expected">{t("Förväntat resultat", "Expected result")}</Label>
              <Textarea
                id="bug-expected"
                value={bugExpected}
                onChange={(event) => setBugExpected(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bug-actual">{t("Faktiskt resultat", "Actual result")}</Label>
              <Textarea
                id="bug-actual"
                value={bugActual}
                onChange={(event) => setBugActual(event.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <Button onClick={addBug} disabled={!storageReady}>
                <Plus className="mr-1.5 h-4 w-4" />{" "}
                {editingBugId
                  ? t("Uppdatera buggrapport", "Update bug report")
                  : t("Spara reproduktionsrapport", "Save reproduction report")}
              </Button>
              {editingBugId && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setEditingBugId(null);
                    setBugTitle("");
                    setBugDescription("");
                    setBugEnvironment("");
                    setBugExpected("");
                    setBugActual("");
                    setBugSteps("");
                    setBugPriority("medium");
                    setBugConfigOverride(null);
                    setBugSeedOverride(null);
                  }}
                >
                  {t("Avbryt", "Cancel")}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
        <p className="text-xs text-muted-foreground">
          {t(
            "Rapporter sparas lokalt i webbläsaren. Seed och konfiguration används bara för att återskapa syntetiska data.",
            "Reports are stored locally in this browser. The seed and configuration are used only to reproduce synthetic data.",
          )}
        </p>
        <div className="space-y-3">
          {bugs.map((bug) => (
            <Card key={bug.id}>
              <CardContent className="flex flex-col gap-3 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-medium">{bug.title}</h3>
                  <Badge
                    variant={
                      bug.priority === "critical" || bug.priority === "high"
                        ? "destructive"
                        : "outline"
                    }
                  >
                    {bug.priority}
                  </Badge>
                  <Badge variant="secondary">{bug.status}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">{bug.description}</p>
                {bug.expectedResult && (
                  <p className="text-sm">
                    {t("Förväntat", "Expected")}: {bug.expectedResult}
                  </p>
                )}
                {bug.actualResult && (
                  <p className="text-sm">
                    {t("Faktiskt", "Actual")}: {bug.actualResult}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  {bug.environment || t("Miljö ej angiven", "Environment not specified")} · seed{" "}
                  {bug.seed} · {bug.reproductionSteps.length} {t("steg", "steps")}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => editBug(bug)}>
                    {t("Redigera", "Edit")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => duplicateBug(bug)}>
                    {t("Duplicera", "Duplicate")}
                  </Button>
                  <Select
                    value={bug.status}
                    onValueChange={(value) => updateBugStatus(bug, value as BugStatus)}
                  >
                    <SelectTrigger className="w-36" aria-label={t("Bugstatus", "Bug status")}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(["open", "in_progress", "fixed", "retest"] as const).map((status) => (
                        <SelectItem key={status} value={status}>
                          {status.replace("_", " ")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button size="sm" variant="outline" onClick={() => reproduceBug(bug)}>
                    <Play className="mr-1.5 h-3.5 w-3.5" />{" "}
                    {t("Återskapa dataset", "Reproduce dataset")}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => saveDownload(`${bug.id}.json`, bug)}
                  >
                    <Download className="mr-1.5 h-3.5 w-3.5" /> JSON
                  </Button>
                  <Button
                    size="icon"
                    variant="outline"
                    aria-label={t("Ta bort buggrapport", "Delete bug report")}
                    onClick={() => persistBugs(bugs.filter((item) => item.id !== bug.id))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          {bugs.length === 0 && (
            <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
              {t("Inga sparade buggrapporter ännu.", "No saved bug reports yet.")}
            </p>
          )}
        </div>
      </TabsContent>

      <TabsContent value="api" className="space-y-4 pt-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t("Local API Response Simulator", "Local API Response Simulator")}
            </CardTitle>
            <CardDescription>
              {t(
                "Simulera status, svar, headers och latens utan att skicka trafik till en server.",
                "Simulate status, response, headers, and latency without sending traffic to a server.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <FormField
              id="api-fixture-name"
              label={t("Sparat API-svar", "Saved API response")}
              value={apiFixtureName}
              onChange={setApiFixtureName}
              placeholder={t("Exempel: 409 vid dubbelorder", "Example: 409 duplicate order")}
            />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label>{t("Metod", "Method")}</Label>
                <Select
                  value={apiInput.method}
                  onValueChange={(value) =>
                    setApiInput((current) => ({ ...current, method: value as ApiMethod }))
                  }
                >
                  <SelectTrigger aria-label={t("Metod", "Method")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {METHODS.map((method) => (
                      <SelectItem key={method} value={method}>
                        {method}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <FormField
                id="api-endpoint"
                label={t("Lokal sökväg", "Local path")}
                value={apiInput.endpoint}
                onChange={(endpoint) => setApiInput((current) => ({ ...current, endpoint }))}
              />
              <div className="space-y-1.5">
                <Label>{t("Svarskod", "Response status")}</Label>
                <Select
                  value={String(apiInput.statusCode)}
                  onValueChange={(value) =>
                    setApiInput((current) => ({ ...current, statusCode: Number(value) }))
                  }
                >
                  <SelectTrigger aria-label={t("Svarskod", "Response status")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SIMULATED_STATUS_CODES.map((status) => (
                      <SelectItem key={status} value={String(status)}>
                        {status}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="api-delay">
                  {t("Simulerad latens (ms)", "Simulated latency (ms)")}
                </Label>
                <Input
                  id="api-delay"
                  type="number"
                  min={0}
                  max={5000}
                  step={1}
                  value={apiInput.delayMs}
                  onChange={(event) =>
                    setApiInput((current) => ({ ...current, delayMs: Number(event.target.value) }))
                  }
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="api-headers">
                  {t("Request headers (ett per rad)", "Request headers (one per line)")}
                </Label>
                <Textarea
                  id="api-headers"
                  value={apiInput.requestHeaders}
                  onChange={(event) =>
                    setApiInput((current) => ({ ...current, requestHeaders: event.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="api-response-headers">
                  {t("Response headers (ett per rad)", "Response headers (one per line)")}
                </Label>
                <Textarea
                  id="api-response-headers"
                  value={apiInput.responseHeaders}
                  onChange={(event) =>
                    setApiInput((current) => ({ ...current, responseHeaders: event.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="api-request-body">{t("Request body", "Request body")}</Label>
                <Textarea
                  id="api-request-body"
                  value={apiInput.requestBody}
                  onChange={(event) =>
                    setApiInput((current) => ({ ...current, requestBody: event.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="api-response-body">
                  {t("Simulerat response body", "Simulated response body")}
                </Label>
                <Textarea
                  id="api-response-body"
                  className="min-h-36 font-mono text-xs"
                  value={apiInput.responseBody}
                  onChange={(event) =>
                    setApiInput((current) => ({ ...current, responseBody: event.target.value }))
                  }
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void runApiSimulation()} disabled={apiRunning}>
                <Play className="mr-1.5 h-4 w-4" />{" "}
                {apiRunning
                  ? t("Simulerar…", "Simulating…")
                  : t("Simulera svar", "Simulate response")}
              </Button>
              <Button variant="outline" onClick={saveApiFixture}>
                <Plus className="mr-1.5 h-4 w-4" />{" "}
                {editingApiFixtureId
                  ? t("Uppdatera fixtur", "Update fixture")
                  : t("Spara fixtur", "Save fixture")}
              </Button>
              {editingApiFixtureId && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setEditingApiFixtureId(null);
                    setApiFixtureName("");
                  }}
                >
                  {t("Avbryt", "Cancel")}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
        <div className="space-y-3">
          {apiFixtures.map((fixture) => (
            <Card key={fixture.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <h3 className="font-medium">{fixture.name}</h3>
                  <p className="text-xs text-muted-foreground">
                    {fixture.input.method} {fixture.input.endpoint} · {fixture.input.statusCode}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => loadApiFixture(fixture, false)}
                  >
                    {t("Ladda", "Load")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => loadApiFixture(fixture, true)}>
                    {t("Redigera", "Edit")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => duplicateApiFixture(fixture)}>
                    {t("Duplicera", "Duplicate")}
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={t("Ta bort API-fixtur", "Delete API fixture")}
                    onClick={() =>
                      persistApiFixtureList(apiFixtures.filter((item) => item.id !== fixture.id))
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        {apiResult && (
          <Card>
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                <span>
                  {apiResult.method} {apiResult.endpoint}
                </span>
                <Badge variant={apiResult.statusCode >= 400 ? "destructive" : "outline"}>
                  {apiResult.statusCode}
                </Badge>
                <Badge variant={apiResult.responseJsonValid ? "secondary" : "destructive"}>
                  {apiResult.responseJsonValid ? "JSON" : t("Ogiltig JSON", "Invalid JSON")}
                </Badge>
                <Badge variant={apiResult.requestJsonValid ? "outline" : "destructive"}>
                  {apiResult.requestJsonValid
                    ? t("Request JSON OK", "Request JSON OK")
                    : t("Ogiltig request JSON", "Invalid request JSON")}
                </Badge>
              </CardTitle>
              <CardDescription>
                {t("Simulerat lokalt", "Simulated locally")} · {apiResult.delayMs} ms ·{" "}
                {t("Ingen extern begäran", "No external request")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="font-mono text-xs text-muted-foreground">
                {Object.entries(apiResult.responseHeaders)
                  .map(([name, value]) => `${name}: ${value}`)
                  .join("\n")}
              </p>
              <pre className="max-h-96 overflow-auto rounded-md bg-muted p-4 text-xs">
                {apiResult.responseBody || t("(tomt svar)", "(empty response)")}
              </pre>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  void navigator.clipboard.writeText(apiResult.responseBody).then(
                    () => toast.success(t("Svar kopierat.", "Response copied.")),
                    () =>
                      toast.error(t("Kunde inte kopiera svaret.", "Could not copy the response.")),
                  );
                }}
              >
                <Copy className="mr-1.5 h-3.5 w-3.5" /> {t("Kopiera svar", "Copy response")}
              </Button>
            </CardContent>
          </Card>
        )}
      </TabsContent>
    </Tabs>
  );
}

export default WorkflowTools;
