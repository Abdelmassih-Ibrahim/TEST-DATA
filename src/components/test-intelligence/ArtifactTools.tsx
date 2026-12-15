import { useEffect, useMemo, useState } from "react";
import { Download, Play, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createDefaultConfig } from "@/lib/generator/defaults";
import { generateDataset } from "@/lib/generator/engine";
import type { GeneratedDataset, GeneratorConfig } from "@/lib/generator/types";
import {
  analyzeDatasetQuality,
  analyzeTestCoverage,
  generateDateBoundaries,
  generateEdgeCases,
  generateNumericBoundaries,
} from "@/lib/test-intelligence/core";
import type { TestCase } from "@/lib/test-intelligence/core";
import {
  compareSnapshots,
  createDatasetSnapshot,
  createEnvironmentPackArchive,
  loadDatasetSnapshots,
  loadRecipes,
  saveDatasetSnapshots,
  saveRecipes,
  type DatasetSnapshot,
  type SnapshotDiff,
  type TestRecipe,
} from "@/lib/test-intelligence/artifacts";
import { Checkbox } from "@/components/ui/checkbox";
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
import { useWorkspace } from "@/lib/workspace-store";
import {
  createReportSnapshot,
  loadReportSnapshots,
  signReportSnapshot,
  type ReportSnapshot,
} from "@/lib/report-snapshots";

type Props = {
  language: "sv" | "en";
  config: GeneratorConfig;
  setConfig: (next: GeneratorConfig | ((previous: GeneratorConfig) => GeneratorConfig)) => void;
  dataset: GeneratedDataset | null;
  testCases: TestCase[];
  onTestCasesChange: (cases: TestCase[]) => boolean;
  runGenerate: (override?: GeneratorConfig) => GeneratedDataset;
};

function t(language: "sv" | "en", sv: string, en: string): string {
  return language === "sv" ? sv : en;
}

function createFieldCases(tables: GeneratedDataset["tables"], config: GeneratorConfig): TestCase[] {
  const generated: TestCase[] = [];
  for (const table of tables) {
    for (const column of table.columns) {
      generated.push(
        ...generateEdgeCases({
          fieldName: `${table.name}.${column.key}`,
          fieldType: column.type,
          required: column.required,
        }),
      );
      if (column.type === "number" || column.type === "currency") {
        generated.push(
          ...generateNumericBoundaries(`${table.name}.${column.key}`, config.numMin, config.numMax),
        );
      } else if (column.type === "date") {
        generated.push(
          ...generateDateBoundaries(
            `${table.name}.${column.key}`,
            config.dateStart,
            config.dateEnd,
          ),
        );
      }
    }
  }
  return generated.map((testCase, index) => ({
    ...testCase,
    id: `TI-${String(index + 1).padStart(5, "0")}`,
  }));
}

function downloadZip(bytes: Uint8Array, filename: string): void {
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function SummaryCard({ label, value }: { label: string; value: string | number }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-2xl">{value}</CardTitle>
      </CardHeader>
    </Card>
  );
}

