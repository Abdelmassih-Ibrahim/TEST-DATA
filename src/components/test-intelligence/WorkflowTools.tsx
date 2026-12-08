import { useEffect, useState } from "react";
import { Copy, Download, Play, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { GeneratedDataset, GeneratorConfig } from "@/lib/generator/types";
import {
  createWorkItemId,
  loadBugReports,
  loadScenarios,
  saveBugReports,
  saveScenarios,
  simulateApiResponse,
  SIMULATED_STATUS_CODES,
  type ApiMethod,
  type ApiSimulationInput,
  type ApiSimulationResult,
  type BugPriority,
  type BugReport,
  type BugStatus,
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
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json;charset=utf-8" });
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
      <Input id={id} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
    </div>
  );
}

function WorkflowTools({ language, config, dataset, runGenerate }: Props) {
  const t = (sv: string, en: string) => (language === "sv" ? sv : en);
  const [scenarios, setScenarios] = useState<TestScenario[]>([]);
  const [bugs, setBugs] = useState<BugReport[]>([]);
  const [storageReady, setStorageReady] = useState(false);
  const [scenarioTitle, setScenarioTitle] = useState("");
  const [scenarioDescription, setScenarioDescription] = useState("");
  const [scenarioPreconditions, setScenarioPreconditions] = useState("");
  const [scenarioSteps, setScenarioSteps] = useState("");
  const [scenarioExpected, setScenarioExpected] = useState("");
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
    } catch (error) {
      toast.error(error instanceof Error ? error.message : language === "sv" ? "Kunde inte läsa lokalt sparat QA-arbete." : "Could not read locally saved QA work.");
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
      toast.error(error instanceof Error ? error.message : t("Scenariot kunde inte sparas.", "The scenario could not be saved."));
      return false;
    }
  };

  const persistBugs = (next: BugReport[]) => {
    try {
      saveBugReports(next);
      setBugs(next);
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Buggrapporten kunde inte sparas.", "The bug report could not be saved."));
      return false;
    }
  };

  const addScenario = () => {
    if (!scenarioTitle.trim() || !scenarioSteps.trim() || !scenarioExpected.trim()) {
      toast.error(t("Ange titel, minst ett steg och förväntat resultat.", "Enter a title, at least one step, and an expected result."));
      return;
    }
    const now = new Date().toISOString();
    const scenario: TestScenario = {
      id: createWorkItemId("scenario"),
      title: scenarioTitle.trim(),
      description: scenarioDescription.trim(),
      preconditions: scenarioPreconditions.trim(),
      steps: scenarioSteps.split(/\r?\n/).map((step) => step.trim()).filter(Boolean),
      expectedResults: scenarioExpected.trim(),
      actualResults: "",
      status: "draft",
      datasetId: dataset?.id ?? null,
      seed: dataset?.config.seed ?? config.seed,
      updatedAt: now,
    };
    if (persistScenarios([scenario, ...scenarios])) {
      setScenarioTitle("");
      setScenarioDescription("");
      setScenarioPreconditions("");
      setScenarioSteps("");
      setScenarioExpected("");
      toast.success(t("Testscenario sparat lokalt.", "Test scenario saved locally."));
    }
  };

  const setScenarioStatus = (scenario: TestScenario, status: ScenarioStatus) => {
    persistScenarios(scenarios.map((item) => item.id === scenario.id ? { ...item, status, updatedAt: new Date().toISOString() } : item));
  };

  const addBug = () => {
    if (!bugTitle.trim() || !bugDescription.trim() || !bugSteps.trim()) {
      toast.error(t("Ange titel, beskrivning och reproduktionssteg.", "Enter a title, description, and reproduction steps."));
      return;
    }
    const report: BugReport = {
      id: createWorkItemId("bug"),
      title: bugTitle.trim(),
      description: bugDescription.trim(),
      environment: bugEnvironment.trim(),
      expectedResult: bugExpected.trim(),
      actualResult: bugActual.trim(),
      reproductionSteps: bugSteps.split(/\r?\n/).map((step) => step.trim()).filter(Boolean),
      priority: bugPriority,
      status: "open",
      datasetId: dataset?.id ?? null,
      seed: dataset?.config.seed ?? config.seed,
      config: dataset?.config ?? config,
      updatedAt: new Date().toISOString(),
    };
    if (persistBugs([report, ...bugs])) {
      setBugTitle("");
      setBugDescription("");
      setBugEnvironment("");
      setBugExpected("");
      setBugActual("");
      setBugSteps("");
      toast.success(t("Buggrapport sparad med seed och konfiguration.", "Bug report saved with its seed and generator configuration."));
    }
  };

  const updateBugStatus = (bug: BugReport, status: BugStatus) => {
    persistBugs(bugs.map((item) => item.id === bug.id ? { ...item, status, updatedAt: new Date().toISOString() } : item));
  };

  const reproduceBug = (bug: BugReport) => {
    try {
      const reproducibleConfig = { ...bug.config, seed: bug.seed, randomization: "deterministic" as const };
      runGenerate(reproducibleConfig);
      toast.success(t("Datasetet återskapas deterministiskt med buggrapportens konfiguration och seed.", "Regenerating the dataset deterministically with the bug report's configuration and seed."));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Kunde inte återskapa datasetet.", "Could not reproduce the dataset."));
    }
  };

  const runApiSimulation = async () => {
    setApiRunning(true);
    setApiResult(null);
    try {
      const result = await simulateApiResponse(apiInput);
      setApiResult(result);
      toast.success(t("Simulerat API-svar klart. Ingen nätverksbegäran skickades.", "API response simulated. No network request was sent."));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Kunde inte simulera API-svaret.", "Could not simulate the API response."));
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
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("Test Scenario Builder", "Test Scenario Builder")}</CardTitle>
            <CardDescription>{t("Skriv återanvändbara scenarier med förutsättningar, steg och förväntat resultat.", "Create reusable scenarios with preconditions, steps, and expected results.")}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField id="scenario-title" label={t("Titel", "Title")} value={scenarioTitle} onChange={setScenarioTitle} />
            <FormField id="scenario-description" label={t("Beskrivning", "Description")} value={scenarioDescription} onChange={setScenarioDescription} />
            <div className="space-y-1.5">
              <Label htmlFor="scenario-preconditions">{t("Förutsättningar", "Preconditions")}</Label>
              <Textarea id="scenario-preconditions" value={scenarioPreconditions} onChange={(event) => setScenarioPreconditions(event.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="scenario-steps">{t("Teststeg (ett per rad)", "Test steps (one per line)")}</Label>
              <Textarea id="scenario-steps" value={scenarioSteps} onChange={(event) => setScenarioSteps(event.target.value)} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="scenario-expected">{t("Förväntat resultat", "Expected result")}</Label>
              <Textarea id="scenario-expected" value={scenarioExpected} onChange={(event) => setScenarioExpected(event.target.value)} />
            </div>
            <Button className="sm:col-span-2 sm:w-fit" onClick={addScenario} disabled={!storageReady}>
              <Plus className="mr-1.5 h-4 w-4" /> {t("Spara scenario", "Save scenario")}
            </Button>
          </CardContent>
        </Card>
        <p className="text-xs text-muted-foreground">
          {t("Scenarier sparas endast i den här webbläsaren. Ange aldrig lösenord, API-nycklar eller riktiga personuppgifter.", "Scenarios are stored only in this browser. Never enter passwords, API keys, or real personal data.")}
        </p>
        <div className="space-y-3">
          {scenarios.map((scenario) => (
            <Card key={scenario.id}>
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-medium">{scenario.title}</h3>
                    <Badge variant={scenario.status === "failed" ? "destructive" : "outline"}>{scenario.status}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{scenario.description || scenario.expectedResults}</p>
                  <p className="text-xs text-muted-foreground">{scenario.steps.length} {t("steg", "steps")} · seed {scenario.seed}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Select value={scenario.status} onValueChange={(value) => setScenarioStatus(scenario, value as ScenarioStatus)}>
                    <SelectTrigger className="w-32" aria-label={t("Scenariostatus", "Scenario status")}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {(["draft", "passed", "failed", "blocked"] as const).map((status) => <SelectItem key={status} value={status}>{status}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Button size="icon" variant="outline" aria-label={t("Exportera scenario", "Export scenario")} onClick={() => saveDownload(`${scenario.id}.json`, scenario)}>
                    <Download className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="outline" aria-label={t("Ta bort scenario", "Delete scenario")} onClick={() => persistScenarios(scenarios.filter((item) => item.id !== scenario.id))}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          {scenarios.length === 0 && <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">{t("Inga sparade scenarier ännu.", "No saved scenarios yet.")}</p>}
        </div>
      </TabsContent>

      <TabsContent value="bugs" className="space-y-4 pt-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("Bug Reproduction Studio", "Bug Reproduction Studio")}</CardTitle>
            <CardDescription>{t("Knyt reproduktionssteg till exakt generator-konfiguration och seed.", "Attach reproduction steps to the exact generator configuration and seed.")}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField id="bug-title" label={t("Titel", "Title")} value={bugTitle} onChange={setBugTitle} />
            <div className="space-y-1.5">
              <Label>{t("Prioritet", "Priority")}</Label>
              <Select value={bugPriority} onValueChange={(value) => setBugPriority(value as BugPriority)}>
                <SelectTrigger aria-label={t("Prioritet", "Priority")}><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(["low", "medium", "high", "critical"] as const).map((priority) => <SelectItem key={priority} value={priority}>{priority}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="bug-description">{t("Beskrivning", "Description")}</Label>
              <Textarea id="bug-description" value={bugDescription} onChange={(event) => setBugDescription(event.target.value)} />
            </div>
            <FormField id="bug-environment" label={t("Miljö / build", "Environment / build")} value={bugEnvironment} onChange={setBugEnvironment} placeholder="QA · Chrome · build 1.2.3" />
            <div className="space-y-1.5">
              <Label htmlFor="bug-steps">{t("Reproduktionssteg (ett per rad)", "Reproduction steps (one per line)")}</Label>
              <Textarea id="bug-steps" value={bugSteps} onChange={(event) => setBugSteps(event.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bug-expected">{t("Förväntat resultat", "Expected result")}</Label>
              <Textarea id="bug-expected" value={bugExpected} onChange={(event) => setBugExpected(event.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bug-actual">{t("Faktiskt resultat", "Actual result")}</Label>
              <Textarea id="bug-actual" value={bugActual} onChange={(event) => setBugActual(event.target.value)} />
            </div>
            <Button className="sm:col-span-2 sm:w-fit" onClick={addBug} disabled={!storageReady}>
              <Plus className="mr-1.5 h-4 w-4" /> {t("Spara reproduktionsrapport", "Save reproduction report")}
            </Button>
          </CardContent>
        </Card>
        <p className="text-xs text-muted-foreground">{t("Rapporter sparas lokalt i webbläsaren. Seed och konfiguration används bara för att återskapa syntetiska data.", "Reports are stored locally in this browser. The seed and configuration are used only to reproduce synthetic data.")}</p>
        <div className="space-y-3">
          {bugs.map((bug) => (
            <Card key={bug.id}>
              <CardContent className="flex flex-col gap-3 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-medium">{bug.title}</h3>
                  <Badge variant={bug.priority === "critical" || bug.priority === "high" ? "destructive" : "outline"}>{bug.priority}</Badge>
                  <Badge variant="secondary">{bug.status}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">{bug.description}</p>
                <p className="text-xs text-muted-foreground">{bug.environment || t("Miljö ej angiven", "Environment not specified")} · seed {bug.seed} · {bug.reproductionSteps.length} {t("steg", "steps")}</p>
                <div className="flex flex-wrap gap-2">
                  <Select value={bug.status} onValueChange={(value) => updateBugStatus(bug, value as BugStatus)}>
                    <SelectTrigger className="w-36" aria-label={t("Bugstatus", "Bug status")}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {(["open", "in_progress", "fixed", "retest"] as const).map((status) => <SelectItem key={status} value={status}>{status.replace("_", " ")}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Button size="sm" variant="outline" onClick={() => reproduceBug(bug)}>
                    <Play className="mr-1.5 h-3.5 w-3.5" /> {t("Återskapa dataset", "Reproduce dataset")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => saveDownload(`${bug.id}.json`, bug)}>
                    <Download className="mr-1.5 h-3.5 w-3.5" /> JSON
                  </Button>
                  <Button size="icon" variant="outline" aria-label={t("Ta bort buggrapport", "Delete bug report")} onClick={() => persistBugs(bugs.filter((item) => item.id !== bug.id))}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          {bugs.length === 0 && <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">{t("Inga sparade buggrapporter ännu.", "No saved bug reports yet.")}</p>}
        </div>
      </TabsContent>

      <TabsContent value="api" className="space-y-4 pt-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("Local API Response Simulator", "Local API Response Simulator")}</CardTitle>
            <CardDescription>{t("Simulera status, svar, headers och latens utan att skicka trafik till en server.", "Simulate status, response, headers, and latency without sending traffic to a server.")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label>{t("Metod", "Method")}</Label>
                <Select value={apiInput.method} onValueChange={(value) => setApiInput((current) => ({ ...current, method: value as ApiMethod }))}>
                  <SelectTrigger aria-label={t("Metod", "Method")}><SelectValue /></SelectTrigger>
                  <SelectContent>{METHODS.map((method) => <SelectItem key={method} value={method}>{method}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <FormField id="api-endpoint" label={t("Lokal sökväg", "Local path")} value={apiInput.endpoint} onChange={(endpoint) => setApiInput((current) => ({ ...current, endpoint }))} />
              <div className="space-y-1.5">
                <Label>{t("Svarskod", "Response status")}</Label>
                <Select value={String(apiInput.statusCode)} onValueChange={(value) => setApiInput((current) => ({ ...current, statusCode: Number(value) }))}>
                  <SelectTrigger aria-label={t("Svarskod", "Response status")}><SelectValue /></SelectTrigger>
                  <SelectContent>{SIMULATED_STATUS_CODES.map((status) => <SelectItem key={status} value={String(status)}>{status}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="api-delay">{t("Simulerad latens (ms)", "Simulated latency (ms)")}</Label>
                <Input id="api-delay" type="number" min={0} max={5000} step={1} value={apiInput.delayMs} onChange={(event) => setApiInput((current) => ({ ...current, delayMs: Number(event.target.value) }))} />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="api-headers">{t("Request headers (ett per rad)", "Request headers (one per line)")}</Label>
                <Textarea id="api-headers" value={apiInput.requestHeaders} onChange={(event) => setApiInput((current) => ({ ...current, requestHeaders: event.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="api-request-body">{t("Request body", "Request body")}</Label>
                <Textarea id="api-request-body" value={apiInput.requestBody} onChange={(event) => setApiInput((current) => ({ ...current, requestBody: event.target.value }))} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="api-response-body">{t("Simulerat response body", "Simulated response body")}</Label>
                <Textarea id="api-response-body" className="min-h-36 font-mono text-xs" value={apiInput.responseBody} onChange={(event) => setApiInput((current) => ({ ...current, responseBody: event.target.value }))} />
              </div>
            </div>
            <Button onClick={() => void runApiSimulation()} disabled={apiRunning}>
              <Play className="mr-1.5 h-4 w-4" /> {apiRunning ? t("Simulerar…", "Simulating…") : t("Simulera svar", "Simulate response")}
            </Button>
          </CardContent>
        </Card>
        {apiResult && (
          <Card>
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                <span>{apiResult.method} {apiResult.endpoint}</span>
                <Badge variant={apiResult.statusCode >= 400 ? "destructive" : "outline"}>{apiResult.statusCode}</Badge>
                <Badge variant={apiResult.responseJsonValid ? "secondary" : "destructive"}>{apiResult.responseJsonValid ? "JSON" : t("Ogiltig JSON", "Invalid JSON")}</Badge>
              </CardTitle>
              <CardDescription>{t("Simulerat lokalt", "Simulated locally")} · {apiResult.delayMs} ms · {t("Ingen extern begäran", "No external request")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="font-mono text-xs text-muted-foreground">
                {Object.entries(apiResult.responseHeaders).map(([name, value]) => `${name}: ${value}`).join("\n")}
              </p>
              <pre className="max-h-96 overflow-auto rounded-md bg-muted p-4 text-xs">{apiResult.responseBody || t("(tomt svar)", "(empty response)")}</pre>
              <Button size="sm" variant="outline" onClick={() => {
                void navigator.clipboard.writeText(apiResult.responseBody).then(
                  () => toast.success(t("Svar kopierat.", "Response copied.")),
                  () => toast.error(t("Kunde inte kopiera svaret.", "Could not copy the response.")),
                );
              }}>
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
