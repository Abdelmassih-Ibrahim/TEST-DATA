import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useRouterState } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Database,
  ListChecks,
  Workflow,
  Copy,
  Download,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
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
import WorkflowTools from "@/components/test-intelligence/WorkflowTools";
import ArtifactTools from "@/components/test-intelligence/ArtifactTools";
import AdvancedTestTools from "@/components/test-intelligence/AdvancedTestTools";
import TestManagementCenter from "@/components/test-intelligence/TestManagementCenter";
import QAReadinessTools from "@/components/test-intelligence/QAReadinessTools";
import { usePlanSummary } from "@/hooks/use-plan-summary";
import AIAdvisor from "@/components/test-intelligence/AIAdvisor";
import { DatasetSummary } from "@/components/DatasetSummary";
import {
  generateDateBoundaries,
  analyzeDatasetQuality,
  generateEdgeCases,
  generateLengthBoundaries,
  generateNumericBoundaries,
  serializeTestCases,
  validateRelationships,
  type DatasetQualityReport,
  type TestCase,
  type TestSeverity,
} from "@/lib/test-intelligence/core";
import { loadTestCases, saveTestCases } from "@/lib/test-intelligence/artifacts";
import type { FieldType } from "@/lib/generator/types";
import { useAppPrefs } from "@/lib/i18n";
import { useWorkspace } from "@/lib/workspace-store";

export const Route = createFileRoute("/test-intelligence")({
  head: () => ({
    meta: [
      { title: "Test Intelligence — DataForge" },
      {
        name: "description",
        content: "Generate edge cases, analyze boundaries, and validate synthetic QA datasets.",
      },
    ],
  }),
  component: TestIntelligencePage,
});