function ArtifactTools({
  language,
  config,
  setConfig,
  dataset,
  testCases,
  onTestCasesChange,
  runGenerate,
}: Props) {
  const { activeProject } = useWorkspace();
  const [snapshots, setSnapshots] = useState<DatasetSnapshot[]>([]);
  const [recipes, setRecipes] = useState<TestRecipe[]>([]);
  const [snapshotName, setSnapshotName] = useState("");
  const [recipeName, setRecipeName] = useState("");
  const [artifactDescription, setArtifactDescription] = useState("");
  const [selectedSnapshot, setSelectedSnapshot] = useState("");
  const [diff, setDiff] = useState<SnapshotDiff | null>(null);
  const [editingRecipeId, setEditingRecipeId] = useState<string | null>(null);
  const [privacyConfirmed, setPrivacyConfirmed] = useState(false);
  const [packBusy, setPackBusy] = useState(false);
  const [reportSnapshots, setReportSnapshots] = useState<ReportSnapshot[]>([]);
  const [reportName, setReportName] = useState("");

  useEffect(() => {
    try {
      const savedSnapshots = loadDatasetSnapshots();
      const savedRecipes = loadRecipes();
      setSnapshots(savedSnapshots);
      setRecipes(savedRecipes);
      setReportSnapshots(loadReportSnapshots());
      setSelectedSnapshot(savedSnapshots[0]?.id ?? "");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t(language, "Kunde inte läsa sparade artefakter.", "Could not load saved artifacts."),
      );
    }
  }, [language]);

  const coverage = useMemo(
    () => (dataset ? analyzeTestCoverage(dataset.tables, testCases) : null),
    [dataset, testCases],
  );
  const quality = useMemo(
    () => (dataset ? analyzeDatasetQuality(dataset.tables) : null),
    [dataset],
  );

  const persistSnapshots = (next: DatasetSnapshot[]) => {
    try {
      saveDatasetSnapshots(next);
      setSnapshots(next);
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t(language, "Kunde inte spara ögonblicksbilden.", "Could not save the snapshot."),
      );
      return false;
    }
  };

  const persistRecipes = (next: TestRecipe[]) => {
    try {
      saveRecipes(next);
      setRecipes(next);
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t(language, "Kunde inte spara receptet.", "Could not save the recipe."),
      );
      return false;
    }
  };

  const captureSnapshot = async () => {
    if (!dataset) return;
    const name = snapshotName.trim();
    if (!name) {
      toast.error(t(language, "Ange ett namn för baslinjen.", "Enter a name for the baseline."));
      return;
    }
    try {
      const snapshot = await createDatasetSnapshot(name, dataset);
      const next = [snapshot, ...snapshots];
      if (persistSnapshots(next)) {
        setSelectedSnapshot(snapshot.id);
        setSnapshotName("");
        toast.success(
          t(
            language,
            "Baslinje sparad. Endast hashade radvärden lagras.",
            "Baseline saved. Only hashed row values are stored.",
          ),
        );
      }
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t(language, "Kunde inte skapa baslinjen.", "Could not create the baseline."),
      );
    }
  };

  const compareCurrent = async () => {
    const baseline = snapshots.find((item) => item.id === selectedSnapshot);
    if (!baseline || !dataset) return;
    try {
      const current = await createDatasetSnapshot("current", dataset);
      setDiff(compareSnapshots(baseline, current));
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t(language, "Jämförelsen misslyckades.", "Comparison failed."),
      );
    }
  };

  const removeSnapshot = (id: string) => {
    const next = snapshots.filter((snapshot) => snapshot.id !== id);
    if (persistSnapshots(next)) {
      if (selectedSnapshot === id) setSelectedSnapshot(next[0]?.id ?? "");
      setDiff(null);
    }
  };

  const saveRecipe = () => {
    if (!recipeName.trim()) {
      toast.error(t(language, "Ange ett namn på receptet.", "Enter a name for the recipe."));
      return;
    }
    const now = new Date().toISOString();
    const existing = recipes.find((recipe) => recipe.id === editingRecipeId);
    const recipe: TestRecipe = {
      id: existing?.id ?? `recipe_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name: recipeName.trim(),
      description: artifactDescription.trim(),
      config,
      cases: testCases,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    const next = existing
      ? recipes.map((item) => (item.id === recipe.id ? recipe : item))
      : [recipe, ...recipes];
    if (persistRecipes(next)) {
      setRecipeName("");
      setArtifactDescription("");
      setEditingRecipeId(null);
      toast.success(t(language, "Recept sparat lokalt.", "Recipe saved locally."));
    }
  };

  const editRecipe = (recipe: TestRecipe) => {
    if (!onTestCasesChange(recipe.cases)) return;
    setConfig(recipe.config);
    setEditingRecipeId(recipe.id);
    setRecipeName(recipe.name);
    setArtifactDescription(recipe.description);
  };

  const duplicateRecipe = (recipe: TestRecipe) => {
    if (!onTestCasesChange(recipe.cases)) return;
    setConfig(recipe.config);
    setEditingRecipeId(null);
    setRecipeName(`${recipe.name} (${t(language, "kopia", "copy")})`);
    setArtifactDescription(recipe.description);
  };

  const applyRecipe = (recipe: TestRecipe) => {
    if (!onTestCasesChange(recipe.cases)) return;
    setConfig(recipe.config);
    toast.success(
      t(
        language,
        "Receptets konfiguration och testfall har laddats.",
        "Recipe configuration and test cases loaded.",
      ),
    );
  };

  const generateFromRecipe = (recipe: TestRecipe) => {
    try {
      const deterministic = { ...recipe.config, randomization: "deterministic" as const };
      if (!onTestCasesChange(recipe.cases)) return;
      setConfig(deterministic);
      runGenerate(deterministic);
      toast.success(
        t(language, "Dataset genererat från receptet.", "Dataset generated from recipe."),
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t(language, "Kunde inte generera datasetet.", "Could not generate the dataset."),
      );
    }
  };

  const generateMissingCases = () => {
    if (!dataset || !coverage) return;
    const missingNames = new Set(
      coverage.fields
        .filter((field) => !field.covered)
        .map((field) => `${field.table}.${field.field}`),
    );
    const missingTables = dataset.tables
      .map((table) => ({
        ...table,
        columns: table.columns.filter((column) => missingNames.has(`${table.name}.${column.key}`)),
      }))
      .filter((table) => table.columns.length > 0);
    try {
      const generated = createFieldCases(missingTables, config);
      if (!onTestCasesChange([...testCases, ...generated])) return;
      toast.success(
        t(
          language,
          `Skapade testfall för ${missingNames.size} fält.`,
          `Generated test cases for ${missingNames.size} fields.`,
        ),
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t(language, "Kunde inte skapa täckningstester.", "Could not generate coverage tests."),
      );
    }
  };

  const generatePack = (name: string, packConfig: GeneratorConfig, useWorkspace: boolean) => {
    if (!privacyConfirmed) {
      toast.error(
        t(
          language,
          "Bekräfta först att paketet bara innehåller syntetiska data.",
          "Confirm that the pack contains synthetic data only.",
        ),
      );
      return;
    }
    setPackBusy(true);
    try {
      const generated = useWorkspace ? runGenerate(packConfig) : generateDataset(packConfig);
      if (useWorkspace) setConfig(packConfig);
      const allCases = [...testCases, ...createFieldCases(generated.tables, packConfig)].map(
        (testCase, index) => ({ ...testCase, id: `TI-${String(index + 1).padStart(5, "0")}` }),
      );
      const archive = createEnvironmentPackArchive(generated, allCases);
      downloadZip(archive, `dataforge-${name}-${packConfig.seed}.zip`);
      toast.success(
        t(language, "Miljöpaket har laddats ned som ZIP.", "Environment pack downloaded as ZIP."),
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t(language, "Kunde inte skapa miljöpaketet.", "Could not create the environment pack."),
      );
    } finally {
      setPackBusy(false);
    }
  };

  const quickPacks = useMemo(() => {
    const definitions: Array<{
      id: string;
      labelSv: string;
      labelEn: string;
      category: GeneratorConfig["category"];
    }> = [
      { id: "ecommerce", labelSv: "E-handel QA", labelEn: "E-commerce QA", category: "ecommerce" },
      { id: "crm", labelSv: "Svensk CRM", labelEn: "Swedish CRM", category: "personal" },
      {
        id: "banking",
        labelSv: "Banktransaktioner",
        labelEn: "Bank transactions",
        category: "financial",
      },
      { id: "hr", labelSv: "HR-anställda", labelEn: "HR employees", category: "hr" },
      { id: "api", labelSv: "API-regression", labelEn: "API regression", category: "api_events" },
      {
        id: "healthcare",
        labelSv: "Vårdadministration",
        labelEn: "Healthcare admin",
        category: "healthcare",
      },
      {
        id: "insurance",
        labelSv: "Försäkringsärenden",
        labelEn: "Insurance claims",
        category: "insurance",
      },
      {
        id: "logistics",
        labelSv: "Logistik och leveranser",
        labelEn: "Logistics and delivery",
        category: "logistics",
      },
      {
        id: "security",
        labelSv: "Säkerhetsrevision",
        labelEn: "Security audit",
        category: "security",
      },
      { id: "iot", labelSv: "IoT-telemetri", labelEn: "IoT telemetry", category: "iot" },
      {
        id: "saas",
        labelSv: "SaaS-prenumerationer",
        labelEn: "SaaS subscriptions",
        category: "saas",
      },
      { id: "support", labelSv: "Supportärenden", labelEn: "Support tickets", category: "support" },
    ];
    return definitions.map((definition, index) => {
      const base = createDefaultConfig(definition.category);
      return {
        id: definition.id,
        label: t(language, definition.labelSv, definition.labelEn),
        config: {
          ...base,
          count: definition.category === "api_events" || definition.category === "iot" ? 150 : 100,
          country: "SE" as const,
          language,
          randomization: "deterministic" as const,
          seed: 42001 + index,
          ...(definition.category === "ecommerce"
            ? { relational: { ...base.relational, enabled: true } }
            : {}),
        },
      };
    });
  }, [language]);

  return (
    <Tabs defaultValue="comparison" className="pt-4">
      <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-5">
        <TabsTrigger value="comparison">{t(language, "Jämförelse", "Comparison")}</TabsTrigger>
        <TabsTrigger value="coverage">{t(language, "Täckning", "Coverage")}</TabsTrigger>
        <TabsTrigger value="recipes">{t(language, "Recept", "Recipes")}</TabsTrigger>
        <TabsTrigger value="packs">{t(language, "Miljöpaket", "Environment packs")}</TabsTrigger>
        <TabsTrigger value="reports">
          {t(language, "Rapportögonblick", "Report snapshots")}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="comparison" className="space-y-4 pt-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t(language, "Dataset Comparison", "Dataset Comparison")}
            </CardTitle>
            <CardDescription>
              {t(
                language,
                "Spara en baslinje och jämför tabeller, schema och tillagda, borttagna eller ändrade rader.",
                "Save a baseline and compare tables, schema, and added, removed, or changed rows.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="snapshot-name">
                  {t(language, "Baslinjenamn", "Baseline name")}
                </Label>
                <Input
                  id="snapshot-name"
                  value={snapshotName}
                  onChange={(event) => setSnapshotName(event.target.value)}
                  placeholder={t(language, "Exempel: release 1.0", "Example: release 1.0")}
                />
              </div>
              <Button
                className="sm:mt-7"
                onClick={() => void captureSnapshot()}
                disabled={!dataset}
              >
                <Save className="mr-1.5 h-4 w-4" /> {t(language, "Spara baslinje", "Save baseline")}
              </Button>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="flex-1 space-y-1.5">
                <Label>
                  {t(language, "Jämför aktivt dataset mot", "Compare active dataset against")}
                </Label>
                <Select value={selectedSnapshot} onValueChange={setSelectedSnapshot}>
                  <SelectTrigger aria-label={t(language, "Baslinje", "Baseline")}>
                    <SelectValue placeholder={t(language, "Välj baslinje", "Choose baseline")} />
                  </SelectTrigger>
                  <SelectContent>
                    {snapshots.map((snapshot) => (
                      <SelectItem key={snapshot.id} value={snapshot.id}>
                        {snapshot.name} ·{" "}
                        {new Date(snapshot.createdAt).toLocaleDateString(
                          language === "sv" ? "sv-SE" : "en-US",
                        )}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                className="sm:mt-7"
                variant="outline"
                onClick={() => void compareCurrent()}
                disabled={!dataset || !selectedSnapshot}
              >
                {t(language, "Jämför nu", "Compare now")}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {t(
                language,
                "Baslinjer sparar endast SHA-256-hashar och kolumnschema lokalt, inte råa radvärden. Högst 10 baslinjer.",
                "Baselines store only SHA-256 hashes and column schemas locally, not raw row values. Up to 10 baselines.",
              )}
            </p>
            {snapshots.map((snapshot) => (
              <div
                key={snapshot.id}
                className="flex items-center justify-between rounded-md border p-2 text-sm"
              >
                <span>
                  {snapshot.name} ·{" "}
                  {snapshot.tables.reduce((sum, table) => sum + table.rows.length, 0)}{" "}
                  {t(language, "rader", "rows")}
                </span>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={t(language, "Ta bort baslinje", "Delete baseline")}
                  onClick={() => removeSnapshot(snapshot.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
        {diff && (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <SummaryCard
                label={t(language, "Nya rader", "Rows added")}
                value={diff.summary.rowsAdded}
              />
              <SummaryCard
                label={t(language, "Borttagna rader", "Rows removed")}
                value={diff.summary.rowsRemoved}
              />
              <SummaryCard
                label={t(language, "Ändrade rader", "Rows changed")}
                value={diff.summary.rowsChanged}
              />
              <SummaryCard
                label={t(language, "Schemaändringar", "Schema changes")}
                value={
                  diff.summary.columnsAdded +
                  diff.summary.columnsRemoved +
                  diff.summary.columnTypesChanged
                }
              />
            </div>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  {t(language, "Skillnader per tabell", "Differences by table")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {diff.tables.map((table) => (
                  <div key={table.name} className="rounded-md border p-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2 font-medium">
                      <span className="font-mono">{table.name}</span>
                      {table.added && <Badge>{t(language, "Ny tabell", "New table")}</Badge>}
                      {table.removed && (
                        <Badge variant="destructive">
                          {t(language, "Borttagen tabell", "Removed table")}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-muted-foreground">
                      +{table.rowsAdded} / −{table.rowsRemoved} / Δ{table.rowsChanged}{" "}
                      {t(language, "rader", "rows")}
                    </p>
                    {(table.addedColumns.length > 0 ||
                      table.removedColumns.length > 0 ||
                      table.changedColumnTypes.length > 0) && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t(language, "Tillagda kolumner", "Added columns")}:{" "}
                        {table.addedColumns.join(", ") || "—"} ·{" "}
                        {t(language, "Borttagna", "Removed")}:{" "}
                        {table.removedColumns.join(", ") || "—"} ·{" "}
                        {t(language, "Ändrade typer", "Type changes")}:{" "}
                        {table.changedColumnTypes
                          .map((change) => `${change.field}: ${change.before}→${change.after}`)
                          .join(", ") || "—"}
                      </p>
                    )}
                  </div>
                ))}
                {diff.tables.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    {t(language, "Inga skillnader hittades.", "No differences found.")}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </TabsContent>

      <TabsContent value="coverage" className="space-y-4 pt-4">
        {coverage ? (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <SummaryCard
                label={t(
                  language,
                  "Fälttäckning (inte kodtäckning)",
                  "Field coverage (not code coverage)",
                )}
                value={`${coverage.coveragePercent}%`}
              />
              <SummaryCard
                label={t(language, "Testade fält", "Covered fields")}
                value={`${coverage.coveredFields}/${coverage.totalFields}`}
              />
              <SummaryCard
                label={t(language, "Aktiva testfall", "Active test cases")}
                value={testCases.length}
              />
            </div>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  {t(language, "Coverage Assistant", "Coverage Assistant")}
                </CardTitle>
                <CardDescription>
                  {t(
                    language,
                    "Mäter endast datasetets fält som har testfall, inte kod- eller funktionsgrenar i applikationen.",
                    "Measures only dataset fields with test cases, not application code or feature-branch coverage.",
                  )}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button
                  onClick={generateMissingCases}
                  disabled={coverage.fields.every((field) => field.covered)}
                >
                  <Play className="mr-1.5 h-4 w-4" />{" "}
                  {t(
                    language,
                    "Skapa tester för otäckta fält",
                    "Generate tests for uncovered fields",
                  )}
                </Button>
                <div className="max-h-96 space-y-2 overflow-auto">
                  {coverage.fields.map((field) => (
                    <div
                      key={`${field.table}.${field.field}`}
                      className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm"
                    >
                      <div>
                        <span className="font-mono">
                          {field.table}.{field.field}
                        </span>
                        <span className="ml-2 text-muted-foreground">
                          {field.testCount} {t(language, "testfall", "cases")}
                        </span>
                      </div>
                      <Badge variant={field.covered ? "secondary" : "destructive"}>
                        {field.covered
                          ? t(language, "Täckt", "Covered")
                          : t(language, "Saknar test", "Missing tests")}
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </>
        ) : (
          <EmptyDataset language={language} />
        )}
      </TabsContent>

      <TabsContent value="recipes" className="space-y-4 pt-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t(language, "Reusable Test Recipes", "Reusable Test Recipes")}
            </CardTitle>
            <CardDescription>
              {t(
                language,
                "Spara generatorinställningar och testfall tillsammans, redigera dem och använd dem igen.",
                "Save generator settings and test cases together, edit them, and reuse them.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="recipe-name">{t(language, "Receptnamn", "Recipe name")}</Label>
              <Input
                id="recipe-name"
                value={recipeName}
                onChange={(event) => setRecipeName(event.target.value)}
                placeholder={t(
                  language,
                  "Exempel: checkout boundary suite",
                  "Example: checkout boundary suite",
                )}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="recipe-description">
                {t(language, "Beskrivning", "Description")}
              </Label>
              <Input
                id="recipe-description"
                value={artifactDescription}
                onChange={(event) => setArtifactDescription(event.target.value)}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
              <Button onClick={saveRecipe}>
                <Save className="mr-1.5 h-4 w-4" />{" "}
                {editingRecipeId
                  ? t(language, "Uppdatera recept", "Update recipe")
                  : t(language, "Spara recept", "Save recipe")}
              </Button>
              {editingRecipeId && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setEditingRecipeId(null);
                    setRecipeName("");
                    setArtifactDescription("");
                  }}
                >
                  {t(language, "Avbryt redigering", "Cancel edit")}
                </Button>
              )}
              <span className="text-xs text-muted-foreground">
                {t(
                  language,
                  `${testCases.length} testfall ingår`,
                  `${testCases.length} test cases included`,
                )}
              </span>
            </div>
          </CardContent>
        </Card>
        <p className="text-xs text-muted-foreground">
          {t(
            language,
            "Recept sparas lokalt i webbläsaren. De innehåller konfiguration och syntetiska testfall.",
            "Recipes are stored in this browser. They contain configuration and synthetic test cases.",
          )}
        </p>
        <div className="space-y-3">
          {recipes.map((recipe) => (
            <Card key={recipe.id}>
              <CardContent className="flex flex-col gap-3 p-4">
                <div>
                  <h3 className="font-medium">{recipe.name}</h3>
                  <p className="text-sm text-muted-foreground">
                    {recipe.description || recipe.config.category} · {recipe.cases.length}{" "}
                    {t(language, "testfall", "test cases")}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => applyRecipe(recipe)}>
                    {t(language, "Ladda recept", "Load recipe")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => generateFromRecipe(recipe)}>
                    <Play className="mr-1.5 h-3.5 w-3.5" />
                    {t(language, "Generera", "Generate")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => editRecipe(recipe)}>
                    {t(language, "Redigera", "Edit")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => duplicateRecipe(recipe)}>
                    {t(language, "Duplicera", "Duplicate")}
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={t(language, "Ta bort recept", "Delete recipe")}
                    onClick={() => persistRecipes(recipes.filter((item) => item.id !== recipe.id))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          {recipes.length === 0 && (
            <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
              {t(language, "Inga recept sparade ännu.", "No saved recipes yet.")}
            </p>
          )}
        </div>
      </TabsContent>

      <TabsContent value="packs" className="space-y-4 pt-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t(language, "One-click Environment Packs", "One-click Environment Packs")}
            </CardTitle>
            <CardDescription>
              {t(
                language,
                "Skapa ett reproducerbart ZIP med dataset, konfiguration, testfall, kvalitetsrapport och relationsrapport.",
                "Create a reproducible ZIP with dataset, configuration, test cases, quality report, and relationship report.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/5 p-3">
              <Checkbox
                id="pack-privacy-confirm"
                checked={privacyConfirmed}
                onCheckedChange={(checked) => setPrivacyConfirmed(checked === true)}
              />
              <Label htmlFor="pack-privacy-confirm" className="text-sm leading-5">
                {t(
                  language,
                  "Jag bekräftar att paketet bara innehåller syntetiska testdata och inga riktiga personuppgifter, autentiseringsuppgifter eller betalningsdata.",
                  "I confirm this pack contains synthetic test data only, with no real personal information, credentials, or payment data.",
                )}
              </Label>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {quickPacks.map((pack) => (
                <Card key={pack.id}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">{pack.label}</CardTitle>
                    <CardDescription>
                      {pack.config.count} {t(language, "poster", "records")} · seed{" "}
                      {pack.config.seed}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button
                      className="w-full"
                      onClick={() => generatePack(pack.id, pack.config, false)}
                      disabled={packBusy || !privacyConfirmed}
                    >
                      <Download className="mr-1.5 h-4 w-4" />
                      ZIP
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
            <Button
              variant="outline"
              onClick={() => dataset && generatePack("current", dataset.config, true)}
              disabled={!dataset || packBusy || !privacyConfirmed}
            >
              <Download className="mr-1.5 h-4 w-4" />{" "}
              {t(language, "Paketera aktivt dataset", "Pack active dataset")}
            </Button>
            <p className="text-xs text-muted-foreground">
              {t(
                language,
                "Paket innehåller en README med syntetisk datavarning. ZIP skapas lokalt och exporteras inte till någon server.",
                "The pack includes a synthetic-data README. The ZIP is created locally and is not uploaded to a server.",
              )}
            </p>
            {quality && (
              <p className="text-xs text-muted-foreground">
                {t(language, "Aktivt datasets kvalitetskontroll", "Active dataset quality check")}:{" "}
                {quality.score}/100
              </p>
            )}
          </CardContent>
        </Card>
      </TabsContent>
      <TabsContent value="reports" className="space-y-4 pt-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t(language, "Granskningsbara rapporter", "Auditable reports")}
            </CardTitle>
            <CardDescription>
              {t(
                language,
                "Skapa ett låst ögonblick av teststatus och markera det som granskat.",
                "Create an immutable project snapshot and mark it as reviewed.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <Input
                value={reportName}
                onChange={(event) => setReportName(event.target.value)}
                placeholder={t(language, "Rapportnamn", "Report name")}
              />
              <Button
                onClick={() => {
                  if (!reportName.trim()) return;
                  const report = createReportSnapshot({
                    name: reportName.trim(),
                    reportType: "release",
                    createdBy: "local-user",
                    projectId: activeProject.id,
                    environment: activeProject.environment,
                    data: {
                      testCases: testCases.length,
                      datasetRows: dataset?.validation.totalRows ?? 0,
                      qualityScore: quality?.score ?? 0,
                      coverage: coverage?.coveredFields ?? 0,
                    },
                  });
                  setReportSnapshots([report, ...loadReportSnapshots()]);
                  setReportName("");
                  toast.success(
                    t(language, "Rapportögonblick skapat.", "Report snapshot created."),
                  );
                }}
                disabled={!reportName.trim()}
              >
                <Save className="mr-1.5 h-4 w-4" />
                {t(language, "Skapa ögonblick", "Create snapshot")}
              </Button>
            </div>
            {reportSnapshots.map((report) => (
              <div
                key={report.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3 text-sm"
              >
                <div>
                  <div className="font-medium">{report.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {report.projectId} · {report.environment} ·{" "}
                    {new Date(report.createdAt).toLocaleString(
                      language === "sv" ? "sv-SE" : "en-US",
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={report.signed ? "secondary" : "outline"}>
                    {report.signed
                      ? t(language, "Granskad", "Reviewed")
                      : t(language, "Ej granskad", "Not reviewed")}
                  </Badge>
                  {!report.signed && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        signReportSnapshot(report.id);
                        setReportSnapshots(loadReportSnapshots());
                      }}
                    >
                      {t(language, "Markera som granskad", "Mark reviewed")}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const metrics = Object.entries(report.data)
                        .map(([key, value]) => `<tr><td>${key}</td><td>${String(value)}</td></tr>`)
                        .join("");
                      const html = `<!doctype html><html><head><meta charset="utf-8"><title>${report.name}</title><style>body{font-family:Arial,sans-serif;max-width:800px;margin:40px auto;color:#111}table{width:100%;border-collapse:collapse}td{border:1px solid #ddd;padding:8px}code{word-break:break-all}</style></head><body><h1>${report.name}</h1><p>Project: ${report.projectId}<br>Environment: ${report.environment}<br>Created: ${report.createdAt}<br>Status: ${report.signed ? "Reviewed" : "Not reviewed"}<br>Content hash: <code>${report.contentHash}</code></p><h2>Metrics</h2><table>${metrics}</table></body></html>`;
                      const url = URL.createObjectURL(
                        new Blob([html], { type: "text/html;charset=utf-8" }),
                      );
                      const anchor = document.createElement("a");
                      anchor.href = url;
                      anchor.download = `${report.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-report.html`;
                      document.body.appendChild(anchor);
                      anchor.click();
                      anchor.remove();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    <Download className="mr-1.5 h-3.5 w-3.5" />
                    HTML
                  </Button>
                </div>
              </div>
            ))}
            {reportSnapshots.length === 0 && (
              <p className="text-sm text-muted-foreground">
                {t(language, "Inga rapportögonblick ännu.", "No report snapshots yet.")}
              </p>
            )}
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}

function EmptyDataset({ language }: { language: "sv" | "en" }) {
  return (
    <Card>
      <CardContent className="py-10 text-center text-sm text-muted-foreground">
        {t(
          language,
          "Generera ett dataset först för att använda den här funktionen.",
          "Generate a dataset first to use this feature.",
        )}
      </CardContent>
    </Card>
  );
}

export default ArtifactTools;
