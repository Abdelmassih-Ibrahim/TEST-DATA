import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Activity,
  CalendarDays,
  Plus,
  FlaskConical,
  ChartNoAxesColumn,
  LayoutDashboard,
  ArrowRight,
  ArrowUpRight,
  Archive,
  Bug,
  CheckCircle2,
  CircleDashed,
  ClipboardCheck,
  Database,
  Dices,
  FileCheck2,
  FolderKanban,
  Layers3,
  ShieldAlert,
  Sparkles,
  TestTube2,
  TriangleAlert,
} from "lucide-react";
import { TemplatePreview } from "@/components/TemplatePreview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { loadContractRunHistory, type ContractTestRun } from "@/lib/test-intelligence/advanced";
import {
  loadDatasetSnapshots,
  loadRecipes,
  type DatasetSnapshot,
  type TestRecipe,
} from "@/lib/test-intelligence/artifacts";
import {
  loadBugReports,
  loadScenarios,
  type BugReport,
  type TestScenario,
} from "@/lib/test-intelligence/workflows";
import { loadReportSnapshots, type ReportSnapshot } from "@/lib/report-snapshots";
import type { ChaosReport, GeneratedDataset } from "@/lib/generator/types";
import type { LocalProjectRecord, WorkspaceActivity } from "@/lib/workspace-store";

type DataStatus = "loading" | "ready" | "error";
type ActivityKind = "data" | "quality" | "defect" | "artifact" | "workspace";

export interface DashboardDataset {
  id: string;
  name: string;
  category: string;
  record_count: number;
  format: string | null;
  config: unknown;
  created_at: string;
  project_id?: string;
  chaos?: ChaosReport | undefined;
}

export interface DashboardConfiguration {
  id: string;
  name: string;
  category: string;
  favorite: boolean;
  config: unknown;
  updated_at: string;
}

interface DashboardSignals {
  contractRuns: ContractTestRun[];
  scenarios: TestScenario[];
  bugReports: BugReport[];
  datasetSnapshots: DatasetSnapshot[];
  recipes: TestRecipe[];
  reportSnapshots: ReportSnapshot[];
  errors: string[];
}

interface ActivityEvent {
  id: string;
  timestamp: string;
  kind: ActivityKind;
  title: string;
  detail: string;
  destination: "/datasets" | "/test-intelligence";
}

interface DailyActivity {
  date: string;
  data: number;
  tests: number;
  defects: number;
  artifacts: number;
  workspace: number;
}

interface CommandCenterDashboardProps {
  language: "sv" | "en";
  dataStatus: DataStatus;
  dataError?: string | undefined;
  datasets: DashboardDataset[];
  configurations: DashboardConfiguration[];
  projects: LocalProjectRecord[];
  activeProject: LocalProjectRecord;
  setActiveProject: (id: string) => void;
  activityLog: WorkspaceActivity[];
  currentDataset: GeneratedDataset | null;
  apiKeyCount?: number | undefined;
  onResumeConfig: (category: string, config: unknown) => void;
}

const DAY_COUNT = 14;

function isValidTimestamp(value: string): boolean {
  return Number.isFinite(Date.parse(value));
}

function dateKey(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleDateString("sv-SE") : "";
}

function activityForDay(events: ActivityEvent[], day: string): DailyActivity {
  const count = (kind: ActivityKind) =>
    events.filter((event) => dateKey(event.timestamp) === day && event.kind === kind).length;
  return {
    date: day,
    data: count("data"),
    tests: count("quality"),
    defects: count("defect"),
    artifacts: count("artifact"),
    workspace: count("workspace"),
  };
}

function localDayLabel(day: string, language: "sv" | "en", options?: Intl.DateTimeFormatOptions) {
  return new Date(`${day}T12:00:00`).toLocaleDateString(
    language === "sv" ? "sv-SE" : "en-US",
    options,
  );
}

function sortNewest<T>(items: T[], getDate: (item: T) => string): T[] {
  return [...items].sort((a, b) => Date.parse(getDate(b)) - Date.parse(getDate(a)));
}

function loadDashboardSignals(): DashboardSignals {
  const errors: string[] = [];
  const load = <T,>(label: string, reader: () => T[]): T[] => {
    try {
      return reader();
    } catch (error) {
      errors.push(`${label}: ${error instanceof Error ? error.message : "unknown storage error"}`);
      return [];
    }
  };

  return {
    contractRuns: load("Contract runs", loadContractRunHistory),
    scenarios: load("Test scenarios", loadScenarios),
    bugReports: load("Bug reports", loadBugReports),
    datasetSnapshots: load("Dataset snapshots", loadDatasetSnapshots),
    recipes: load("Test recipes", loadRecipes),
    reportSnapshots: load("Report snapshots", loadReportSnapshots),
    errors,
  };
}

function EventIcon({ kind }: { kind: ActivityKind }) {
  const className = "h-4 w-4";
  if (kind === "data") return <Database className={`${className} text-primary`} />;
  if (kind === "quality") return <TestTube2 className={`${className} text-chart-2`} />;
  if (kind === "defect") return <Bug className={`${className} text-warning`} />;
  if (kind === "artifact") return <FileCheck2 className={`${className} text-chart-3`} />;
  return <Activity className={`${className} text-muted-foreground`} />;
}

