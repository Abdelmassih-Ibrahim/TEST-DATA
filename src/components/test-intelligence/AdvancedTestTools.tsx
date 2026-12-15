import { useEffect, useMemo, useState } from "react";
import { Download, FileUp, Play, Plus, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import type { TestCase } from "@/lib/test-intelligence/core";
import {
  generatePairwiseCases,
  generateRuleTestCases,
  generateWorkflowCase,
  loadContractRunHistory,
  parseContractDocument,
  runContractTests,
  saveContractRunHistory,
  serializeTestExport,
  type ContractFieldRule,
  type ContractTestRun,
  type ParsedContract,
  type TestExportFormat,
} from "@/lib/test-intelligence/advanced";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

type Props = {
  language: "sv" | "en";
  testCases: TestCase[];
  onTestCasesChange: (cases: TestCase[]) => boolean;
};

const EXAMPLE_SCHEMA = JSON.stringify(
  {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    title: "Synthetic checkout request",
    type: "object",
    required: ["email", "quantity"],
    properties: {
      email: { type: "string", format: "email", maxLength: 254 },
      quantity: { type: "integer", minimum: 1, maximum: 20 },
      deliveryMethod: { type: "string", enum: ["pickup", "home"] },
    },
  },
  null,
  2,
);

const PAIRWISE_EXAMPLE = JSON.stringify(
  {
    browser: ["chromium", "firefox"],
    role: ["viewer", "editor"],
    country: ["SE", "NO"],
  },
  null,
  2,
);

const EXPORTS: Array<{ value: TestExportFormat; label: string; extension: string }> = [
  { value: "playwright", label: "Playwright TypeScript", extension: "spec.ts" },
  { value: "cypress", label: "Cypress", extension: "cy.js" },
  { value: "gherkin", label: "Gherkin feature", extension: "feature" },
  { value: "postman", label: "Postman / Newman collection", extension: "postman_collection.json" },
  { value: "junit", label: "JUnit XML (senaste lokala körning)", extension: "junit.xml" },
  { value: "github-actions", label: "GitHub Actions workflow", extension: "yml" },
];

function text(language: "sv" | "en", sv: string, en: string) {
  return language === "sv" ? sv : en;
}

function downloadText(filename: string, value: string, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([value], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function parsePairwiseInput(source: string): Record<string, string[]> {
  let value: unknown;
  try {
    value = JSON.parse(source);
  } catch {
    throw new Error("Kombinationsdata måste vara giltig JSON.");
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("Ange ett JSON-objekt med fältnamn och listor av möjliga värden.");
  }
  const result: Record<string, string[]> = {};
  for (const [key, values] of Object.entries(value)) {
    if (!Array.isArray(values) || !values.every((item) => typeof item === "string")) {
      throw new Error(`Dimensionen "${key}" måste innehålla en lista av textvärden.`);
    }
    result[key] = values;
  }
  return result;
}

function MiniMetric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-md border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
    </div>
  );
}

export default function AdvancedTestTools({ language, testCases, onTestCasesChange }: Props) {
  const [contractSource, setContractSource] = useState(EXAMPLE_SCHEMA);
  const [contract, setContract] = useState<ParsedContract | null>(null);
  const [rules, setRules] = useState<ContractFieldRule[]>([]);
  const [pairwiseSource, setPairwiseSource] = useState(PAIRWISE_EXAMPLE);
  const [workflowTitle, setWorkflowTitle] = useState("");
  const [workflowSteps, setWorkflowSteps] = useState("");
  const [workflowExpected, setWorkflowExpected] = useState("");
  const [endpointPath, setEndpointPath] = useState("/api/validate");
  const [minimumCoverage, setMinimumCoverage] = useState("80");
  const [maximumFailures, setMaximumFailures] = useState("0");
  const [selectedExport, setSelectedExport] = useState<TestExportFormat>("playwright");
  const [runHistory, setRunHistory] = useState<ContractTestRun[]>([]);
  const [importBusy, setImportBusy] = useState(false);

  const t = (sv: string, en: string) => text(language, sv, en);
  const latestRun = runHistory[0] ?? null;
  const caseCount = useMemo(() => testCases.length, [testCases.length]);

  useEffect(() => {
    try {
      setRunHistory(loadContractRunHistory());
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : language === "sv"
            ? "Kunde inte läsa körhistoriken."
            : "Could not read run history.",
      );
    }
  }, [language]);

  const importContract = (source = contractSource) => {
    setImportBusy(true);
    try {
      const imported = parseContractDocument(source);
      setContract(imported);
      setRules(imported.rules);
      toast.success(
        t(
          `Importerade ${imported.rules.length} regler från ${imported.title}.`,
          `Imported ${imported.rules.length} rules from ${imported.title}.`,
        ),
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("Kontraktet kunde inte läsas.", "Could not read the contract."),
      );
    } finally {
      setImportBusy(false);
    }
  };

  const uploadContract = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 1_000_000) {
      toast.error(t("Filen får vara högst 1 MB.", "The file must be 1 MB or smaller."));
      return;
    }
    try {
      const source = await file.text();
      setContractSource(source);
      importContract(source);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("Filen kunde inte läsas.", "Could not read the file."),
      );
    }
  };

  const addContractCases = () => {
    if (rules.length === 0) {
      toast.error(
        t(
          "Importera först ett OpenAPI- eller JSON Schema-dokument.",
          "Import an OpenAPI or JSON Schema document first.",
        ),
      );
      return;
    }
    try {
      const generated = generateRuleTestCases(rules);
      const next = [
        ...testCases.filter((testCase) => !testCase.id.startsWith("TI-RULE-")),
        ...generated,
      ];
      if (onTestCasesChange(next))
        toast.success(
          t(
            `Skapade ${generated.length} regelbaserade testfall.`,
            `Generated ${generated.length} rule-based test cases.`,
          ),
        );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("Kunde inte skapa regelbaserade tester.", "Could not generate rule-based tests."),
      );
    }
  };

  const runLocalContractTests = () => {
    if (rules.length === 0) {
      toast.error(
        t(
          "Importera ett schema innan du kör kontraktstester.",
          "Import a schema before running contract tests.",
        ),
      );
      return;
    }
    try {
      const run = runContractTests(
        contract?.title ?? "Imported contract",
        rules,
        testCases,
        Number(minimumCoverage),
        Number(maximumFailures),
      );
      if (run.total === 0) {
        toast.error(
          t(
            "Skapa eller importera testfall som matchar schemats fält först.",
            "Generate or import test cases matching the schema fields first.",
          ),
        );
        return;
      }
      const next = [run, ...runHistory].slice(0, 25);
      saveContractRunHistory(next);
      setRunHistory(next);
      toast[run.gatePassed ? "success" : "error"](
        run.gatePassed
          ? t(
              `Körningen godkänd: ${run.passed} godkända, ${run.failed} fel.`,
              `Run passed: ${run.passed} passed, ${run.failed} failed.`,
            )
          : run.passed + run.failed === 0
            ? t(
                "Kvalitetsgrinden underkänd: inga körbara tester; granska markerade fall.",
                "Quality gate failed: no executable tests; review the skipped cases.",
              )
            : t(
                `Kvalitetsgrinden underkänd: ${run.failed} fel, ${run.fieldCoverage}% fälttäckning.`,
                `Quality gate failed: ${run.failed} failures, ${run.fieldCoverage}% field coverage.`,
              ),
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("Kontraktstesterna kunde inte köras.", "Contract tests could not run."),
      );
    }
  };

  const createPairwise = () => {
    try {
      const generated = generatePairwiseCases(parsePairwiseInput(pairwiseSource));
      const next = [
        ...testCases.filter((testCase) => !testCase.id.startsWith("TI-PW-")),
        ...generated,
      ];
      if (onTestCasesChange(next))
        toast.success(
          t(
            `Skapade ${generated.length} pairwise-kombinationer.`,
            `Generated ${generated.length} pairwise combinations.`,
          ),
        );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("Kunde inte skapa kombinationstester.", "Could not generate combinations."),
      );
    }
  };

  const createWorkflow = () => {
    try {
      const generated = generateWorkflowCase(
        workflowTitle,
        workflowSteps.split(/\r?\n/),
        workflowExpected,
      );
      if (onTestCasesChange([...testCases, generated])) {
        setWorkflowTitle("");
        setWorkflowSteps("");
        setWorkflowExpected("");
        toast.success(
          t("Arbetsflödet lades till bland testfallen.", "Workflow added to the test cases."),
        );
      }
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t(
              "Kontrollera arbetsflödets steg och förväntat resultat.",
              "Check the workflow steps and expected result.",
            ),
      );
    }
  };

  const exportSelected = () => {
    try {
      const selected = EXPORTS.find((format) => format.value === selectedExport)!;
      const content = serializeTestExport(
        selectedExport,
        testCases,
        endpointPath,
        latestRun ?? undefined,
      );
      const filename =
        selectedExport === "junit"
          ? "dataforge-contract-results.xml"
          : selectedExport === "github-actions"
            ? "dataforge-tests.yml"
            : `dataforge-tests.${selected.extension}`;
      const mime =
        selectedExport === "postman" || selectedExport === "junit"
          ? "application/json;charset=utf-8"
          : "text/plain;charset=utf-8";
      downloadText(
        filename,
        content,
        selectedExport === "junit" ? "application/xml;charset=utf-8" : mime,
      );
      toast.success(t(`${selected.label} exporterad.`, `${selected.label} exported.`));
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("Exporten misslyckades.", "Export failed."),
      );
    }
  };

  return (
    <Tabs defaultValue="contract" className="pt-4">
      <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-4">
        <TabsTrigger value="contract">{t("Kontrakt & regler", "Contracts & rules")}</TabsTrigger>
        <TabsTrigger value="combinations">
          {t("Kombinationer & flöden", "Combinations & workflows")}
        </TabsTrigger>
        <TabsTrigger value="ci">{t("Körning & CI", "Runs & CI")}</TabsTrigger>
        <TabsTrigger value="exports">{t("Testexport", "Test exports")}</TabsTrigger>
      </TabsList>

      <TabsContent value="contract" className="space-y-4 pt-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t("OpenAPI- och JSON Schema-import", "OpenAPI and JSON Schema import")}
            </CardTitle>
            <CardDescription>
              {t(
                "Importera JSON lokalt. OpenAPI 3.x requestBody-scheman och JSON Schema stöds; YAML och externa $ref hämtas inte. Kontraktet skickas aldrig till en server.",
                "Import JSON locally. OpenAPI 3.x requestBody schemas and JSON Schema are supported; YAML and external $ref references are not fetched. The contract is never sent to a server.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <div className="space-y-1.5">
                <Label htmlFor="contract-file">{t("Ladda upp JSON-fil", "Upload JSON file")}</Label>
                <Input
                  id="contract-file"
                  type="file"
                  accept=".json,application/json"
                  onChange={(event) => void uploadContract(event.target.files?.[0])}
                />
              </div>
              <Button
                variant="outline"
                onClick={() => {
                  setContractSource(EXAMPLE_SCHEMA);
                  importContract(EXAMPLE_SCHEMA);
                }}
              >
                {t("Ladda exempel", "Load example")}
              </Button>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contract-source">
                {t("OpenAPI 3.x eller JSON Schema (JSON)", "OpenAPI 3.x or JSON Schema (JSON)")}
              </Label>
              <Textarea
                id="contract-source"
                value={contractSource}
                onChange={(event) => setContractSource(event.target.value)}
                className="min-h-64 font-mono text-xs"
                spellCheck={false}
              />
            </div>
            <Button onClick={() => importContract()} disabled={importBusy}>
              <FileUp className="mr-1.5 h-4 w-4" />{" "}
              {t("Importera kontrakt och regler", "Import contract and rules")}
            </Button>
          </CardContent>
        </Card>
        {contract && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{contract.title}</CardTitle>
              <CardDescription>
                {contract.kind === "openapi"
                  ? t(
                      `${contract.operations.length} API-operationer`,
                      `${contract.operations.length} API operations`,
                    )
                  : t("JSON Schema", "JSON Schema")}
                {" · "}
                {rules.length} {t("fältregler", "field rules")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {contract.operations.map((operation) => (
                <div
                  key={`${operation.method}:${operation.path}`}
                  className="flex items-center gap-2 rounded-md border p-2 text-sm"
                >
                  <Badge variant="outline">{operation.method.toUpperCase()}</Badge>
                  <code>{operation.path}</code>
                  <span className="text-muted-foreground">{operation.operation}</span>
                </div>
              ))}
              <div className="max-h-72 overflow-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("Fält", "Field")}</TableHead>
                      <TableHead>{t("Regler", "Rules")}</TableHead>
                      <TableHead>{t("Status", "Status")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rules.slice(0, 250).map((rule) => (
                      <TableRow key={rule.fieldName}>
                        <TableCell className="font-mono text-xs">{rule.fieldName}</TableCell>
                        <TableCell className="text-xs">
                          {[
                            rule.type,
                            rule.required ? t("obligatoriskt", "required") : "",
                            rule.minimum !== undefined ? `min ${rule.minimum}` : "",
                            rule.maximum !== undefined ? `max ${rule.maximum}` : "",
                            rule.minLength !== undefined ? `minLength ${rule.minLength}` : "",
                            rule.maxLength !== undefined ? `maxLength ${rule.maxLength}` : "",
                            rule.enum ? `enum ${rule.enum.join("|")}` : "",
                            rule.format ? `format ${rule.format}` : "",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </TableCell>
                        <TableCell>
                          {rule.pattern ? (
                            <Badge variant="outline">
                              {t("Mönster kräver granskning", "Pattern needs review")}
                            </Badge>
                          ) : (
                            <Badge variant="secondary">
                              {t("Körbar lokalt", "Locally runnable")}
                            </Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {rules.length > 250 && (
                  <p className="p-2 text-xs text-muted-foreground">
                    {t(
                      `Visar 250 av ${rules.length} regler.`,
                      `Showing 250 of ${rules.length} rules.`,
                    )}
                  </p>
                )}
              </div>
              <Button onClick={addContractCases}>
                <Plus className="mr-1.5 h-4 w-4" />
                {t("Generera regelbaserade testfall", "Generate rule-based test cases")}
              </Button>
            </CardContent>
          </Card>
        )}
      </TabsContent>

      <TabsContent value="combinations" className="grid gap-4 pt-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t("Kombinationsprovning", "Combination testing")}
            </CardTitle>
            <CardDescription>
              {t(
                "Skapar en mindre uppsättning tester som täcker kombinationer av värden. Max 8 grupper, 6 värden per grupp och 10 000 kombinationer.",
                "Creates a smaller set of tests covering combinations of values. Maximum 8 groups, 6 values per group, and 10,000 combinations.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Label htmlFor="pairwise-source">
              {t("Dimensioner som JSON", "Dimensions as JSON")}
            </Label>
            <Textarea
              id="pairwise-source"
              value={pairwiseSource}
              onChange={(event) => setPairwiseSource(event.target.value)}
              className="min-h-44 font-mono text-xs"
              spellCheck={false}
            />
            <Button onClick={createPairwise}>
              <Play className="mr-1.5 h-4 w-4" />
              {t("Generera pairwise-testfall", "Generate pairwise cases")}
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t("Flerstegsflöde", "Multi-step workflow")}
            </CardTitle>
            <CardDescription>
              {t(
                "Beskriv ett affärsflöde som ett återanvändbart testfall. Exportera det vidare som Gherkin för att koppla egna stegdefinitioner.",
                "Describe a business flow as a reusable test case. Export it as Gherkin and connect your own step definitions.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="flow-title">{t("Flödets namn", "Workflow name")}</Label>
              <Input
                id="flow-title"
                value={workflowTitle}
                onChange={(event) => setWorkflowTitle(event.target.value)}
                placeholder={t("Checkout med retur", "Checkout with return")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="flow-steps">
                {t("Steg (ett per rad, minst två)", "Steps (one per line, at least two)")}
              </Label>
              <Textarea
                id="flow-steps"
                value={workflowSteps}
                onChange={(event) => setWorkflowSteps(event.target.value)}
                className="min-h-28"
                placeholder={"Skapa en syntetisk kund\nLägg en order\nRegistrera en retur"}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="flow-expected">
                {t("Förväntat slutresultat", "Expected outcome")}
              </Label>
              <Input
                id="flow-expected"
                value={workflowExpected}
                onChange={(event) => setWorkflowExpected(event.target.value)}
              />
            </div>
            <Button onClick={createWorkflow}>
              <Plus className="mr-1.5 h-4 w-4" />
              {t("Lägg till testflöde", "Add workflow case")}
            </Button>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="ci" className="space-y-4 pt-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t(
                "Lokal kontraktskörning och kvalitetsgrind",
                "Local contract run and quality gate",
              )}
            </CardTitle>
            <CardDescription>
              {t(
                "Kör genererade värden mot importerade schemaregler utan nätverksanrop. Det här är kontraktsvalidering, inte körning mot applikationens kod.",
                "Validate generated values against imported schema rules without network requests. This is contract validation, not execution against application code.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="minimum-coverage">
                  {t("Minsta fälttäckning (%)", "Minimum field coverage (%)")}
                </Label>
                <Input
                  id="minimum-coverage"
                  type="number"
                  min={0}
                  max={100}
                  value={minimumCoverage}
                  onChange={(event) => setMinimumCoverage(event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="maximum-failures">
                  {t("Högsta antal fel", "Maximum failures")}
                </Label>
                <Input
                  id="maximum-failures"
                  type="number"
                  min={0}
                  value={maximumFailures}
                  onChange={(event) => setMaximumFailures(event.target.value)}
                />
              </div>
            </div>
            <Button onClick={runLocalContractTests} disabled={rules.length === 0}>
              <ShieldCheck className="mr-1.5 h-4 w-4" />
              {t("Kör kontraktstester och kvalitetsgrind", "Run contract tests and quality gate")}
            </Button>
          </CardContent>
        </Card>
        {latestRun && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <MiniMetric
                label={t("Resultat", "Result")}
                value={latestRun.gatePassed ? t("GODKÄND", "PASSED") : t("UNDERKÄND", "FAILED")}
              />
              <MiniMetric label={t("Godkända", "Passed")} value={latestRun.passed} />
              <MiniMetric label={t("Fel", "Failed")} value={latestRun.failed} />
              <MiniMetric label={t("Överhoppade", "Skipped")} value={latestRun.skipped} />
              <MiniMetric
                label={t("Fälttäckning", "Field coverage")}
                value={`${latestRun.fieldCoverage}% (${latestRun.coveredFields}/${latestRun.totalFields})`}
              />
            </div>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  {t("Senaste körning", "Latest run")}
                  <Badge variant={latestRun.gatePassed ? "secondary" : "destructive"}>
                    {latestRun.gatePassed ? t("Godkänd", "Passed") : t("Underkänd", "Failed")}
                  </Badge>
                </CardTitle>
                <CardDescription>
                  {latestRun.source} ·{" "}
                  {new Date(latestRun.createdAt).toLocaleString(
                    language === "sv" ? "sv-SE" : "en-US",
                  )}{" "}
                  · {latestRun.total} {t("kontroller", "checks")}
                </CardDescription>
              </CardHeader>
              <CardContent className="max-h-96 space-y-2 overflow-auto">
                {latestRun.results.map((result) => (
                  <div
                    key={`${latestRun.id}:${result.caseId}`}
                    className="flex flex-col gap-1 rounded-md border p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="font-mono text-xs">{result.fieldName}</div>
                      <div className="text-xs text-muted-foreground">{result.message}</div>
                    </div>
                    <Badge
                      variant={
                        result.status === "failed"
                          ? "destructive"
                          : result.status === "passed"
                            ? "secondary"
                            : "outline"
                      }
                    >
                      {result.status}
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </>
        )}
        {runHistory.length > 1 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("Körhistorik", "Run history")}</CardTitle>
              <CardDescription>
                {t(
                  "Senaste 25 körningar sparas lokalt i webbläsaren.",
                  "The latest 25 runs are stored locally in this browser.",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {runHistory.slice(1).map((run) => (
                <div
                  key={run.id}
                  className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm"
                >
                  <span>
                    {new Date(run.createdAt).toLocaleString(language === "sv" ? "sv-SE" : "en-US")}{" "}
                    · {run.passed}/{run.total} {t("godkända", "passed")} · {run.fieldCoverage}%
                  </span>
                  <Badge variant={run.gatePassed ? "secondary" : "destructive"}>
                    {run.gatePassed ? t("Godkänd", "Passed") : t("Underkänd", "Failed")}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </TabsContent>

      <TabsContent value="exports" className="space-y-4 pt-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t(
                "Exportera körbara tester och CI-underlag",
                "Export runnable tests and CI artifacts",
              )}
            </CardTitle>
            <CardDescription>
              {t(
                "Playwright-, Cypress- och Postman-exporter innehåller syntetiska payloads och assertions mot valfri endpoint. Gherkin kräver egna stegdefinitioner. Inga API-nycklar bäddas in.",
                "Playwright, Cypress, and Postman exports include synthetic payloads and assertions for your endpoint. Gherkin requires your own step definitions. No API keys are embedded.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="test-endpoint">{t("API-sökväg", "API path")}</Label>
                <Input
                  id="test-endpoint"
                  value={endpointPath}
                  onChange={(event) => setEndpointPath(event.target.value)}
                  placeholder="/api/validate"
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("Exportformat", "Export format")}</Label>
                <Select
                  value={selectedExport}
                  onValueChange={(value) => setSelectedExport(value as TestExportFormat)}
                >
                  <SelectTrigger aria-label={t("Exportformat", "Export format")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EXPORTS.map((format) => (
                      <SelectItem key={format.value} value={format.value}>
                        {format.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                onClick={exportSelected}
                disabled={
                  (caseCount === 0 &&
                    selectedExport !== "github-actions" &&
                    selectedExport !== "junit") ||
                  (selectedExport === "junit" && !latestRun)
                }
              >
                <Download className="mr-1.5 h-4 w-4" />
                {t("Ladda ned export", "Download export")}
              </Button>
              <span className="text-xs text-muted-foreground">
                {caseCount} {t("testfall tillgängliga", "test cases available")}
              </span>
            </div>
            <p className="rounded-md border border-warning/40 bg-warning/5 p-3 text-xs text-muted-foreground">
              {t(
                "Sätt TEST_BASE_URL i din testmiljö. Granska exporterad kod innan körning och lägg eventuella autentiseringsuppgifter i CI-secrets, aldrig i testfilen.",
                "Set TEST_BASE_URL in your test environment. Review exported code before running, and keep any credentials in CI secrets, never in the test file.",
              )}
            </p>
            {latestRun && selectedExport === "junit" && (
              <p className="text-xs text-muted-foreground">
                {t(
                  "JUnit-rapporten hör till senaste lokala schemakörning.",
                  "The JUnit report represents the latest local schema run.",
                )}
              </p>
            )}
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