const FIELD_TYPES: Array<{ value: FieldType; label: string }> = [
  { value: "string", label: "Text" },
  { value: "number", label: "Number" },
  { value: "currency", label: "Currency" },
  { value: "date", label: "Date" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
  { value: "id", label: "ID" },
  { value: "boolean", label: "Boolean" },
  { value: "json", label: "JSON" },
];

function showValue(testCase: TestCase, language: "sv" | "en"): string {
  if (testCase.omitted) return language === "sv" ? "[fält utelämnat]" : "[field omitted]";
  if (testCase.value === null) return "null";
  return String(testCase.value);
}

function severityVariant(
  severity: TestSeverity,
): "default" | "secondary" | "destructive" | "outline" {
  if (severity === "critical" || severity === "high") return "destructive";
  if (severity === "medium") return "secondary";
  return "outline";
}

function downloadCases(cases: TestCase[], format: "csv" | "json") {
  const content = serializeTestCases(cases, format);
  const blob = new Blob([content], {
    type: format === "csv" ? "text/csv;charset=utf-8" : "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `dataforge-test-cases.${format}`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function TestCaseTable({ cases, language }: { cases: TestCase[]; language: "sv" | "en" }) {
  const t = (sv: string, en: string) => (language === "sv" ? sv : en);
  if (cases.length === 0) {
    return (
      <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
        {t("Generera testfall för att se dem här.", "Generate test cases to see them here.")}
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("ID", "ID")}</TableHead>
            <TableHead>{t("Fält", "Field")}</TableHead>
            <TableHead>{t("Värde", "Value")}</TableHead>
            <TableHead>{t("Kategori", "Category")}</TableHead>
            <TableHead>{t("Förväntan", "Expected")}</TableHead>
            <TableHead>{t("Risk", "Risk")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {cases.map((testCase) => (
            <TableRow key={testCase.id}>
              <TableCell className="font-mono text-xs">{testCase.id}</TableCell>
              <TableCell className="font-mono text-xs">{testCase.fieldName}</TableCell>
              <TableCell
                className="max-w-56 truncate font-mono text-xs"
                title={showValue(testCase, language)}
              >
                {showValue(testCase, language)}
              </TableCell>
              <TableCell>
                <div className="text-sm">{testCase.category}</div>
                <div className="max-w-64 text-xs text-muted-foreground">{testCase.description}</div>
              </TableCell>
              <TableCell>
                <Badge
                  variant={testCase.expectedValidation === "reject" ? "destructive" : "outline"}
                >
                  {testCase.expectedValidation === "accept"
                    ? t("Godkänn", "Accept")
                    : testCase.expectedValidation === "reject"
                      ? t("Avvisa", "Reject")
                      : t("Regelberoende", "Rule-dependent")}
                </Badge>
              </TableCell>
              <TableCell>
                <Badge variant={severityVariant(testCase.severity)}>{testCase.severity}</Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function qualityLabel(name: string, language: "sv" | "en") {
  const labels: Record<string, string> = {
    Completeness: "Fullständighet",
    Validity: "Giltighet",
    Uniqueness: "Unika rader",
    "Referential integrity": "Referensintegritet",
  };
  return language === "sv" ? (labels[name] ?? name) : name;
}

function QualitySummary({
  report,
  language,
}: {
  report: DatasetQualityReport;
  language: "sv" | "en";
}) {
  const t = (sv: string, en: string) => (language === "sv" ? sv : en);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>{t("Kvalitetspoäng", "Quality score")}</CardDescription>
            <CardTitle className="text-3xl">{report.score}/100</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {report.rowsChecked} {t("rader analyserade", "rows analyzed")}
          </CardContent>
        </Card>
        {report.dimensions.map((dimension) => (
          <Card key={dimension.name}>
            <CardHeader className="pb-2">
              <CardDescription>{qualityLabel(dimension.name, language)}</CardDescription>
              <CardTitle className="text-2xl">
                {dimension.score === null ? "—" : `${dimension.score}%`}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              {dimension.passed}/{dimension.checked} {t("kontroller godkända", "checks passed")}
            </CardContent>
          </Card>
        ))}
      </div>
      {report.issues.length > 0 ? (
        <div className="space-y-2">
          <h3 className="text-sm font-medium">
            {t("Identifierade problem", "Identified issues")} ({report.issues.length})
          </h3>
          <div className="max-h-80 space-y-2 overflow-y-auto">
            {report.issues.slice(0, 100).map((issue, index) => (
              <div
                key={`${issue.table}-${issue.rowIndex}-${issue.field}-${index}`}
                className="flex items-start gap-2 rounded-md border border-border p-3 text-sm"
              >
                <Badge variant={severityVariant(issue.severity)}>{issue.severity}</Badge>
                <div>
                  <div className="font-mono text-xs">
                    {issue.table}
                    {issue.field ? `.${issue.field}` : ""}
                  </div>
                  <p className="text-muted-foreground">{issue.message}</p>
                </div>
              </div>
            ))}
            {report.issues.length > 100 && (
              <p className="text-xs text-muted-foreground">
                {t("Visar de första 100 problemen.", "Showing the first 100 issues.")}
              </p>
            )}
          </div>
        </div>
      ) : (
        <p className="rounded-md border border-success/30 bg-success/5 p-3 text-sm">
          {t(
            "Inga kvalitetsproblem hittades i kontrollerna som kunde köras.",
            "No quality issues found in the checks that could be run.",
          )}
        </p>
      )}
    </div>
  );
}

function TestIntelligencePage() {
  const { lang, t } = useAppPrefs();
  const { config, setConfig, dataset, datasetStale, runGenerate, activeProject } = useWorkspace();
  const summary = usePlanSummary();
  const [activeArea, setActiveArea] = useState("test-data");
  const hash = useRouterState({ select: (state) => state.location.hash });
  const [fieldName, setFieldName] = useState("test_field");
  const [fieldType, setFieldType] = useState<FieldType>("string");
  const [isRequired, setIsRequired] = useState(true);
  const [isUnique, setIsUnique] = useState(false);
  const [minimum, setMinimum] = useState("1");
  const [maximum, setMaximum] = useState("100");
  const [maxLength, setMaxLength] = useState("64");
  const [boundaryType, setBoundaryType] = useState<"number" | "length" | "date">("number");
  const [dateStart, setDateStart] = useState(config.dateStart);
  const [dateEnd, setDateEnd] = useState(config.dateEnd);
  const [negativeCategory, setNegativeCategory] = useState("all");
  const [negativeSeverity, setNegativeSeverity] = useState("all");
  const [testCases, setTestCases] = useState<TestCase[]>([]);
  const [casesReady, setCasesReady] = useState(false);

  useEffect(() => {
    try {
      setTestCases(loadTestCases());
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : lang === "sv"
            ? "Kunde inte läsa sparade testfall."
            : "Could not load saved test cases.",
      );
    } finally {
      setCasesReady(true);
    }
  }, [lang]);

  const persistTestCases = (cases: TestCase[]): boolean => {
    try {
      saveTestCases(cases);
      setTestCases(cases);
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("Kunde inte spara testfallen.", "Could not save test cases."),
      );
      return false;
    }
  };

  const quality = useMemo(
    () => (dataset ? analyzeDatasetQuality(dataset.tables) : null),
    [dataset],
  );
  const relationships = useMemo(
    () => (dataset ? validateRelationships(dataset.tables) : null),
    [dataset],
  );
  const negativeCategories = useMemo(
    () =>
      Array.from(
        new Set(
          testCases
            .filter((testCase) => testCase.expectedValidation === "reject")
            .map((testCase) => testCase.category),
        ),
      ),
    [testCases],
  );
  const negativeCases = useMemo(
    () =>
      testCases.filter(
        (testCase) =>
          testCase.expectedValidation === "reject" &&
          (negativeCategory === "all" || testCase.category === negativeCategory) &&
          (negativeSeverity === "all" || testCase.severity === negativeSeverity),
      ),
    [testCases, negativeCategory, negativeSeverity],
  );

  const handleGenerateEdgeCases = () => {
    const min = minimum.trim() === "" ? undefined : Number(minimum);
    const max = maximum.trim() === "" ? undefined : Number(maximum);
    if (
      (min !== undefined && !Number.isFinite(min)) ||
      (max !== undefined && !Number.isFinite(max))
    ) {
      toast.error(t("Min- och maxvärden måste vara tal.", "Minimum and maximum must be numbers."));
      return;
    }
    try {
      const generated = generateEdgeCases({
        fieldName: fieldName.trim() || "test_field",
        fieldType,
        required: isRequired,
        unique: isUnique,
        ...(min !== undefined ? { min } : {}),
        ...(max !== undefined ? { max } : {}),
        maxLength: Number(maxLength),
      });
      if (!persistTestCases(generated)) return;
      toast.success(
        t(
          `Genererade ${generated.length} edge cases.`,
          `Generated ${generated.length} edge cases.`,
        ),
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("Kunde inte skapa testfallen.", "Could not generate test cases."),
      );
    }
  };

  const handleGenerateBoundaries = () => {
    try {
      if (boundaryType === "number" && (!minimum.trim() || !maximum.trim())) {
        throw new Error(t("Ange både minimum och maximum.", "Enter both a minimum and a maximum."));
      }
      const generated =
        boundaryType === "number"
          ? generateNumericBoundaries(
              fieldName.trim() || "test_field",
              Number(minimum),
              Number(maximum),
            )
          : boundaryType === "length"
            ? generateLengthBoundaries(fieldName.trim() || "test_field", Number(maxLength))
            : generateDateBoundaries(fieldName.trim() || "test_field", dateStart, dateEnd);
      if (!persistTestCases(generated)) return;
      toast.success(
        t(
          `Genererade ${generated.length} gränsvärdestester.`,
          `Generated ${generated.length} boundary tests.`,
        ),
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("Kontrollera gränsvärdena.", "Check the boundary values."),
      );
    }
  };

  const handleExport = (format: "csv" | "json") => {
    if (testCases.length === 0) return;
    try {
      downloadCases(testCases, format);
      toast.success(
        t(
          `Exporterade testfallen som ${format.toUpperCase()}.`,
          `Exported test cases as ${format.toUpperCase()}.`,
        ),
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("Exporten misslyckades.", "Export failed."),
      );
    }
  };

  const handleCopySeed = async () => {
    try {
      await navigator.clipboard.writeText(String(dataset?.config.seed ?? config.seed));
      toast.success(t("Seed kopierat.", "Seed copied."));
    } catch {
      toast.error(
        t("Kunde inte kopiera seed till urklipp.", "Could not copy the seed to the clipboard."),
      );
    }
  };

  const handleReproduce = () => {
    const sourceConfig = dataset?.config ?? config;
    const deterministicConfig = { ...sourceConfig, randomization: "deterministic" as const };
    setConfig(deterministicConfig);
    runGenerate(deterministicConfig);
    toast.success(
      t(
        "Datasetet återskapades deterministiskt med samma seed.",
        "Dataset regenerated deterministically with the same seed.",
      ),
    );
  };

  return (
    <div className="route-view space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1>Test Intelligence</h1>
          <p className="text-sm text-muted-foreground">
            {t(
              "Granska data, bygg testfall och följ resultaten i din testplan.",
              "Review data, create test cases and track results in your test plan.",
            )}
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/generate">
            <Database />
            {dataset
              ? t("Öppna generatorn", "Open generator")
              : t("Skapa dataset", "Create dataset")}
          </Link>
        </Button>
      </header>
      <Tabs value={activeArea} onValueChange={setActiveArea}>
        <TabsList
          aria-label={t("Testverktyg", "Test tools")}
          className="grid h-auto w-full grid-cols-2 gap-2 overflow-visible border-none sm:gap-3 md:grid-cols-4"
        >
          {[
            {
              value: "test-data",
              icon: Database,
              title: t("Testa data", "Test data"),
              detail: dataset
                ? t(`${dataset.validation.totalRows} rader`, `${dataset.validation.totalRows} rows`)
                : t("Inget dataset", "No dataset"),
            },
            {
              value: "create",
              icon: Workflow,
              title: t("Skapa testfall", "Create test cases"),
              detail: t(`${testCases.length} testvärden`, `${testCases.length} test values`),
            },
            {
              value: "manage",
              icon: ListChecks,
              title: t("Hantera tester", "Manage tests"),
              detail: summary
                ? summary.total === 1
                  ? t("1 aktivt testfall", "1 active case")
                  : t(`${summary.total} aktiva testfall`, `${summary.total} active cases`)
                : "—",
            },
            {
              value: "release",
              icon: ShieldCheck,
              title: t("Release & körning", "Release & runs"),
              detail: summary?.running
                ? t("Körning pågår", "In progress")
                : summary?.hasResults
                  ? t(
                      `Godkända ${summary.passed} av ${summary.total}`,
                      `${summary.passed} of ${summary.total} passed`,
                    )
                  : t("Inga resultat", "No results"),
            },
          ].map(({ value, icon: Icon, title, detail }) => (
            <TabsTrigger
              key={value}
              value={value}
              aria-label={title}
              className="flex h-full flex-col items-start justify-start gap-1 rounded-lg border border-border bg-card p-3 text-left whitespace-normal text-foreground data-[state=active]:border-primary/70 data-[state=active]:bg-primary/5 sm:p-4"
            >
              <Icon
                className={`mb-1.5 size-5 ${value === activeArea ? "text-primary" : "text-muted-foreground"}`}
              />
              <span className="text-[13px] font-semibold sm:text-[15px]">{title}</span>
              <span className="text-xs font-normal text-muted-foreground">{detail}</span>
            </TabsTrigger>
          ))}
        </TabsList>
        {summary === null && (
          <p role="alert" className="mt-4 text-sm text-warning">
            {t("Sparade testresultat kunde inte läsas.", "Saved test results could not be read.")}
          </p>
        )}
        <TabsContent value="test-data" className="pt-4">
          {dataset && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-4 py-3 text-sm">
              <span className="inline-flex min-w-0 items-center gap-2">
                <Database className="size-4 shrink-0 text-chart-2" />
                <span className="truncate font-mono text-xs">{dataset.config.tableName}</span>
              </span>
              {datasetStale && (
                <span className="text-xs text-warning">
                  {t("Visar senast genererade data.", "Showing the last generation.")}
                </span>
              )}
              <span className="font-mono text-xs text-muted-foreground">
                Seed {dataset.config.seed}
              </span>
            </div>
          )}
          <Tabs defaultValue={hash === "quality" && dataset ? "quality" : "edge-cases"}>
            <TabsList className="flex h-auto w-full flex-wrap gap-1 [&_button]:px-2.5 [&_button]:text-[13px]">
              <TabsTrigger value="edge-cases">{t("Avvikande värden", "Edge cases")}</TabsTrigger>
              <TabsTrigger value="boundaries">{t("Gränsvärden", "Boundaries")}</TabsTrigger>
              <TabsTrigger value="negative">{t("Negativa tester", "Negative tests")}</TabsTrigger>
              <TabsTrigger value="quality">{t("Datakvalitet", "Data quality")}</TabsTrigger>
              <TabsTrigger value="relations">{t("Relationer", "Relationships")}</TabsTrigger>
              <TabsTrigger value="seed">{t("Återskapa data", "Reproduce data")}</TabsTrigger>
            </TabsList>

            <TabsContent value="edge-cases" className="space-y-4 pt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    {t("Avvikande testvärden", "Edge test values")}
                  </CardTitle>
                  <CardDescription>
                    {t(
                      "Värdena är syntetiska. Förväntad validering markeras som regelberoende när inga fältregler har angetts.",
                      "Values are synthetic. Expected validation is marked rule-dependent when no field rules are provided.",
                    )}
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="ti-field">{t("Fältnamn", "Field name")}</Label>
                    <Input
                      id="ti-field"
                      value={fieldName}
                      onChange={(event) => setFieldName(event.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>{t("Datatyp", "Field type")}</Label>
                    <Select
                      value={fieldType}
                      onValueChange={(value) => setFieldType(value as FieldType)}
                    >
                      <SelectTrigger aria-label={t("Datatyp", "Field type")}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {FIELD_TYPES.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ti-max-length">
                      {t("Maximal textlängd", "Maximum text length")}
                    </Label>
                    <Input
                      id="ti-max-length"
                      type="number"
                      min={1}
                      max={10000}
                      value={maxLength}
                      onChange={(event) => setMaxLength(event.target.value)}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="ti-required"
                      checked={isRequired}
                      onCheckedChange={(checked) => setIsRequired(checked === true)}
                    />
                    <Label htmlFor="ti-required">{t("Obligatoriskt fält", "Required field")}</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="ti-unique"
                      checked={isUnique}
                      onCheckedChange={(checked) => setIsUnique(checked === true)}
                    />
                    <Label htmlFor="ti-unique">
                      {t("Värdet måste vara unikt", "Value must be unique")}
                    </Label>
                  </div>
                  <div className="flex items-end">
                    <Button onClick={handleGenerateEdgeCases} disabled={!casesReady}>
                      {t("Skapa avvikande testfall", "Generate edge test cases")}
                    </Button>
                  </div>
                </CardContent>
              </Card>
              <TestCaseActions cases={testCases} language={lang} onExport={handleExport} />
              <TestCaseTable cases={testCases} language={lang} />
            </TabsContent>

            <TabsContent value="boundaries" className="space-y-4 pt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    {t("Testa min- och maxvärden", "Test minimum and maximum values")}
                  </CardTitle>
                  <CardDescription>
                    {t(
                      "Testa precis innanför, på och utanför tillåtna gränser.",
                      "Test just inside, on, and outside the allowed boundaries.",
                    )}
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="ti-boundary-field">{t("Fältnamn", "Field name")}</Label>
                    <Input
                      id="ti-boundary-field"
                      value={fieldName}
                      onChange={(event) => setFieldName(event.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>{t("Analystyp", "Analysis type")}</Label>
                    <Select
                      value={boundaryType}
                      onValueChange={(value) =>
                        setBoundaryType(value as "number" | "length" | "date")
                      }
                    >
                      <SelectTrigger aria-label={t("Analystyp", "Analysis type")}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="number">
                          {t("Numeriskt intervall", "Numeric range")}
                        </SelectItem>
                        <SelectItem value="length">{t("Textlängd", "Text length")}</SelectItem>
                        <SelectItem value="date">{t("Datumintervall", "Date range")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {boundaryType === "number" ? (
                    <>
                      <div className="space-y-1.5">
                        <Label htmlFor="ti-min">{t("Minimum", "Minimum")}</Label>
                        <Input
                          id="ti-min"
                          type="number"
                          value={minimum}
                          onChange={(event) => setMinimum(event.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="ti-max">{t("Maximum", "Maximum")}</Label>
                        <Input
                          id="ti-max"
                          type="number"
                          value={maximum}
                          onChange={(event) => setMaximum(event.target.value)}
                        />
                      </div>
                    </>
                  ) : boundaryType === "length" ? (
                    <div className="space-y-1.5">
                      <Label htmlFor="ti-length">
                        {t("Maximal textlängd", "Maximum text length")}
                      </Label>
                      <Input
                        id="ti-length"
                        type="number"
                        min={1}
                        max={10000}
                        value={maxLength}
                        onChange={(event) => setMaxLength(event.target.value)}
                      />
                    </div>
                  ) : (
                    <>
                      <div className="space-y-1.5">
                        <Label htmlFor="ti-date-start">{t("Från och med", "Start date")}</Label>
                        <Input
                          id="ti-date-start"
                          type="date"
                          value={dateStart}
                          onChange={(event) => setDateStart(event.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="ti-date-end">{t("Till och med", "End date")}</Label>
                        <Input
                          id="ti-date-end"
                          type="date"
                          value={dateEnd}
                          onChange={(event) => setDateEnd(event.target.value)}
                        />
                      </div>
                    </>
                  )}
                  <Button
                    className="sm:col-span-2 lg:col-span-4 lg:w-fit"
                    onClick={handleGenerateBoundaries}
                    disabled={!casesReady}
                  >
                    {t("Skapa gränsvärdestester", "Generate boundary tests")}
                  </Button>
                </CardContent>
              </Card>
              <TestCaseActions cases={testCases} language={lang} onExport={handleExport} />
              <TestCaseTable cases={testCases} language={lang} />
            </TabsContent>

            <TabsContent value="negative" className="space-y-4 pt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    {t("Testa felaktiga och ogiltiga värden", "Test invalid and rejected values")}
                  </CardTitle>
                  <CardDescription>
                    {t(
                      "Visa testfall som förväntas avvisas. Skapa först avvikande testvärden ovan.",
                      "Show test cases expected to be rejected. Generate edge test values first.",
                    )}
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>{t("Testkategori", "Test category")}</Label>
                    <Select value={negativeCategory} onValueChange={setNegativeCategory}>
                      <SelectTrigger aria-label={t("Testkategori", "Test category")}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">
                          {t("Alla kategorier", "All categories")}
                        </SelectItem>
                        {negativeCategories.map((category) => (
                          <SelectItem key={category} value={category}>
                            {category}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>{t("Allvarlighetsgrad", "Severity")}</Label>
                    <Select value={negativeSeverity} onValueChange={setNegativeSeverity}>
                      <SelectTrigger aria-label={t("Allvarlighetsgrad", "Severity")}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{t("Alla nivåer", "All levels")}</SelectItem>
                        {(["low", "medium", "high", "critical"] as const).map((severity) => (
                          <SelectItem key={severity} value={severity}>
                            {severity}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>
              <TestCaseActions cases={negativeCases} language={lang} onExport={handleExport} />
              <TestCaseTable cases={negativeCases} language={lang} />
            </TabsContent>

            <TabsContent value="quality" className="pt-4">
              {quality ? (
                <div className="space-y-4">
                  {dataset && <DatasetSummary dataset={dataset} />}
                  <QualitySummary report={quality} language={lang} />
                </div>
              ) : (
                <DatasetEmptyState language={lang} />
              )}
            </TabsContent>

            <TabsContent value="relations" className="pt-4">
              {relationships ? (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      {t(
                        "Kontrollera kopplingar mellan data",
                        "Validate relationships between data",
                      )}
                    </CardTitle>
                    <CardDescription>
                      {relationships.relationsChecked > 0
                        ? t(
                            "Kontrollerar referenser som kan kopplas mellan datasetets tabeller.",
                            "Checks references that can be matched across dataset tables.",
                          )
                        : t(
                            "Det aktiva datasetet innehåller inga relationer mellan tabeller som kunde identifieras.",
                            "The active dataset has no cross-table relationships that could be identified.",
                          )}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <SummaryMetric
                        label={t("Relationer", "Relations")}
                        value={relationships.relationsChecked}
                      />
                      <SummaryMetric
                        label={t("Kontrollerade referenser", "References checked")}
                        value={relationships.referencesChecked}
                      />
                      <SummaryMetric
                        label={t("Godkända referenser", "Valid references")}
                        value={relationships.validReferences}
                      />
                    </div>
                    {relationships.issues.length > 0 ? (
                      <div className="space-y-2">
                        <h3 className="text-sm font-medium">
                          {t("Felaktiga relationer", "Invalid relationships")}
                        </h3>
                        {relationships.issues.slice(0, 100).map((issue, index) => (
                          <div
                            key={`${issue.table}-${issue.rowIndex}-${index}`}
                            className="rounded-md border border-destructive/30 p-3 text-sm"
                          >
                            <div className="font-mono text-xs">
                              {issue.table}[{(issue.rowIndex ?? 0) + 1}].{issue.field}
                            </div>
                            <p className="text-muted-foreground">{issue.message}</p>
                          </div>
                        ))}
                      </div>
                    ) : relationships.referencesChecked > 0 ? (
                      <p className="flex items-center gap-2 rounded-md border border-success/30 bg-success/5 p-3 text-sm">
                        <ShieldCheck className="h-4 w-4 text-success" />
                        {t(
                          "Alla identifierade referenser pekar på befintliga poster.",
                          "All detected references point to existing records.",
                        )}
                      </p>
                    ) : null}
                  </CardContent>
                </Card>
              ) : (
                <DatasetEmptyState language={lang} />
              )}
            </TabsContent>

            <TabsContent value="seed" className="pt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    {t("Återskapa samma testdata", "Reproduce the same test data")}
                  </CardTitle>
                  <CardDescription>
                    {t(
                      "Samma konfiguration och seed ger samma dataset i deterministiskt läge.",
                      "The same configuration and seed produce the same dataset in deterministic mode.",
                    )}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2 rounded-md bg-surface-subtle p-4">
                    <span className="text-sm text-muted-foreground">
                      {t("Aktuellt seed", "Current seed")}
                    </span>
                    <code className="font-mono text-lg font-semibold">
                      {dataset?.config.seed ?? config.seed}
                    </code>
                    <Button variant="outline" size="sm" onClick={() => void handleCopySeed()}>
                      <Copy className="mr-1.5 h-3.5 w-3.5" />
                      {t("Kopiera", "Copy")}
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={handleReproduce}>
                      <RotateCcw className="mr-1.5 h-4 w-4" />
                      {t("Återskapa deterministiskt", "Reproduce deterministically")}
                    </Button>
                    <Button variant="outline" asChild>
                      <Link to="/generate">{t("Öppna generatorn", "Open generator")}</Link>
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t(
                      "Spara seed och konfiguration tillsammans med buggrapporten för att kunna återskapa testdata.",
                      "Save the seed and configuration with the bug report to recreate the test data.",
                    )}
                  </p>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </TabsContent>

        <TabsContent value="create" className="pt-4">
          <Tabs defaultValue="workflows">
            <TabsList className="flex h-auto w-full flex-wrap gap-1">
              <TabsTrigger value="workflows">{t("Arbetsflöden", "Workflows")}</TabsTrigger>
              <TabsTrigger value="advanced">
                {t("Avancerade verktyg", "Advanced tools")}
              </TabsTrigger>
              <TabsTrigger value="artifacts">
                {t("Rapporter & artefakter", "Reports & artifacts")}
              </TabsTrigger>
              <TabsTrigger value="advisor">{t("AI-förslag", "AI suggestions")}</TabsTrigger>
            </TabsList>

            <TabsContent value="workflows">
              <WorkflowTools
                language={lang}
                config={config}
                dataset={dataset}
                runGenerate={runGenerate}
              />
            </TabsContent>

            <TabsContent value="advanced">
              <AdvancedTestTools
                language={lang}
                testCases={testCases}
                onTestCasesChange={persistTestCases}
              />
            </TabsContent>

            <TabsContent value="artifacts">
              <ArtifactTools
                language={lang}
                config={config}
                setConfig={setConfig}
                dataset={dataset}
                testCases={testCases}
                onTestCasesChange={persistTestCases}
                runGenerate={runGenerate}
              />
            </TabsContent>

            <TabsContent value="advisor" className="pt-4">
              <AIAdvisor language={lang} dataset={dataset} testCases={testCases} />
            </TabsContent>
          </Tabs>
        </TabsContent>

        <TabsContent value="manage" className="pt-4">
          <TestManagementCenter
            key={activeProject.id + activeProject.environment}
            language={lang}
          />
        </TabsContent>

        <TabsContent value="release" className="pt-4">
          {summary && (
            <QAReadinessTools
              language={lang}
              summary={summary}
              onManage={() => setActiveArea("manage")}
            />
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function TestCaseActions({
  cases,
  language,
  onExport,
}: {
  cases: TestCase[];
  language: "sv" | "en";
  onExport: (format: "csv" | "json") => void;
}) {
  const t = (sv: string, en: string) => (language === "sv" ? sv : en);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-muted-foreground">
        {cases.length} {t("testfall", "test cases")}
      </p>
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={cases.length === 0}
          onClick={() => onExport("csv")}
        >
          <Download className="mr-1.5 h-3.5 w-3.5" /> CSV
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={cases.length === 0}
          onClick={() => onExport("json")}
        >
          <Download className="mr-1.5 h-3.5 w-3.5" /> JSON
        </Button>
      </div>
    </div>
  );
}

function SummaryMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
    </div>
  );
}

function DatasetEmptyState({ language }: { language: "sv" | "en" }) {
  const t = (sv: string, en: string) => (language === "sv" ? sv : en);
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
        <p className="max-w-md text-sm text-muted-foreground">
          {t(
            "Generera ett dataset först för att analysera datakvalitet och relationer.",
            "Generate a dataset first to analyze quality and relationships.",
          )}
        </p>
        <Button asChild>
          <Link to="/generate">{t("Öppna generatorn", "Open generator")}</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