export function CommandCenterDashboard({
  language,
  dataStatus,
  dataError,
  datasets: allDatasets,
  configurations,
  projects,
  activeProject,
  setActiveProject,
  activityLog,
  currentDataset,
  apiKeyCount,
  onResumeConfig,
}: CommandCenterDashboardProps) {
  const datasets = useMemo(
    () => allDatasets.filter((item) => !item.project_id || item.project_id === activeProject.id),
    [allDatasets, activeProject.id],
  );
  const sv = language === "sv";
  const t = useCallback((swedish: string, english: string) => (sv ? swedish : english), [sv]);
  const [signals, setSignals] = useState<DashboardSignals | null>(null);
  const [showActivity, setShowActivity] = useState(false);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => setSignals(loadDashboardSignals());
    refresh();
    window.addEventListener("dataforge:qa-updated", refresh);
    window.addEventListener("dataforge:bugs-updated", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("dataforge:qa-updated", refresh);
      window.removeEventListener("dataforge:bugs-updated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const contractRuns = useMemo(() => signals?.contractRuns ?? [], [signals]);
  const scenarios = useMemo(() => signals?.scenarios ?? [], [signals]);
  const bugReports = useMemo(() => signals?.bugReports ?? [], [signals]);
  const recentContractRuns = useMemo(
    () => sortNewest(contractRuns, (run) => run.createdAt),
    [contractRuns],
  );
  const latestRun = recentContractRuns[0];
  const openDefects = bugReports.filter((item) => item.status !== "fixed");
  const totalRows = datasets.reduce((total, item) => total + item.record_count, 0);

  const events = useMemo(() => {
    if (!signals) return [];
    const collected: ActivityEvent[] = [];
    for (const item of datasets) {
      if (item.project_id && item.project_id !== activeProject.id) continue;
      if (!isValidTimestamp(item.created_at)) continue;
      collected.push({
        id: `dataset-${item.id}`,
        timestamp: item.created_at,
        kind: "data",
        title: item.name,
        detail: `${item.record_count.toLocaleString()} ${t("rader", "rows")} · ${item.format ?? "preview"}`,
        destination: "/datasets",
      });
    }
    for (const run of recentContractRuns) {
      if (!isValidTimestamp(run.createdAt)) continue;
      collected.push({
        id: `contract-${run.id}`,
        timestamp: run.createdAt,
        kind: "quality",
        title: t("Kontraktstestkörning", "Contract test run"),
        detail: `${run.passed} ${t("godkända", "passed")} · ${run.failed} ${t("fel", "failed")} · ${run.fieldCoverage}% ${t("fält", "fields")}`,
        destination: "/test-intelligence",
      });
    }
    for (const scenario of scenarios) {
      if (!isValidTimestamp(scenario.updatedAt)) continue;
      collected.push({
        id: `scenario-${scenario.id}`,
        timestamp: scenario.updatedAt,
        kind: "quality",
        title: scenario.title,
        detail: t(`Testscenario · ${scenario.status}`, `Test scenario · ${scenario.status}`),
        destination: "/test-intelligence",
      });
    }
    for (const report of bugReports) {
      if (!isValidTimestamp(report.updatedAt)) continue;
      collected.push({
        id: `bug-${report.id}`,
        timestamp: report.updatedAt,
        kind: "defect",
        title: report.title,
        detail: t(`Defekt · ${report.status}`, `Defect · ${report.status}`),
        destination: "/test-intelligence",
      });
    }
    for (const snapshot of signals.datasetSnapshots) {
      if (!isValidTimestamp(snapshot.createdAt)) continue;
      collected.push({
        id: `snapshot-${snapshot.id}`,
        timestamp: snapshot.createdAt,
        kind: "artifact",
        title: snapshot.name,
        detail: t("Jämförelseögonblicksbild", "Dataset comparison snapshot"),
        destination: "/test-intelligence",
      });
    }
    for (const recipe of signals.recipes) {
      if (!isValidTimestamp(recipe.updatedAt)) continue;
      collected.push({
        id: `recipe-${recipe.id}`,
        timestamp: recipe.updatedAt,
        kind: "artifact",
        title: recipe.name,
        detail: t("Testrecept", "Test recipe"),
        destination: "/test-intelligence",
      });
    }
    for (const report of signals.reportSnapshots) {
      if (!isValidTimestamp(report.createdAt)) continue;
      collected.push({
        id: `report-${report.id}`,
        timestamp: report.createdAt,
        kind: "artifact",
        title: report.name,
        detail: t(
          `${report.reportType}${report.signed ? " · signerad" : ""}`,
          `${report.reportType}${report.signed ? " · signed" : ""}`,
        ),
        destination: "/test-intelligence",
      });
    }
    for (const activity of activityLog) {
      if (
        activity.project_id !== activeProject.id ||
        activity.type === "dataset_generated" ||
        !isValidTimestamp(activity.created_at)
      )
        continue;
      collected.push({
        id: `workspace-${activity.id}`,
        timestamp: activity.created_at,
        kind: "workspace",
        title:
          activity.type === "config_saved"
            ? t("Konfiguration sparad", "Configuration saved")
            : activity.type === "project_created"
              ? t("Projekt skapat", "Project created")
              : t("Dataset uppdaterat", "Dataset updated"),
        detail: activity.detail,
        destination: activity.type === "config_saved" ? "/datasets" : "/test-intelligence",
      });
    }
    return sortNewest(collected, (item) => item.timestamp);
  }, [
    activeProject.id,
    activityLog,
    datasets,
    recentContractRuns,
    scenarios,
    bugReports,
    signals,
    t,
  ]);

  const today = dateKey(new Date());
  const dailyActivity = useMemo(() => {
    const days: string[] = [];
    for (let offset = DAY_COUNT - 1; offset >= 0; offset -= 1) {
      const date = new Date();
      date.setHours(12, 0, 0, 0);
      date.setDate(date.getDate() - offset);
      days.push(dateKey(date));
    }
    return days.map((day) => activityForDay(events, day));
  }, [events]);
  const latestActivityDay = events[0] ? dateKey(events[0].timestamp) : today;
  const focusedDay = selectedDay ?? latestActivityDay;
  const focusedEvents = events.filter((event) => dateKey(event.timestamp) === focusedDay);
  const maxDailyEvents = Math.max(
    1,
    ...dailyActivity.map(
      (item) => item.data + item.tests + item.defects + item.artifacts + item.workspace,
    ),
  );

  const recentDatasets = sortNewest(datasets, (item) => item.created_at).slice(0, 5);
  const recentArtifacts = signals
    ? sortNewest(
        [
          ...signals.datasetSnapshots.map((item) => ({
            id: `snapshot-${item.id}`,
            name: item.name,
            detail: t("Jämförelseögonblicksbild", "Dataset comparison snapshot"),
            updatedAt: item.createdAt,
          })),
          ...signals.recipes.map((item) => ({
            id: `recipe-${item.id}`,
            name: item.name,
            detail: t("Testrecept", "Test recipe"),
            updatedAt: item.updatedAt,
          })),
          ...signals.reportSnapshots.map((item) => ({
            id: `report-${item.id}`,
            name: item.name,
            detail: t(`${item.reportType} · rapport`, `${item.reportType} · report`),
            updatedAt: item.createdAt,
          })),
        ],
        (item) => item.updatedAt,
      ).slice(0, 5)
    : [];
  const recentProjects = sortNewest(projects, (item) => item.updated_at).slice(0, 4);

  const recommendation = currentDataset?.validation.warnings.length
    ? {
        eyebrow: t("Validering behöver granskas", "Validation needs review"),
        title: t("Granska datasetets varningar", "Review dataset warnings"),
        detail: t(
          `${currentDataset.validation.warnings.length} varningar på det aktiva datasetet.`,
          `${currentDataset.validation.warnings.length} warnings on the active dataset.`,
        ),
        to: "/generate" as const,
        icon: TriangleAlert,
      }
    : latestRun && !latestRun.gatePassed
      ? {
          eyebrow: t("Senaste kvalitetsgrind blockerar", "Latest quality gate is blocked"),
          title: t("Granska testresultaten", "Review test results"),
          detail: t(
            `${latestRun.failed} misslyckade · ${latestRun.fieldCoverage}% fälttäckning.`,
            `${latestRun.failed} failed · ${latestRun.fieldCoverage}% field coverage.`,
          ),
          to: "/test-intelligence" as const,
          icon: ShieldAlert,
        }
      : datasets.length === 0 && dataStatus === "ready"
        ? {
            eyebrow: t("Börja i dataflödet", "Start with the data workflow"),
            title: t("Skapa ditt första dataset", "Create your first dataset"),
            detail: t(
              "Välj en dataprofil och bygg ett syntetiskt dataset.",
              "Choose a data profile and build a synthetic dataset.",
            ),
            to: "/generate" as const,
            icon: Dices,
          }
        : !latestRun
          ? {
              eyebrow: t("Nästa steg i kvalitetssäkringen", "Next step in quality engineering"),
              title: t("Kör en kontraktsvalidering", "Run a contract validation"),
              detail: t(
                "Skapa verifierbara resultat från ett API- eller JSON Schema-kontrakt.",
                "Create verifiable results from an API or JSON Schema contract.",
              ),
              to: "/test-intelligence" as const,
              icon: ClipboardCheck,
            }
          : {
              eyebrow: t("Arbetsflödet är igång", "Your workflow is in motion"),
              title: t("Fortsätt till Test Intelligence", "Continue to Test Intelligence"),
              detail: t(
                "Granska körningar, scenarier och sparade QA-artefakter.",
                "Review runs, scenarios and saved QA artifacts.",
              ),
              to: "/test-intelligence" as const,
              icon: ArrowRight,
            };
  const RecommendationIcon = recommendation.icon;

  const metrics = [
    {
      label: t("Dataset", "Datasets"),
      value:
        dataStatus === "ready"
          ? datasets.length.toLocaleString()
          : dataStatus === "loading"
            ? "…"
            : "—",
      detail:
        dataStatus === "error"
          ? t("Kunde inte läsa datalistan", "Dataset list unavailable")
          : t("Sparade genereringar", "Saved generations"),
      icon: Database,
      accent: "text-primary",
    },
    {
      label: t("Syntetiska rader", "Synthetic rows"),
      value:
        dataStatus === "ready" ? totalRows.toLocaleString() : dataStatus === "loading" ? "…" : "—",
      detail: t("Summerat från datasetens historik", "Summed from dataset history"),
      icon: Layers3,
      accent: "text-chart-3",
    },
    {
      label: t("Kontraktstester", "Contract runs"),
      value: signals ? contractRuns.length.toLocaleString() : "…",
      detail: t("Sparade körningar i denna webbläsare", "Runs saved in this browser"),
      icon: TestTube2,
      accent: "text-chart-2",
    },
    {
      label: t("Aktiva defekter", "Open defects"),
      value: signals ? openDefects.length.toLocaleString() : "…",
      detail: t("Ej markerade som åtgärdade", "Not marked as fixed"),
      icon: Bug,
      accent: "text-warning",
    },
  ];

  const hasActivity =
    events.length > 0 || configurations.length > 0 || Boolean(apiKeyCount) || projects.length > 1;
  const activityVisible = showActivity && hasActivity;
  return (
    <div className="route-view space-y-4 sm:space-y-5">
      <header className="flex items-center justify-between gap-2">
        <h1>{t("Översikt", "Overview")}</h1>
        <div className="flex items-center gap-5">
          {signals && (
            <time
              dateTime={today}
              className={`items-center gap-2 text-[13px] text-muted-foreground ${hasActivity ? "hidden sm:flex" : "flex"}`}
            >
              <CalendarDays className="size-4" />
              {localDayLabel(today, language, { day: "numeric", month: "long", year: "numeric" })}
            </time>
          )}
          {hasActivity && (
            <Button variant="outline" size="sm" onClick={() => setShowActivity(!showActivity)}>
              {showActivity ? <LayoutDashboard /> : <ChartNoAxesColumn />}
              {showActivity
                ? t("Till startsidan", "Back to home")
                : t("Visa aktivitet", "View activity")}
            </Button>
          )}
        </div>
      </header>
      {dataError && (
        <div
          role="status"
          className="flex items-start gap-2 border border-warning/35 bg-warning/5 px-3 py-2.5 text-xs text-muted-foreground"
        >
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <span>
            {dataStatus === "error"
              ? t("Datalistan kunde inte hämtas.", "The dataset list could not be loaded.")
              : t(
                  "Visar senast hämtade data; uppdateringen misslyckades.",
                  "Showing the last loaded data; refresh failed.",
                )}{" "}
            {dataError}
          </span>
        </div>
      )}
      {signals?.errors.length ? (
        <div
          role="status"
          className="flex items-start gap-2 border border-warning/35 bg-warning/5 px-3 py-2.5 text-xs text-muted-foreground"
        >
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <span>
            {t(
              "Viss lokal QA-historik kunde inte läsas. Visade signaler kan vara ofullständiga.",
              "Some local QA history could not be read. Displayed signals may be incomplete.",
            )}{" "}
            {signals.errors.join(" · ")}
          </span>
        </div>
      ) : null}

      {!activityVisible ? (
        <div className="space-y-6 sm:space-y-7">
          <section className="forge-intro relative isolate overflow-hidden rounded-xl border">
            <div className="relative max-w-[34rem] px-4 py-5 sm:px-8 sm:py-8 xl:px-10 xl:py-9">
              <h2 className="text-[clamp(1.875rem,3.35vw,3rem)] font-bold leading-[1.12] tracking-[-0.048em]">
                {t("Skapa", "Generate")}{" "}
                <span className="text-signal">{t("testdata", "test data")}</span>
              </h2>
              <p className="mt-2 max-w-[26rem] text-sm leading-relaxed sm:mt-3 sm:text-base">
                {t(
                  "Skapa syntetiska data med 14 datatyper. Exportera till CSV, JSON, SQL eller Excel.",
                  "Create synthetic records from 14 data types. Export your results to CSV, JSON, SQL or Excel.",
                )}
              </p>
              <div className="mt-4 flex gap-2 sm:mt-6 sm:gap-3">
                <Button asChild className="h-11 px-5 [&_svg]:size-[18px]">
                  <Link to="/generate">
                    <Plus />
                    {t("Skapa dataset", "Create dataset")}
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="h-11 border-white/20 bg-white/5 px-4 font-medium text-white hover:border-white/40 hover:bg-white/10 hover:text-white"
                >
                  <Link to="/test-intelligence">
                    <FlaskConical />
                    {t("Testverktyg", "Test tools")}
                  </Link>
                </Button>
              </div>
            </div>
          </section>

          {recentDatasets.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold">{t("Senaste dataset", "Recent datasets")}</h2>
                <Link
                  to="/datasets"
                  className="inline-flex items-center gap-2 text-[13px] text-muted-foreground hover:text-foreground"
                >
                  {t("Visa alla", "View all")} <ArrowRight className="size-4" />
                </Link>
              </div>
              <div className="divide-y overflow-hidden rounded-lg border bg-card">
                {recentDatasets.slice(0, 3).map((item) => (
                  <button
                    key={item.id}
                    className="flex w-full items-center gap-3 px-4 py-4 text-left text-sm hover:bg-accent sm:px-5"
                    onClick={() => onResumeConfig(item.category, item.config)}
                  >
                    <Database className="size-[18px] shrink-0 text-chart-2" />
                    <span className="min-w-0 flex-1 truncate font-medium">{item.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {item.record_count.toLocaleString(language)} {t("rader", "rows")}
                    </span>
                    <span className="hidden w-40 text-center text-xs text-muted-foreground sm:block">
                      {new Date(item.created_at).toLocaleString(language, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </span>
                    <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" />
                  </button>
                ))}
              </div>
            </section>
          )}
          <TemplatePreview />
        </div>
      ) : (
        <>
          <section
            aria-label={t("Arbetsytans kvalitetsindikatorer", "Workspace quality indicators")}
            className="grid grid-cols-2 rounded-lg border border-border/80 bg-card sm:grid-cols-4"
          >
            {metrics.map((metric, index) => {
              const Icon = metric.icon;
              return (
                <div
                  key={metric.label}
                  className={`group relative min-w-0 p-4 transition-colors hover:bg-accent/35 sm:p-5 ${index > 0 ? "border-l border-border/70" : ""} ${index >= 2 ? "border-t border-border/70 sm:border-t-0" : ""}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground sm:text-[11px]">
                      {metric.label}
                    </span>
                    <Icon className={`h-4 w-4 shrink-0 ${metric.accent}`} />
                  </div>
                  <div className="mt-3 font-display text-2xl font-semibold tabular-nums sm:text-3xl">
                    {metric.value}
                  </div>
                  <div className="mt-1 truncate text-[11px] text-muted-foreground">
                    {metric.detail}
                  </div>
                </div>
              );
            })}
          </section>

          <section className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,0.75fr)]">
            <Card className="overflow-hidden border-border/80">
              <CardHeader className="flex flex-row items-start justify-between gap-3 border-b border-border/70 px-4 py-4 sm:px-5">
                <div>
                  <div className="mb-1 flex items-center gap-2">
                    <Activity className="h-4 w-4 text-primary" />
                    <CardTitle className="font-display text-base">
                      {t("Aktivitet", "Activity")}
                    </CardTitle>
                  </div>
                  <CardDescription className="text-xs">
                    {t(
                      "Faktisk aktivitet de senaste 14 dagarna.",
                      "Recorded activity over the last 14 days.",
                    )}
                  </CardDescription>
                </div>
                <Badge variant="outline" className="shrink-0">
                  {t("Live från arbetsytan", "Workspace activity")}
                </Badge>
              </CardHeader>
              <CardContent className="px-4 pb-4 pt-4 sm:px-5">
                {!signals ? (
                  <div className="space-y-3">
                    <Skeleton className="h-28 w-full" />
                    <Skeleton className="h-4 w-2/3" />
                  </div>
                ) : (
                  <>
                    <div
                      role="group"
                      aria-label={t(
                        "Välj dag i aktivitetsgrafen",
                        "Select a day in the activity graph",
                      )}
                      className="grid grid-cols-14 items-end gap-1 border-b border-border/70 pb-2"
                    >
                      {dailyActivity.map((day) => {
                        const total =
                          day.data + day.tests + day.defects + day.artifacts + day.workspace;
                        const chartHeight = total ? Math.max(8, (total / maxDailyEvents) * 78) : 2;
                        const isSelected = focusedDay === day.date;
                        const segments = [
                          { key: "data", value: day.data, color: "bg-primary" },
                          { key: "tests", value: day.tests, color: "bg-chart-2" },
                          { key: "defects", value: day.defects, color: "bg-warning" },
                          { key: "artifacts", value: day.artifacts, color: "bg-chart-3" },
                          {
                            key: "workspace",
                            value: day.workspace,
                            color: "bg-muted-foreground/55",
                          },
                        ];
                        return (
                          <button
                            key={day.date}
                            type="button"
                            aria-pressed={isSelected}
                            aria-label={`${localDayLabel(day.date, language, { weekday: "long", month: "short", day: "numeric" })}: ${total} ${t("händelser", "events")}`}
                            title={`${localDayLabel(day.date, language, { weekday: "long", month: "short", day: "numeric" })} · ${total} ${t("händelser", "events")}`}
                            onClick={() => setSelectedDay(day.date)}
                            className={`group/day flex h-28 min-w-0 flex-col items-center justify-end gap-1 rounded-sm px-0.5 pb-1 transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isSelected ? "bg-accent/45" : ""}`}
                          >
                            <div
                              className="flex w-full max-w-5 flex-col justify-end overflow-hidden"
                              style={{ height: `${chartHeight}px` }}
                            >
                              {segments.map((segment) =>
                                segment.value > 0 ? (
                                  <span
                                    key={segment.key}
                                    className={`min-h-[2px] w-full ${segment.color} transition-[height] duration-300`}
                                    style={{ height: `${(segment.value / total) * chartHeight}px` }}
                                  />
                                ) : null,
                              )}
                            </div>
                            <span
                              className={`font-mono text-[11px] tabular-nums ${isSelected ? "text-foreground" : "text-muted-foreground"}`}
                            >
                              {day.date.slice(8)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5">
                      {[
                        ["bg-primary", t("Data", "Data")],
                        ["bg-chart-2", t("Test", "Tests")],
                        ["bg-warning", t("Defekter", "Defects")],
                        ["bg-chart-3", t("Artefakter", "Artifacts")],
                        ["bg-muted-foreground/55", t("Arbetsyta", "Workspace")],
                      ].map(([color, label]) => (
                        <span
                          key={label}
                          className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground"
                        >
                          <span className={`h-1.5 w-1.5 ${color}`} />
                          {label}
                        </span>
                      ))}
                      <span className="ml-auto font-mono text-[11px] text-muted-foreground">
                        {localDayLabel(dailyActivity[0]?.date ?? today, language, {
                          day: "numeric",
                          month: "short",
                        })}
                        {" — "}
                        {localDayLabel(today, language, { day: "numeric", month: "short" })}
                      </span>
                    </div>
                    <div className="mt-4 border-t border-border/70 pt-3">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] uppercase tracking-[0.13em] text-muted-foreground">
                          {localDayLabel(focusedDay, language, {
                            weekday: "long",
                            month: "long",
                            day: "numeric",
                          })}
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {focusedEvents.length} {t("händelser", "events")}
                        </span>
                      </div>
                      {focusedEvents.length ? (
                        <div className="grid gap-2 sm:grid-cols-2">
                          {focusedEvents.slice(0, 4).map((event) => (
                            <Link
                              key={event.id}
                              to={event.destination}
                              className="flex min-w-0 items-center gap-2 border border-border/65 bg-surface-subtle/55 px-2.5 py-2 transition-colors hover:border-primary/35 hover:bg-accent/50"
                            >
                              <EventIcon kind={event.kind} />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-xs font-medium">
                                  {event.title}
                                </span>
                                <span className="block truncate text-[11px] text-muted-foreground">
                                  {event.detail}
                                </span>
                              </span>
                              <ArrowUpRight className="h-3 w-3 shrink-0 text-muted-foreground" />
                            </Link>
                          ))}
                        </div>
                      ) : (
                        <p className="py-2 text-xs text-muted-foreground">
                          {t(
                            "Ingen registrerad aktivitet den här dagen. Välj en annan dag i grafen.",
                            "No recorded activity on this day. Select another day in the graph.",
                          )}
                        </p>
                      )}
                      {events.length === 0 && (
                        <p className="mt-2 border-l-2 border-signal/60 pl-2.5 text-[11px] text-muted-foreground">
                          {t(
                            "Aktivitet visas när dataset, testkörningar eller QA-artefakter skapas.",
                            "Activity appears when datasets, test runs or QA artifacts are created.",
                          )}
                        </p>
                      )}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            <Card className="relative overflow-hidden border-primary/20">
              <div className="pointer-events-none absolute right-0 top-0 h-32 w-32 bg-primary/5 [clip-path:polygon(25%_0,100%_0,100%_75%)]" />
              <CardHeader className="relative pb-3">
                <div className="mb-1 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.15em] text-muted-foreground">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  {recommendation.eyebrow}
                </div>
                <CardTitle className="font-display text-xl leading-tight">
                  {recommendation.title}
                </CardTitle>
                <CardDescription className="max-w-sm text-xs leading-5">
                  {recommendation.detail}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="border-y border-border/70 py-3">
                  {currentDataset ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-2 text-xs">
                          {currentDataset.validation.syntheticVerified ? (
                            <CheckCircle2 className="h-4 w-4 text-success" />
                          ) : (
                            <TriangleAlert className="h-4 w-4 text-warning" />
                          )}
                          {t("Aktivt dataset", "Active dataset")}
                        </span>
                        <Badge
                          variant={
                            currentDataset.validation.syntheticVerified ? "secondary" : "outline"
                          }
                        >
                          {currentDataset.validation.syntheticVerified
                            ? t("Syntetiskt verifierat", "Synthetic verified")
                            : t("Behöver granskas", "Review required")}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
                        <div className="border border-border/60 px-2 py-1.5">
                          <span className="block text-muted-foreground">{t("Rader", "Rows")}</span>
                          <span className="mt-0.5 block text-sm text-foreground">
                            {currentDataset.validation.totalRows.toLocaleString()}
                          </span>
                        </div>
                        <div className="border border-border/60 px-2 py-1.5">
                          <span className="block text-muted-foreground">
                            {t("Nullceller", "Null cells")}
                          </span>
                          <span className="mt-0.5 block text-sm text-foreground">
                            {currentDataset.validation.nullCells.toLocaleString()}
                          </span>
                        </div>
                        <div className="border border-border/60 px-2 py-1.5">
                          <span className="block text-muted-foreground">
                            {t("Dubbletter", "Duplicates")}
                          </span>
                          <span className="mt-0.5 block text-sm text-foreground">
                            {currentDataset.validation.duplicateRows.toLocaleString()}
                          </span>
                        </div>
                      </div>
                      {currentDataset.validation.warnings.length > 0 && (
                        <p className="text-[11px] text-warning">
                          {currentDataset.validation.warnings.slice(0, 2).join(" · ")}
                        </p>
                      )}
                    </div>
                  ) : latestRun ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-2 text-xs">
                          {latestRun.gatePassed ? (
                            <CheckCircle2 className="h-4 w-4 text-success" />
                          ) : (
                            <TriangleAlert className="h-4 w-4 text-warning" />
                          )}
                          {t("Senaste kontraktstest", "Latest contract run")}
                        </span>
                        <Badge variant={latestRun.gatePassed ? "secondary" : "outline"}>
                          {latestRun.gatePassed ? t("Godkänd", "Passed") : t("Granska", "Review")}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
                        <div className="border border-border/60 px-2 py-1.5">
                          <span className="block text-muted-foreground">
                            {t("Godkända", "Passed")}
                          </span>
                          <span className="mt-0.5 block text-sm text-success">
                            {latestRun.passed}
                          </span>
                        </div>
                        <div className="border border-border/60 px-2 py-1.5">
                          <span className="block text-muted-foreground">
                            {t("Misslyckade", "Failed")}
                          </span>
                          <span className="mt-0.5 block text-sm text-warning">
                            {latestRun.failed}
                          </span>
                        </div>
                        <div className="border border-border/60 px-2 py-1.5">
                          <span className="block text-muted-foreground">
                            {t("Fälttäckning", "Field coverage")}
                          </span>
                          <span className="mt-0.5 block text-sm text-foreground">
                            {latestRun.fieldCoverage}%
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <CircleDashed className="h-4 w-4 shrink-0" />
                      {t(
                        "Valideringsresultat är inte tillgängligt ännu.",
                        "Validation results are not available yet.",
                      )}
                    </div>
                  )}
                </div>
                <Button asChild className="w-full justify-between">
                  <Link to={recommendation.to}>
                    <span className="inline-flex items-center gap-2">
                      <RecommendationIcon className="h-4 w-4" />
                      {t("Fortsätt arbetsflödet", "Continue workflow")}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </section>

          <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(280px,0.85fr)]">
            <Card className="overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border/70 px-4 py-3.5">
                <div className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-primary" />
                  <CardTitle className="font-display text-sm">
                    {t("Senaste dataset", "Recent datasets")}
                  </CardTitle>
                </div>
                <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-[11px]">
                  <Link to="/datasets">
                    {t("Alla", "All")} <ArrowRight />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-1.5 p-3">
                {dataStatus === "loading" ? (
                  <div className="space-y-2 p-2">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : recentDatasets.length ? (
                  recentDatasets.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onResumeConfig(item.category, item.config)}
                      className="group flex w-full items-center gap-2.5 border border-transparent px-2.5 py-2 text-left transition-colors hover:border-border hover:bg-accent/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-primary/10 text-primary">
                        <Database className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium">{item.name}</span>
                        <span className="block truncate font-mono text-[11px] text-muted-foreground">
                          {item.record_count.toLocaleString()} {t("rader", "rows")} ·{" "}
                          {item.format ?? "preview"}
                          {item.chaos?.enabled.length
                            ? ` · ${t("Chaos", "Chaos")} ${item.chaos.intensity}%`
                            : ""}
                        </span>
                      </span>
                      <span className="hidden text-[11px] text-muted-foreground sm:block">
                        {new Date(item.created_at).toLocaleDateString(sv ? "sv-SE" : "en-US")}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                    </button>
                  ))
                ) : (
                  <div className="px-2 py-5">
                    <div className="font-display text-sm">
                      {t("Inga dataset ännu", "No datasets yet")}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {dataStatus === "error"
                        ? t("Datasetlistan är otillgänglig.", "Dataset history is unavailable.")
                        : t(
                            "Dina senaste genereringar visas här.",
                            "Your recent generations will appear here.",
                          )}
                    </p>
                    {dataStatus === "ready" && (
                      <Button asChild variant="link" size="sm" className="mt-2 h-auto p-0">
                        <Link to="/generate">
                          {t("Skapa första datasetet", "Create the first dataset")}
                        </Link>
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border/70 px-4 py-3.5">
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4 text-chart-2" />
                  <CardTitle className="font-display text-sm">
                    {t("QA-aktivitet", "Testing activity")}
                  </CardTitle>
                </div>
                <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-[11px]">
                  <Link to="/test-intelligence">
                    {t("Testverktyg", "Test tools")} <ArrowRight />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-1.5 p-3">
                {!signals ? (
                  <div className="space-y-2 p-2">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : (
                  events
                    .filter((item) => item.kind === "quality" || item.kind === "defect")
                    .slice(0, 5)
                    .map((item) => (
                      <Link
                        key={item.id}
                        to={item.destination}
                        className="flex items-center gap-2.5 border border-transparent px-2.5 py-2 transition-colors hover:border-border hover:bg-accent/45"
                      >
                        <EventIcon kind={item.kind} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-medium">{item.title}</span>
                          <span className="block truncate text-[11px] text-muted-foreground">
                            {item.detail}
                          </span>
                        </span>
                        <span className="hidden font-mono text-[11px] text-muted-foreground sm:block">
                          {new Date(item.timestamp).toLocaleDateString(sv ? "sv-SE" : "en-US")}
                        </span>
                      </Link>
                    ))
                )}
                {signals &&
                  events.filter((item) => item.kind === "quality" || item.kind === "defect")
                    .length === 0 && (
                    <div className="px-2 py-5">
                      <div className="font-display text-sm">
                        {t("Inga QA-händelser ännu", "No QA activity yet")}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t(
                          "Testkörningar, scenarier och defekter visas när de sparas.",
                          "Runs, scenarios and defects will appear when saved.",
                        )}
                      </p>
                      <Button asChild variant="link" size="sm" className="mt-2 h-auto p-0">
                        <Link to="/test-intelligence">
                          {t("Öppna testverktyg", "Open testing tools")}
                        </Link>
                      </Button>
                    </div>
                  )}
              </CardContent>
            </Card>

            <Card className="overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border/70 px-4 py-3.5">
                <div className="flex items-center gap-2">
                  <Archive className="h-4 w-4 text-chart-3" />
                  <CardTitle className="font-display text-sm">
                    {t("QA-artefakter", "QA artifacts")}
                  </CardTitle>
                </div>
                <Badge variant="outline">{signals ? recentArtifacts.length : "…"}</Badge>
              </CardHeader>
              <CardContent className="space-y-1.5 p-3">
                {!signals ? (
                  <div className="space-y-2 p-2">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : recentArtifacts.length ? (
                  recentArtifacts.map((item) => (
                    <Link
                      key={item.id}
                      to="/test-intelligence"
                      className="flex items-center gap-2.5 border border-transparent px-2.5 py-2 transition-colors hover:border-border hover:bg-accent/45"
                    >
                      <FileCheck2 className="h-4 w-4 shrink-0 text-chart-3" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium">{item.name}</span>
                        <span className="block truncate text-[11px] text-muted-foreground">
                          {item.detail}
                        </span>
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    </Link>
                  ))
                ) : (
                  <div className="px-2 py-5">
                    <div className="font-display text-sm">
                      {t("Inga sparade artefakter", "No saved artifacts")}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {t(
                        "Jämförelser, testrecept och signerade rapporter visas här.",
                        "Snapshots, recipes and signed reports will appear here.",
                      )}
                    </p>
                    <Button asChild variant="link" size="sm" className="mt-2 h-auto p-0">
                      <Link to="/test-intelligence">
                        {t("Utforska artefakter", "Explore artifacts")}
                      </Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </section>

          <section className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
            <Card className="overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-border/70 px-4 py-4 sm:px-5">
                <div>
                  <div className="mb-1 flex items-center gap-2">
                    <FolderKanban className="h-4 w-4 text-primary" />
                    <CardTitle className="font-display text-sm">
                      {t("Projektaktivitet", "Project activity")}
                    </CardTitle>
                  </div>
                  <CardDescription className="text-xs">
                    {t(
                      "Byt arbetskontext direkt från översikten.",
                      "Switch project context without leaving the dashboard.",
                    )}
                  </CardDescription>
                </div>
                <Badge variant="secondary">
                  {projects.length} {t("projekt", "projects")}
                </Badge>
              </CardHeader>
              <CardContent className="grid gap-2 p-3 sm:grid-cols-2 sm:p-4">
                {recentProjects.map((project) => {
                  const isActive = project.id === activeProject.id;
                  return (
                    <button
                      key={project.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setActiveProject(project.id)}
                      className={`flex min-w-0 items-center gap-3 border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isActive ? "border-primary/45 bg-primary/5" : "border-border/70 hover:border-primary/30 hover:bg-accent/35"}`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center ${isActive ? "bg-primary text-primary-foreground" : "bg-surface-subtle text-muted-foreground"}`}
                      >
                        <FolderKanban className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold">{project.name}</span>
                        <span className="mt-0.5 block truncate font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                          {project.environment} ·{" "}
                          {project.status === "archived"
                            ? t("arkiverat", "archived")
                            : t("aktivt", "active")}
                        </span>
                      </span>
                      {isActive ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                      ) : (
                        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                      )}
                    </button>
                  );
                })}
                {recentProjects.length === 0 && (
                  <div className="px-2 py-5 text-xs text-muted-foreground">
                    {t(
                      "Inga projekt finns i den här webbläsaren.",
                      "No projects are stored in this browser.",
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="overflow-hidden">
              <CardHeader className="border-b border-border/70 px-4 py-4 sm:px-5">
                <div className="mb-1 flex items-center gap-2">
                  <Activity className="h-4 w-4 text-primary" />
                  <CardTitle className="font-display text-sm">
                    {t("Användning & kapacitet", "Usage & capacity")}
                  </CardTitle>
                </div>
                <CardDescription className="text-xs">
                  {t(
                    "Summerat från tillgänglig data, utan uppskattningar.",
                    "Summarized from available records, with no estimates.",
                  )}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 p-4 sm:px-5">
                <div className="grid grid-cols-2 gap-2">
                  <div className="border border-border/70 p-3">
                    <span className="block text-[11px] text-muted-foreground">
                      {t("Sparade konfigurationer", "Saved configurations")}
                    </span>
                    <span className="mt-1 block font-display text-xl font-semibold tabular-nums">
                      {dataStatus === "ready"
                        ? configurations.length
                        : dataStatus === "loading"
                          ? "…"
                          : "—"}
                    </span>
                  </div>
                  <div className="border border-border/70 p-3">
                    <span className="block text-[11px] text-muted-foreground">
                      {t("Testfall", "Test cases")}
                    </span>
                    <span className="mt-1 block font-display text-xl font-semibold tabular-nums">
                      {signals ? scenarios.length.toLocaleString() : "…"}
                    </span>
                  </div>
                  <div className="border border-border/70 p-3">
                    <span className="block text-[11px] text-muted-foreground">
                      {t("Sparade testkörningar", "Saved test runs")}
                    </span>
                    <span className="mt-1 block font-display text-xl font-semibold tabular-nums">
                      {signals ? contractRuns.length.toLocaleString() : "…"}
                    </span>
                  </div>
                  <div className="border border-border/70 p-3">
                    <span className="block text-[11px] text-muted-foreground">
                      {t("Aktiva API-nycklar", "Active API keys")}
                    </span>
                    <span className="mt-1 block font-display text-xl font-semibold tabular-nums">
                      {apiKeyCount === undefined ? "—" : apiKeyCount.toLocaleString()}
                    </span>
                  </div>
                </div>
                {apiKeyCount === undefined && (
                  <p className="text-[11px] text-muted-foreground">
                    {t(
                      "API-nyckelstatistik kräver inloggat molnkonto.",
                      "API key usage requires a signed-in cloud account.",
                    )}
                  </p>
                )}
                <div className="flex items-center justify-between border-t border-border/70 pt-3 text-xs">
                  <span className="text-muted-foreground">
                    {t("Rader i datasetshistoriken", "Rows in dataset history")}
                  </span>
                  <span className="font-mono font-medium tabular-nums">
                    {dataStatus === "ready" ? totalRows.toLocaleString() : "—"}
                  </span>
                </div>
              </CardContent>
            </Card>
          </section>
        </>
      )}
    </div>
  );
}
