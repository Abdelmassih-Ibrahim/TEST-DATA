import { planStorageKey } from "@/lib/test-intelligence/plan-summary";
import { useEffect, useMemo, useState } from "react";
import type { ChangeEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  Copy,
  Download,
  FileUp,
  Link2,
  MessageSquare,
  Pencil,
  Play,
  Plus,
  Search,
  TestTube2,
  Upload,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useWorkspace } from "@/lib/workspace-store";
import {
  loadApiFixtures,
  loadBugReports,
  saveBugReports,
  type BugReport,
} from "@/lib/test-intelligence/workflows";

type Status =
  "draft" | "ready" | "untested" | "passed" | "failed" | "blocked" | "skipped" | "deprecated";
type RunStatus = Exclude<Status, "draft" | "ready" | "deprecated">;
type Priority = "low" | "medium" | "high" | "critical";
type Requirement = { id: string; title: string; description: string; source: string };
type Suite = { id: string; name: string; description: string };
type Plan = {
  id: string;
  name: string;
  description: string;
  suiteIds: string[];
  createdAt: string;
};
type Evidence = {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  dataUrl: string;
  addedAt: string;
};
type Comment = { id: string; author: string; text: string; createdAt: string };
type ManagedCase = {
  id: string;
  planId: string;
  suiteId: string;
  title: string;
  description: string;
  priority: Priority;
  preconditions: string;
  steps: string[];
  stepStatuses: RunStatus[];
  testData: string;
  expected: string;
  actualResult: string;
  fieldName: string;
  status: Status;
  assignee: string;
  tags: string[];
  environment: string;
  datasetId: string;
  seed: number | null;
  requirementIds: string[];
  bugIds: string[];
  failureNote: string;
  evidence: Evidence[];
  comments: Comment[];
};
type RunResult = {
  caseId: string;
  status: RunStatus;
  stepStatuses: RunStatus[];
  failureNote: string;
  actualResult: string;
  completedAt: string;
  executionKind: "manual" | "local-validation" | "automated";
};
type DatasetSnapshot = {
  datasetId: string;
  configSignature: string;
  fields: Array<{ table: string; field: string; type: string; required: boolean }>;
};
type TestRun = {
  id: string;
  planId: string;
  suiteIds: string[];
  datasetId: string;
  name: string;
  projectId: string;
  projectName: string;
  environment: string;
  status: "running" | "completed";
  createdAt: string;
  completedAt?: string;
  results: RunResult[];
  evidence: Evidence[];
  datasetSnapshot?: DatasetSnapshot;
};
type QAState = {
  plans: Plan[];
  suites: Suite[];
  requirements: Requirement[];
  cases: ManagedCase[];
  runs: TestRun[];
  activePlanId: string;
};

const LEGACY_KEY = "dataforge:test-management";
const MAX_FILE_BYTES = 1_500_000;
const EMPTY: QAState = {
  plans: [],
  suites: [],
  requirements: [],
  cases: [],
  runs: [],
  activePlanId: "",
};
const statusLabels: Record<Status, [string, string]> = {
  draft: ["Utkast", "Draft"],
  ready: ["Klar", "Ready"],
  skipped: ["Överhoppad", "Skipped"],
  deprecated: ["Utgången", "Deprecated"],
  untested: ["Ej körd", "Untested"],
  passed: ["Godkänd", "Passed"],
  failed: ["Misslyckad", "Failed"],
  blocked: ["Blockerad", "Blocked"],
};

function makeId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
function csvCell(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}
function safeLoadBugReports(): BugReport[] {
  try {
    return loadBugReports();
  } catch {
    return [];
  }
}
function parseRequirements(
  text: string,
  fileName: string,
): Array<{ id: string; title: string; description: string }> {
  if (/\.json$/i.test(fileName) || /^\s*(\[|\{)/.test(text)) {
    const parsed: unknown = JSON.parse(text);
    const list = Array.isArray(parsed)
      ? parsed
      : (parsed as { requirements?: unknown }).requirements;
    if (!Array.isArray(list)) throw new Error("JSON must contain an array or a requirements array");
    return list
      .map((item, index) => {
        const value = item as Record<string, unknown>;
        return {
          id: String(value["id"] ?? value["key"] ?? `REQ-${index + 1}`),
          title: String(value["title"] ?? value["name"] ?? "").trim(),
          description: String(value["description"] ?? ""),
        };
      })
      .filter((item) => item.title);
  }
  const rows = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((line) => line.trim());
  if (!rows.length) return [];
  const parseRow = (row: string) => {
    const cells: string[] = [];
    let value = "";
    let quoted = false;
    for (let index = 0; index < row.length; index += 1) {
      const char = row[index];
      if (char === '"' && quoted && row[index + 1] === '"') {
        value += '"';
        index += 1;
      } else if (char === '"') quoted = !quoted;
      else if (char === "," && !quoted) {
        cells.push(value);
        value = "";
      } else value += char;
    }
    cells.push(value);
    return cells;
  };
  const header = parseRow(rows[0]!).map((cell) => cell.trim().toLowerCase());
  const hasHeader = header.some((cell) =>
    ["id", "key", "title", "name", "description"].includes(cell),
  );
  const dataRows = hasHeader ? rows.slice(1) : rows;
  const columns = hasHeader ? header : ["id", "title", "description"];
  return dataRows
    .map((row, index) => {
      const cells = parseRow(row);
      const get = (...names: string[]) => {
        const column = columns.findIndex((item) => names.includes(item));
        return column < 0 ? "" : (cells[column] ?? "").trim();
      };
      return {
        id: get("id", "key") || `REQ-${index + 1}`,
        title: get("title", "name") || cells[0]?.trim() || "",
        description: get("description"),
      };
    })
    .filter((item) => item.title);
}

export default function TestManagementCenter({ language }: { language: "sv" | "en" }) {
  const sv = language === "sv";
  const t = (swedish: string, english: string) => (sv ? swedish : english);
  const { activeProject, localDatasets, dataset, config, updateDatasetLifecycle } = useWorkspace();
  const storageKey = planStorageKey(activeProject.id, activeProject.environment);
  const [state, setState] = useState<QAState>(EMPTY);
  const [hydratedKey, setHydratedKey] = useState("");
  const [activeSuiteId, setActiveSuiteId] = useState("");
  const emptyCaseForm = {
    caseTitle: "",
    caseDescription: "",
    preconditions: "",
    steps: "",
    testData: "",
    expected: "",
    actualResult: "",
    assignee: "",
    priority: "medium" as Priority,
    tags: "",
    fieldName: "",
    datasetId: "",
    seed: "",
  };
  const [form, setForm] = useState({
    planName: "",
    planDescription: "",
    suiteName: "",
    suiteDescription: "",
    ...emptyCaseForm,
  });
  const [editingCaseId, setEditingCaseId] = useState("");
  const [editingPlanId, setEditingPlanId] = useState("");
  const [editingSuiteId, setEditingSuiteId] = useState("");
  const [runSuiteIds, setRunSuiteIds] = useState<string[]>([]);
  const [runDatasetId, setRunDatasetId] = useState("");
  const [executionKind, setExecutionKind] = useState<RunResult["executionKind"]>("manual");
  const [bugReports, setBugReports] = useState<BugReport[]>([]);
  const [requirementInput, setRequirementInput] = useState({ id: "", title: "", description: "" });
  const [search, setSearch] = useState("");
  const [author, setAuthor] = useState("");
  const [runName, setRunName] = useState("");
  const [changedRequirementId, setChangedRequirementId] = useState("");
  const [changedDatasetId, setChangedDatasetId] = useState("");
  const [planDescriptionDraft, setPlanDescriptionDraft] = useState("");

  useEffect(() => {
    setAuthor(window.localStorage.getItem("dataforge:qa-author") ?? "");
    setBugReports(safeLoadBugReports());
    let restored = EMPTY;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<QAState>;
        restored = {
          ...EMPTY,
          ...parsed,
          cases: (parsed.cases ?? []).map((item) => ({
            ...item,
            fieldName: item.fieldName ?? "",
            stepStatuses: item.stepStatuses ?? item.steps.map(() => "untested" as RunStatus),
            testData: item.testData ?? "",
            actualResult: item.actualResult ?? "",
            tags: item.tags ?? [],
            environment: item.environment ?? activeProject.environment,
            datasetId: item.datasetId ?? "",
            seed: item.seed ?? null,
            requirementIds: item.requirementIds ?? [],
            bugIds: item.bugIds ?? [],
            evidence: item.evidence ?? [],
            comments: item.comments ?? [],
          })),
          runs: (parsed.runs ?? []).map((run) => ({
            ...run,
            suiteIds: run.suiteIds ?? [],
            datasetId: run.datasetId ?? "",
            status: run.status ?? "completed",
            evidence: run.evidence ?? [],
            results: run.results.map((result) => ({
              ...result,
              actualResult: result.actualResult ?? "",
              executionKind: result.executionKind ?? "manual",
            })),
          })),
        };
      } else if (
        activeProject.id === "local-default-project" &&
        window.localStorage.getItem(LEGACY_KEY)
      ) {
        const old = JSON.parse(window.localStorage.getItem(LEGACY_KEY)!) as {
          plan?: string;
          suites?: string[];
          cases?: Array<Record<string, unknown>>;
          runs?: Array<Record<string, unknown>>;
        };
        const suiteRecords: Suite[] = (old.suites?.length ? old.suites : ["Default suite"]).map(
          (name) => ({ id: name, name, description: "" }),
        );
        const plan: Plan = {
          id: makeId("PLAN"),
          name: old.plan || "Regression plan",
          description: "",
          suiteIds: suiteRecords.map((item) => item.id),
          createdAt: new Date().toISOString(),
        };
        restored = {
          ...EMPTY,
          plans: [plan],
          suites: suiteRecords,
          activePlanId: plan.id,
          cases: (old.cases ?? []).map((item, index) => ({
            id: String(item["id"] ?? `TC-${index + 1}`),
            planId: plan.id,
            suiteId: String(item["suite"] ?? suiteRecords[0]!.id),
            title: String(item["title"] ?? "Legacy test case"),
            description: "",
            priority: (item["priority"] as Priority) ?? "medium",
            preconditions: String(item["preconditions"] ?? ""),
            steps: Array.isArray(item["steps"]) ? item["steps"].map(String) : [],
            stepStatuses: Array.isArray(item["stepStatuses"])
              ? (item["stepStatuses"] as RunStatus[])
              : Array.isArray(item["stepStatus"])
                ? (item["stepStatus"] as RunStatus[])
                : Array.isArray(item["steps"])
                  ? item["steps"].map(() => "untested" as RunStatus)
                  : [],
            testData: "",
            fieldName: "",
            expected: String(item["expected"] ?? ""),
            actualResult: "",
            status: (item["status"] as Status) ?? "untested",
            assignee: String(item["assignee"] ?? ""),
            tags: [],
            environment: activeProject.environment,
            datasetId: "",
            seed: null,
            requirementIds: [],
            bugIds: [],
            failureNote: "",
            evidence: Array.isArray(item["evidence"]) ? (item["evidence"] as Evidence[]) : [],
            comments: Array.isArray(item["comments"]) ? (item["comments"] as Comment[]) : [],
          })),
          runs: [],
        };
      }
    } catch {
      restored = EMPTY;
    }
    setState(restored);
    setActiveSuiteId(
      restored.plans.find((item) => item.id === restored.activePlanId)?.suiteIds[0] ?? "",
    );
    setHydratedKey(storageKey);
  }, [storageKey, activeProject.id, activeProject.environment]);

  useEffect(() => {
    const refresh = () => setBugReports(safeLoadBugReports());
    window.addEventListener("dataforge:bugs-updated", refresh);
    return () => window.removeEventListener("dataforge:bugs-updated", refresh);
  }, []);

  const persist = (next: QAState) => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
      setState(next);
      window.dispatchEvent(new Event("dataforge:qa-updated"));
    } catch {
      toast.error(
        t(
          "Lagringen är full. Ta bort stora bilagor eller exportera data.",
          "Storage is full. Remove large attachments or export your data.",
        ),
      );
    }
  };

  const activePlan = state.plans.find((plan) => plan.id === state.activePlanId);
  const activeSuite = state.suites.find((suiteItem) => suiteItem.id === activeSuiteId);
  const selectedRunDataset = localDatasets.find((item) => item.id === runDatasetId);
  const apiFixtureCount = (() => {
    try {
      return loadApiFixtures().length;
    } catch {
      return 0;
    }
  })();
  const selectedRunCases = state.cases.filter(
    (item) =>
      item.planId === state.activePlanId &&
      (runSuiteIds.length ? runSuiteIds.includes(item.suiteId) : item.suiteId === activeSuiteId) &&
      item.status !== "draft" &&
      item.status !== "deprecated",
  );
  const preflightChecks = [
    {
      label: t("Testfall finns i vald svit", "Cases exist in selected suites"),
      ok: selectedRunCases.length > 0,
    },
    {
      label: t("Projektmiljö vald", "Project environment selected"),
      ok: Boolean(activeProject.environment),
    },
    {
      label: t("Datasetkopplingar för testfall uppfyllda", "Case dataset links are satisfied"),
      ok: selectedRunCases.every((item) => !item.datasetId || item.datasetId === runDatasetId),
    },
    {
      label: t("Valt dataset är validerat", "Selected dataset is validated"),
      ok:
        !runDatasetId ||
        ["validated", "assigned", "used"].includes(selectedRunDataset?.lifecycle ?? "generated"),
    },
    {
      label: t("API-fixture finns när datasetet kräver det", "API fixture exists when required"),
      ok: selectedRunDataset?.category !== "api_events" || apiFixtureCount > 0,
    },
  ];
  const allPlanCases = state.cases.filter((item) => item.planId === state.activePlanId);
  const planCases = useMemo(
    () =>
      state.cases.filter(
        (item) =>
          item.planId === state.activePlanId && (!activeSuiteId || item.suiteId === activeSuiteId),
      ),
    [state.cases, state.activePlanId, activeSuiteId],
  );
  const visibleCases = planCases.filter((item) =>
    `${item.title} ${item.id} ${item.description} ${item.assignee} ${item.fieldName} ${item.tags.join(" ")} ${item.priority} ${item.status}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const counts = planCases.reduce(
    (result, item) => {
      if (item.status in result) result[item.status as keyof typeof result] += 1;
      return result;
    },
    {
      draft: 0,
      ready: 0,
      untested: 0,
      passed: 0,
      failed: 0,
      blocked: 0,
      skipped: 0,
      deprecated: 0,
    },
  );
  const stepCount = planCases.flatMap((item) => item.steps).length;
  const doneSteps = planCases.reduce(
    (sum, item) => sum + item.stepStatuses.filter((status) => status !== "untested").length,
    0,
  );
  const coverage = planCases.length
    ? Math.round(
        (planCases.filter((item) => !["untested", "draft", "deprecated"].includes(item.status))
          .length /
          planCases.length) *
          100,
      )
    : 0;
  const datasetFields =
    dataset?.tables.flatMap((table) =>
      table.columns.map((column) => ({ table: table.name, ...column })),
    ) ?? [];
  const coverageSuggestions = datasetFields.flatMap((field) => {
    const linkedCases = allPlanCases.filter(
      (item) => item.fieldName.toLowerCase() === field.key.toLowerCase(),
    );
    const suggestions: Array<{
      key: string;
      field: string;
      title: string;
      reason: string;
      step: string;
      expected: string;
    }> = [];
    if (!linkedCases.length)
      suggestions.push({
        key: `${field.key}-coverage`,
        field: field.key,
        title: `${field.key}: ${t("grundläggande täckning", "basic coverage")}`,
        reason: t("Fältet saknar länkade testfall.", "The field has no linked test cases."),
        step: t(
          `Skicka ett giltigt värde för ${field.key}.`,
          `Submit a valid value for ${field.key}.`,
        ),
        expected: t(
          "Värdet accepteras och sparas korrekt.",
          "The value is accepted and stored correctly.",
        ),
      });
    if (
      field.required &&
      !linkedCases.some((item) =>
        /negative|required|missing|obligator|negativ|saknat/i.test(
          `${item.title} ${item.tags.join(" ")}`,
        ),
      )
    )
      suggestions.push({
        key: `${field.key}-required`,
        field: field.key,
        title: `${field.key}: ${t("saknat obligatoriskt värde", "missing required value")}`,
        reason: t(
          "Obligatoriskt fält saknar ett explicit negativt scenario.",
          "Required field has no explicit negative scenario.",
        ),
        step: t(`Utelämna ${field.key} i indata.`, `Omit ${field.key} from the input.`),
        expected: t(
          "Valideringen avvisar det saknade obligatoriska värdet.",
          "Validation rejects the missing required value.",
        ),
      });
    if (
      ["number", "currency", "date"].includes(field.type) &&
      !linkedCases.some((item) =>
        /boundary|gräns|limit|edge/i.test(`${item.title} ${item.tags.join(" ")}`),
      )
    )
      suggestions.push({
        key: `${field.key}-boundary`,
        field: field.key,
        title: `${field.key}: ${t("gränsvärde", "boundary")}`,
        reason: t(
          "Numeriskt datumfält saknar ett markerat gränsvärdesscenario.",
          "Numeric/date field has no marked boundary scenario.",
        ),
        step: t(
          `Testa min-/maxgränser för ${field.key}.`,
          `Exercise the minimum/maximum boundaries for ${field.key}.`,
        ),
        expected: t(
          "Gränsvärden hanteras enligt fältets specifikation.",
          "Boundary values are handled according to the field specification.",
        ),
      });
    return suggestions;
  });
  const hasScenarioTag = (pattern: RegExp) =>
    allPlanCases.some((item) => pattern.test(`${item.title} ${item.tags.join(" ")}`));
  if (
    dataset?.tables.length &&
    dataset.tables.length > 1 &&
    !hasScenarioTag(/relation|referential|foreign key|relationer|referens/i)
  )
    coverageSuggestions.push({
      key: "relations-integrity",
      field: "",
      title: t("Relationskontroll mellan tabeller", "Cross-table relationship integrity"),
      reason: t(
        "Datasetet har flera tabeller men ingen kopplad relationskontroll.",
        "The dataset has multiple tables but no linked relationship check.",
      ),
      step: t(
        "Skapa data med giltiga och ogiltiga referenser mellan relaterade tabeller.",
        "Exercise valid and invalid references across related tables.",
      ),
      expected: t(
        "Referensintegriteten valideras och ogiltiga länkar hanteras enligt reglerna.",
        "Referential integrity is validated and invalid links are handled according to rules.",
      ),
    });
  if (
    dataset?.category === "api_events" &&
    !hasScenarioTag(/api|response|status code|felhantering/i)
  )
    coverageSuggestions.push({
      key: "api-error-response",
      field: "",
      title: t("API-svar och felhantering", "API responses and error handling"),
      reason: t(
        "API-dataset saknar kopplat scenario för fel- eller gränssvar.",
        "API dataset has no linked error or boundary response scenario.",
      ),
      step: t(
        "Skicka giltiga, felaktiga och gränsöverskridande API-anrop.",
        "Submit valid, invalid and boundary API requests.",
      ),
      expected: t(
        "Statuskod och svarskropp matchar API-kontraktet.",
        "Status code and response body match the API contract.",
      ),
    });
  if (!hasScenarioTag(/transition|state change|statusÃ¶vergÃ¥ng|status transition/i))
    coverageSuggestions.push({
      key: "state-transition",
      field: "",
      title: t("Statusövergångar", "State transitions"),
      reason: t(
        "Inga testfall är märkta som statusövergångstester.",
        "No test cases are tagged as state-transition tests.",
      ),
      step: t(
        "Testa en tillåten och en otillåten statusövergång.",
        "Exercise one valid and one invalid state transition.",
      ),
      expected: t(
        "Tillåtna övergångar accepteras och otillåtna blockeras.",
        "Valid transitions are accepted and invalid transitions are rejected.",
      ),
    });
  if (!hasScenarioTag(/error handling|error path|exception|felhantering/i))
    coverageSuggestions.push({
      key: "error-handling",
      field: "",
      title: t("Felhanteringsscenario", "Error-handling scenario"),
      reason: t(
        "Inget testfall är märkt för felhantering.",
        "No test case is tagged for error handling.",
      ),
      step: t(
        "Simulera ett ogiltigt indata- eller tjänstefel.",
        "Simulate invalid input or a service error.",
      ),
      expected: t(
        "Felet rapporteras tydligt utan att korrupt data sparas.",
        "The error is reported clearly without persisting corrupt data.",
      ),
    });
  const planRuns = state.runs.filter((run) => run.planId === state.activePlanId);
  const activeDatasetSnapshot: DatasetSnapshot | undefined =
    dataset && dataset.id === changedDatasetId
      ? {
          datasetId: dataset.id,
          configSignature: JSON.stringify(dataset.config),
          fields: dataset.tables.flatMap((table) =>
            table.columns.map((column) => ({
              table: table.name,
              field: column.key,
              type: column.type,
              required: column.required,
            })),
          ),
        }
      : undefined;
  const datasetBaseline = planRuns.find(
    (run) => run.status === "completed" && run.datasetSnapshot?.datasetId === changedDatasetId,
  )?.datasetSnapshot;
  const changedDatasetFields =
    activeDatasetSnapshot && datasetBaseline
      ? [
          ...new Set([
            ...activeDatasetSnapshot.fields.map((item) => item.field),
            ...datasetBaseline.fields.map((item) => item.field),
          ]),
        ].filter(
          (field) =>
            JSON.stringify(activeDatasetSnapshot.fields.filter((item) => item.field === field)) !==
            JSON.stringify(datasetBaseline.fields.filter((item) => item.field === field)),
        )
      : [];
  const datasetConfigChanged =
    !!activeDatasetSnapshot &&
    !!datasetBaseline &&
    activeDatasetSnapshot.configSignature !== datasetBaseline.configSignature;
  const activeRun = planRuns.find((run) => run.status === "running");
  const flakyIds = new Set(
    planCases
      .filter((testCase) => {
        const history = planRuns
          .filter((run) => run.status === "completed")
          .flatMap((run) =>
            run.results
              .filter(
                (result) =>
                  result.caseId === testCase.id && ["passed", "failed"].includes(result.status),
              )
              .map((result) => result.status),
          );
        const recent = history.slice(0, 4);
        return (
          history.length >= 3 &&
          history.includes("passed") &&
          history.includes("failed") &&
          recent.some((status, index) => index > 0 && status !== recent[index - 1])
        );
      })
      .map((item) => item.id),
  );
  const failureGroups = useMemo(() => {
    const grouped = new Map<string, { note: string; count: number; cases: string[] }>();
    for (const run of planRuns.filter((item) => item.status === "completed"))
      for (const result of run.results)
        if (result.status === "failed" && result.failureNote.trim()) {
          const note = result.failureNote.trim();
          const key = note.toLowerCase();
          const group = grouped.get(key) ?? { note, count: 0, cases: [] };
          group.count += 1;
          if (!group.cases.includes(result.caseId)) group.cases.push(result.caseId);
          grouped.set(key, group);
        }
    return [...grouped.values()].sort((a, b) => b.count - a.count);
  }, [planRuns]);

  const createPlan = () => {
    if (!form.planName.trim()) return;
    if (editingPlanId) {
      persist({
        ...state,
        plans: state.plans.map((item) =>
          item.id === editingPlanId
            ? { ...item, name: form.planName.trim(), description: planDescriptionDraft.trim() }
            : item,
        ),
      });
      setEditingPlanId("");
      setForm({ ...form, planName: "" });
      setPlanDescriptionDraft("");
      toast.success(t("Testplan uppdaterad.", "Test plan updated."));
      return;
    }
    const suiteItem: Suite = {
      id: makeId("SUITE"),
      name: t("Standardsvit", "Default suite"),
      description: "",
    };
    const plan: Plan = {
      id: makeId("PLAN"),
      name: form.planName.trim(),
      description: planDescriptionDraft.trim(),
      suiteIds: [suiteItem.id],
      createdAt: new Date().toISOString(),
    };
    persist({
      ...state,
      plans: [...state.plans, plan],
      suites: [...state.suites, suiteItem],
      activePlanId: plan.id,
    });
    setActiveSuiteId(suiteItem.id);
    setForm({ ...form, planName: "" });
    setPlanDescriptionDraft("");
    toast.success(t("Testplan skapad.", "Test plan created."));
  };
  const editPlan = (plan: Plan) => {
    setEditingPlanId(plan.id);
    setForm({ ...form, planName: plan.name });
    setPlanDescriptionDraft(plan.description);
  };
  const createSuite = () => {
    if (!activePlan || !form.suiteName.trim()) return;
    const suiteItem: Suite = {
      id: editingSuiteId || makeId("SUITE"),
      name: form.suiteName.trim(),
      description: form.suiteDescription.trim(),
    };
    persist({
      ...state,
      suites: editingSuiteId
        ? state.suites.map((item) => (item.id === editingSuiteId ? suiteItem : item))
        : [...state.suites, suiteItem],
      plans: editingSuiteId
        ? state.plans
        : state.plans.map((plan) =>
            plan.id === activePlan.id
              ? { ...plan, suiteIds: [...plan.suiteIds, suiteItem.id] }
              : plan,
          ),
    });
    setActiveSuiteId(suiteItem.id);
    setEditingSuiteId("");
    setForm({ ...form, suiteName: "", suiteDescription: "" });
    toast.success(
      editingSuiteId
        ? t("Testsviten uppdaterades.", "Suite updated.")
        : t("Testsvit skapades.", "Suite created."),
    );
  };
  const editSuite = (suite: Suite) => {
    setEditingSuiteId(suite.id);
    setActiveSuiteId(suite.id);
    setForm({ ...form, suiteName: suite.name, suiteDescription: suite.description });
  };
  const createCase = () => {
    if (
      !activePlan ||
      !activeSuite ||
      !form.caseTitle.trim() ||
      !form.steps.trim() ||
      !form.expected.trim()
    )
      return;
    const steps = form.steps
      .split(/\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean);
    const current = state.cases.find((item) => item.id === editingCaseId);
    const testCase: ManagedCase = {
      id: current?.id ?? makeId("TC"),
      planId: current?.planId ?? activePlan.id,
      suiteId: activeSuite.id,
      title: form.caseTitle.trim(),
      description: form.caseDescription.trim(),
      priority: form.priority,
      preconditions: form.preconditions.trim(),
      steps,
      stepStatuses:
        current?.stepStatuses.length === steps.length
          ? current.stepStatuses
          : steps.map(() => "untested"),
      testData: form.testData.trim(),
      fieldName: form.fieldName.trim(),
      expected: form.expected.trim(),
      actualResult: form.actualResult.trim(),
      status: current?.status ?? "ready",
      assignee: form.assignee.trim(),
      tags: form.tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
      environment: current?.environment ?? activeProject.environment,
      datasetId: form.datasetId,
      seed: form.seed.trim() ? Number(form.seed) : null,
      requirementIds: current?.requirementIds ?? [],
      bugIds: current?.bugIds ?? [],
      failureNote: current?.failureNote ?? "",
      evidence: current?.evidence ?? [],
      comments: current?.comments ?? [],
    };
    persist({
      ...state,
      cases: current
        ? state.cases.map((item) => (item.id === current.id ? testCase : item))
        : [testCase, ...state.cases],
    });
    if (testCase.datasetId) updateDatasetLifecycle(testCase.datasetId, "assigned");
    setEditingCaseId("");
    setForm({ ...form, ...emptyCaseForm });
    toast.success(
      current
        ? t("Testfallet uppdaterades.", "Test case updated.")
        : t("Testfall skapades.", "Test case created."),
    );
  };
  const createSuggestedCase = (suggestion: (typeof coverageSuggestions)[number]) => {
    if (!activePlan || !activeSuite) {
      toast.error(t("Välj eller skapa en testsvit först.", "Select or create a test suite first."));
      return;
    }
    const testCase: ManagedCase = {
      id: makeId("TC"),
      planId: activePlan.id,
      suiteId: activeSuite.id,
      title: suggestion.title,
      description: suggestion.reason,
      priority: "high",
      preconditions: "",
      steps: [suggestion.step],
      stepStatuses: ["untested"],
      testData: "",
      fieldName: suggestion.field,
      expected: suggestion.expected,
      actualResult: "",
      status: "draft",
      assignee: "",
      tags: [
        suggestion.key.includes("boundary")
          ? "boundary"
          : suggestion.key.includes("required")
            ? "negative"
            : "coverage",
      ],
      environment: activeProject.environment,
      datasetId: dataset?.id ?? "",
      seed: dataset?.config.seed ?? config.seed,
      requirementIds: [],
      bugIds: [],
      failureNote: "",
      evidence: [],
      comments: [],
    };
    persist({ ...state, cases: [testCase, ...state.cases] });
    toast.success(
      t("Föreslaget testfall skapades som utkast.", "Suggested test case created as a draft."),
    );
  };
  const updateCase = (id: string, update: Partial<ManagedCase>) =>
    persist({
      ...state,
      cases: state.cases.map((item) => (item.id === id ? { ...item, ...update } : item)),
    });
  const editCase = (testCase: ManagedCase) => {
    setEditingCaseId(testCase.id);
    setActiveSuiteId(testCase.suiteId);
    setForm({
      ...form,
      caseTitle: testCase.title,
      caseDescription: testCase.description,
      preconditions: testCase.preconditions,
      steps: testCase.steps.join("\n"),
      testData: testCase.testData,
      fieldName: testCase.fieldName,
      expected: testCase.expected,
      actualResult: testCase.actualResult,
      assignee: testCase.assignee,
      priority: testCase.priority,
      tags: testCase.tags.join(", "),
      datasetId: testCase.datasetId,
      seed: testCase.seed === null ? "" : String(testCase.seed),
    });
  };
  const duplicateCase = (testCase: ManagedCase) => {
    const copy = {
      ...testCase,
      id: makeId("TC"),
      title: `${testCase.title} (${t("kopia", "copy")})`,
      status: "draft" as Status,
      stepStatuses: testCase.steps.map(() => "untested" as RunStatus),
      actualResult: "",
      failureNote: "",
      comments: [],
      evidence: [],
    };
    persist({ ...state, cases: [copy, ...state.cases] });
  };
  const addComment = (testCase: ManagedCase, input: HTMLInputElement) => {
    const text = input.value.trim();
    if (!text) return;
    const name = author.trim() || t("Testare", "Tester");
    window.localStorage.setItem("dataforge:qa-author", name);
    setAuthor(name);
    updateCase(testCase.id, {
      comments: [
        ...testCase.comments,
        { id: makeId("COMMENT"), author: name, text, createdAt: new Date().toISOString() },
      ],
    });
    input.value = "";
  };
  const addFiles = async (testCase: ManagedCase, event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    const accepted = files.filter((file) => file.size <= MAX_FILE_BYTES);
    if (accepted.length !== files.length)
      toast.warning(
        t("Bilagor begränsas till 1,5 MB styck.", "Attachments are limited to 1.5 MB each."),
      );
    try {
      const attachments = await Promise.all(
        accepted.map(async (file) => ({
          id: makeId("FILE"),
          name: file.name,
          mimeType: file.type || "application/octet-stream",
          size: file.size,
          dataUrl: await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(file);
          }),
          addedAt: new Date().toISOString(),
        })),
      );
      updateCase(testCase.id, { evidence: [...testCase.evidence, ...attachments] });
    } catch {
      toast.error(t("Bilagan kunde inte läsas in.", "The attachment could not be read."));
    }
  };
  const readEvidenceFiles = async (files: File[]): Promise<Evidence[]> => {
    const accepted = files.filter((file) => file.size <= MAX_FILE_BYTES);
    if (accepted.length !== files.length)
      toast.warning(
        t("Bilagor begränsas till 1,5 MB styck.", "Attachments are limited to 1.5 MB each."),
      );
    return Promise.all(
      accepted.map(async (file) => ({
        id: makeId("FILE"),
        name: file.name,
        mimeType: file.type || "application/octet-stream",
        size: file.size,
        dataUrl: await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(file);
        }),
        addedAt: new Date().toISOString(),
      })),
    );
  };
  const addRunFiles = async (run: TestRun, event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    try {
      const evidence = await readEvidenceFiles(files);
      persist({
        ...state,
        runs: state.runs.map((item) =>
          item.id === run.id ? { ...item, evidence: [...item.evidence, ...evidence] } : item,
        ),
      });
    } catch {
      toast.error(t("Kunde inte läsa körningsbilagan.", "Could not read run attachment."));
    }
  };
  const addBugFiles = async (bug: BugReport, event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    try {
      const evidence = await readEvidenceFiles(files);
      const next = bugReports.map((item) =>
        item.id === bug.id ? { ...item, evidence: [...(item.evidence ?? []), ...evidence] } : item,
      );
      saveBugReports(next);
      setBugReports(next);
      window.dispatchEvent(new Event("dataforge:bugs-updated"));
    } catch {
      toast.error(t("Kunde inte läsa buggbilagan.", "Could not read bug attachment."));
    }
  };
  const importAutomatedResults = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !activeRun) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const rows = Array.isArray(parsed) ? parsed : (parsed as { results?: unknown }).results;
      if (!Array.isArray(rows)) throw new Error("JSON must contain a results array.");
      const statuses: RunStatus[] = ["untested", "passed", "failed", "blocked", "skipped"];
      const nextResults = activeRun.results.map((result) => {
        const external = rows.find(
          (row) =>
            row &&
            typeof row === "object" &&
            (row as { caseId?: unknown }).caseId === result.caseId,
        ) as { status?: unknown; actualResult?: unknown; failureNote?: unknown } | undefined;
        if (!external) return result;
        if (
          !statuses.includes(String(external.status) as RunStatus) ||
          external.status === "untested"
        )
          throw new Error(`Invalid external result for ${result.caseId}.`);
        return {
          ...result,
          status: external.status as RunStatus,
          actualResult: String(external.actualResult ?? ""),
          failureNote: String(external.failureNote ?? ""),
          completedAt: new Date().toISOString(),
          executionKind: "automated" as const,
        };
      });
      if (nextResults.every((item) => item.status === "untested"))
        throw new Error("No imported case IDs matched this run.");
      const complete = nextResults.every((item) => item.status !== "untested");
      const updated: TestRun = {
        ...activeRun,
        results: nextResults,
        status: complete ? "completed" : "running",
        ...(complete ? { completedAt: new Date().toISOString() } : {}),
      };
      persist({ ...state, runs: state.runs.map((run) => (run.id === updated.id ? updated : run)) });
      toast.success(
        t("Externa automationsresultat importerades.", "External automation results imported."),
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("Resultatfilen kunde inte läsas.", "Could not read the results file."),
      );
    }
  };
  const createRun = (
    caseScope = runSuiteIds.length
      ? allPlanCases.filter((item) => runSuiteIds.includes(item.suiteId))
      : planCases,
  ) => {
    caseScope = caseScope.filter((item) => item.status !== "draft" && item.status !== "deprecated");
    if (!activePlan || !caseScope.length || activeRun) return;
    if (caseScope.some((item) => item.datasetId && item.datasetId !== runDatasetId)) {
      toast.error(
        t(
          "Välj samma dataset som är kopplat till testfallen.",
          "Select the dataset linked to these test cases.",
        ),
      );
      return;
    }
    if (
      runDatasetId &&
      !["validated", "assigned", "used"].includes(selectedRunDataset?.lifecycle ?? "generated")
    ) {
      toast.error(
        t(
          "Validera datasetet innan testkörningen startas.",
          "Validate the dataset before starting the test run.",
        ),
      );
      return;
    }
    if (selectedRunDataset?.category === "api_events" && apiFixtureCount === 0) {
      toast.error(
        t(
          "Lägg till en API-fixture innan körningen startas.",
          "Add an API fixture before starting the run.",
        ),
      );
      return;
    }
    const run: TestRun = {
      id: makeId("RUN"),
      planId: activePlan.id,
      suiteIds: [...new Set(caseScope.map((item) => item.suiteId))],
      datasetId: runDatasetId,
      name: runName.trim() || `${activePlan.name} · ${new Date().toLocaleString()}`,
      projectId: activeProject.id,
      projectName: activeProject.name,
      environment: activeProject.environment,
      status: "running",
      createdAt: new Date().toISOString(),
      evidence: [],
      ...(runDatasetId
        ? {
            datasetSnapshot: {
              datasetId: runDatasetId,
              configSignature: JSON.stringify(
                dataset?.id === runDatasetId
                  ? dataset.config
                  : (selectedRunDataset?.config ?? config),
              ),
              fields:
                dataset?.id === runDatasetId
                  ? dataset.tables.flatMap((table) =>
                      table.columns.map((column) => ({
                        table: table.name,
                        field: column.key,
                        type: column.type,
                        required: column.required,
                      })),
                    )
                  : [],
            },
          }
        : {}),
      results: caseScope.map((item) => ({
        caseId: item.id,
        status: "untested",
        stepStatuses: item.steps.map(() => "untested"),
        failureNote: "",
        actualResult: "",
        completedAt: "",
        executionKind,
      })),
    };
    persist({ ...state, runs: [run, ...state.runs] });
    if (run.datasetId) updateDatasetLifecycle(run.datasetId, "used");
    setRunName("");
    toast.success(t("Testkörningen sparades.", "Test run saved."));
  };
  const updateRunResult = (run: TestRun, caseId: string, update: Partial<RunResult>) => {
    const nextResults = run.results.map((item) =>
      item.caseId === caseId
        ? {
            ...item,
            ...update,
            completedAt:
              update.status && update.status !== "untested"
                ? new Date().toISOString()
                : item.completedAt,
          }
        : item,
    );
    const nextRun = { ...run, results: nextResults };
    persist({ ...state, runs: state.runs.map((item) => (item.id === run.id ? nextRun : item)) });
  };
  const finishRun = (run: TestRun) => {
    const nextRun = {
      ...run,
      status: "completed" as const,
      completedAt: new Date().toISOString(),
      results: run.results.map((result) =>
        result.status === "untested"
          ? { ...result, status: "skipped" as RunStatus, completedAt: new Date().toISOString() }
          : result,
      ),
    };
    persist({ ...state, runs: state.runs.map((item) => (item.id === run.id ? nextRun : item)) });
  };
  const addRequirement = (
    id = requirementInput.id,
    title = requirementInput.title,
    description = requirementInput.description,
    source = "Manual",
  ) => {
    const cleanId = id.trim() || `REQ-${String(state.requirements.length + 1).padStart(3, "0")}`;
    if (!title.trim()) return;
    const found = state.requirements.find(
      (item) => item.id.toLowerCase() === cleanId.toLowerCase(),
    );
    const requirements = found
      ? state.requirements.map((item) =>
          item.id === found.id ? { ...item, title: title.trim(), description, source } : item,
        )
      : [...state.requirements, { id: cleanId, title: title.trim(), description, source }];
    persist({ ...state, requirements });
  };
  const importRequirements = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const parsed = parseRequirements(await file.text(), file.name);
      const requirements = [...state.requirements];
      for (const item of parsed) {
        const id = item.id.trim();
        const existing = requirements.findIndex(
          (requirement) => requirement.id.toLowerCase() === id.toLowerCase(),
        );
        const next = {
          id,
          title: item.title.trim(),
          description: item.description,
          source: file.name,
        };
        if (existing >= 0) requirements[existing] = next;
        else requirements.push(next);
      }
      persist({ ...state, requirements });
      toast.success(
        t(`${parsed.length} krav importerade.`, `${parsed.length} requirements imported.`),
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("Kravfilen kunde inte läsas.", "Could not read the requirements file."),
      );
    }
  };
  const exportRequirements = () => {
    const csv = [
      "id,title,description",
      ...state.requirements.map((item) =>
        [item.id, item.title, item.description].map(csvCell).join(","),
      ),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "dataforge-requirements.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };
  const toggleRequirement = (testCase: ManagedCase, requirementId: string) =>
    updateCase(testCase.id, {
      requirementIds: testCase.requirementIds.includes(requirementId)
        ? testCase.requirementIds.filter((id) => id !== requirementId)
        : [...testCase.requirementIds, requirementId],
    });
  const setCaseStatus = (testCase: ManagedCase, status: Status) =>
    updateCase(testCase.id, { status });
  const updateStep = (testCase: ManagedCase, stepIndex: number, status: Status) => {
    const stepStatuses = testCase.stepStatuses.map((value, index) =>
      index === stepIndex ? (status as RunStatus) : value,
    );
    const rolledStatus: Status = stepStatuses.includes("failed")
      ? "failed"
      : stepStatuses.includes("blocked")
        ? "blocked"
        : stepStatuses.length > 0 &&
            stepStatuses.every((value) => value === "passed" || value === "skipped")
          ? stepStatuses.includes("skipped")
            ? "skipped"
            : "passed"
          : "untested";
    updateCase(testCase.id, { stepStatuses, status: rolledStatus });
  };
  const downloadBlob = (name: string, content: string, type: string) => {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    URL.revokeObjectURL(url);
  };
  const impactCases = changedRequirementId
    ? allPlanCases.filter((item) => item.requirementIds.includes(changedRequirementId))
    : changedDatasetId
      ? allPlanCases.filter(
          (item) =>
            item.datasetId === changedDatasetId || changedDatasetFields.includes(item.fieldName),
        )
      : [];

  if (hydratedKey !== storageKey)
    return (
      <p className="text-sm text-muted-foreground">
        {t("Laddar QA-arbetsyta…", "Loading QA workspace…")}
      </p>
    );
  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t("Ditt testflöde", "Your test flow")}</CardTitle>
          <CardDescription>
            {t(
              "Följ fyra enkla steg. Du behöver inte använda avancerade detaljer i början.",
              "Follow four simple steps. You do not need advanced details at the start.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-4">
          {[
            { label: t("1. Skapa plan", "1. Create plan"), done: state.plans.length > 0 },
            {
              label: t("2. Lägg till testfall", "2. Add test cases"),
              done: allPlanCases.length > 0,
            },
            {
              label: t("3. Kör tester", "3. Run tests"),
              done: state.runs.some((run) => run.planId === state.activePlanId),
            },
            {
              label: t("4. Granska resultat", "4. Review results"),
              done: state.runs.some(
                (run) => run.planId === state.activePlanId && run.status === "completed",
              ),
            },
          ].map((step) => (
            <div
              key={step.label}
              className={`flex items-center gap-2 rounded-md border px-3 py-2 text-sm ${step.done ? "border-success/30 bg-success/5" : "border-border bg-surface-subtle"}`}
            >
              {step.done ? (
                <CheckCircle2 className="h-4 w-4 text-success" />
              ) : (
                <CircleDashed className="h-4 w-4 text-muted-foreground" />
              )}
              <span>{step.label}</span>
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t("Testplaner", "Test plans")}</CardTitle>
          <CardDescription>
            {t(
              "Planer, sviter och körningar är separerade per projekt och miljö.",
              "Plans, suites and runs are scoped to the active project and environment.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto]">
            <div className="flex flex-wrap gap-2">
              {state.plans.map((plan) => (
                <div key={plan.id} className="flex items-center rounded-md border">
                  <Button
                    variant={plan.id === state.activePlanId ? "default" : "outline"}
                    onClick={() => {
                      const next = { ...state, activePlanId: plan.id };
                      persist(next);
                      setActiveSuiteId(plan.suiteIds[0] ?? "");
                      setRunSuiteIds([]);
                    }}
                  >
                    {plan.name}
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    aria-label={t("Redigera testplan", "Edit test plan")}
                    onClick={() => editPlan(plan)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                value={form.planName}
                onChange={(event) => setForm({ ...form, planName: event.target.value })}
                placeholder={t("Ny testplan", "New test plan")}
              />
              <Input
                value={planDescriptionDraft}
                onChange={(event) => setPlanDescriptionDraft(event.target.value)}
                placeholder={t("Planbeskrivning", "Plan description")}
              />
              <Button onClick={createPlan} disabled={!form.planName.trim()}>
                <Plus className="mr-1.5 h-4 w-4" />
                {editingPlanId ? t("Spara plan", "Save plan") : t("Skapa plan", "Create plan")}
              </Button>
            </div>
          </div>
          {activePlan && (
            <>
              <p className="text-sm text-muted-foreground">
                {activeProject.name} · {activeProject.environment} ·{" "}
                {activePlan.description || t("Ingen planbeskrivning", "No plan description")}
              </p>
              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-52 flex-1 space-y-1">
                  <Label>{t("Ny testsvit", "New suite")}</Label>
                  <Input
                    value={form.suiteName}
                    onChange={(event) => setForm({ ...form, suiteName: event.target.value })}
                    placeholder={t("T.ex. Checkout", "e.g. Checkout")}
                  />
                </div>
                <div className="min-w-52 flex-1 space-y-1">
                  <Label>{t("Beskrivning", "Description")}</Label>
                  <Input
                    value={form.suiteDescription}
                    onChange={(event) => setForm({ ...form, suiteDescription: event.target.value })}
                  />
                </div>
                <Button variant="outline" onClick={createSuite} disabled={!form.suiteName.trim()}>
                  <Plus className="mr-1 h-4 w-4" />
                  {t("Lägg till svit", "Add suite")}
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {activePlan.suiteIds.map((id) => {
                  const suiteItem = state.suites.find((item) => item.id === id);
                  if (!suiteItem) return null;
                  const amount = state.cases.filter(
                    (item) => item.planId === activePlan.id && item.suiteId === id,
                  ).length;
                  return (
                    <div key={id} className="flex items-center rounded-md border">
                      <Button
                        size="sm"
                        variant={activeSuiteId === id ? "secondary" : "ghost"}
                        onClick={() => setActiveSuiteId(id)}
                      >
                        {suiteItem.name}
                        <Badge className="ml-2" variant="outline">
                          {amount}
                        </Badge>
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        aria-label={t("Redigera svit", "Edit suite")}
                        onClick={() => editSuite(suiteItem)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {activePlan && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>
                {t("Environment Readiness Check", "Environment Readiness Check")}
              </CardTitle>
              <CardDescription>
                {t(
                  "Kontroller före teststart; dataset och API-fixtures verifieras när de krävs av valda testfall.",
                  "Pre-run checks; datasets and API fixtures are verified when required by selected cases.",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2 sm:grid-cols-2">
              {preflightChecks.map((check) => (
                <div key={check.label} className="flex items-center gap-2 text-sm">
                  {check.ok ? (
                    <CheckCircle2 className="h-4 w-4 text-success" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-warning" />
                  )}
                  {check.label}
                </div>
              ))}
            </CardContent>
          </Card>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Metric icon={TestTube2} label={t("Testfall", "Cases")} value={planCases.length} />
            <Metric icon={CheckCircle2} label={t("Godkända", "Passed")} value={counts.passed} />
            <Metric icon={XCircle} label={t("Misslyckade", "Failed")} value={counts.failed} />
            <Metric icon={CircleDashed} label={t("Flaky", "Flaky")} value={flakyIds.size} />
            <Metric
              icon={CheckCircle2}
              label={t("Testfallstäckning", "Case coverage")}
              value={coverage}
              suffix="%"
            />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>{t("Testfall", "Test cases")}</CardTitle>
              <CardDescription>
                {t(
                  "Förutsättningar, steg, förväntat resultat, ansvarig och kravkoppling.",
                  "Preconditions, steps, expected result, assignee and requirement links.",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 md:grid-cols-2">
                <Field
                  label={t("Titel", "Title")}
                  value={form.caseTitle}
                  onChange={(value) => setForm({ ...form, caseTitle: value })}
                />
                <Field
                  label={t("Beskrivning", "Description")}
                  value={form.caseDescription}
                  onChange={(value) => setForm({ ...form, caseDescription: value })}
                />
                <Field
                  label={t("Förutsättningar", "Preconditions")}
                  value={form.preconditions}
                  onChange={(value) => setForm({ ...form, preconditions: value })}
                />
                <Field
                  label={t("Teststeg (ett per rad)", "Steps (one per line)")}
                  value={form.steps}
                  onChange={(value) => setForm({ ...form, steps: value })}
                  multiline
                />
                <Field
                  label={t("Förväntat resultat", "Expected result")}
                  value={form.expected}
                  onChange={(value) => setForm({ ...form, expected: value })}
                  multiline
                />
                <Field
                  label={t("Ansvarig testare", "Assigned tester")}
                  value={form.assignee}
                  onChange={(value) => setForm({ ...form, assignee: value })}
                />
                <div className="space-y-1">
                  <Label>{t("Prioritet", "Priority")}</Label>
                  <select
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={form.priority}
                    onChange={(event) =>
                      setForm({ ...form, priority: event.target.value as Priority })
                    }
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>
              <details className="rounded-lg border border-border p-3">
                <summary className="cursor-pointer font-medium">
                  {t("Fler detaljer", "More details")}
                </summary>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <Field
                    label={t("Testdata / payload", "Test data / payload")}
                    value={form.testData}
                    onChange={(value) => setForm({ ...form, testData: value })}
                    multiline
                  />
                  <Field
                    label={t("Fält / funktion", "Field / feature")}
                    value={form.fieldName}
                    onChange={(value) => setForm({ ...form, fieldName: value })}
                  />
                  <Field
                    label={t("Faktiskt resultat", "Actual result")}
                    value={form.actualResult}
                    onChange={(value) => setForm({ ...form, actualResult: value })}
                    multiline
                  />
                  <Field
                    label={t("Taggar (kommaseparerade)", "Tags (comma-separated)")}
                    value={form.tags}
                    onChange={(value) => setForm({ ...form, tags: value })}
                  />
                  <div className="space-y-1">
                    <Label>{t("Dataset", "Dataset")}</Label>
                    <select
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                      value={form.datasetId}
                      onChange={(event) => setForm({ ...form, datasetId: event.target.value })}
                    >
                      <option value="">{t("Inget dataset", "No dataset")}</option>
                      {dataset && (
                        <option value={dataset.id}>
                          {t("Aktivt genererat dataset", "Active generated dataset")}
                        </option>
                      )}
                      {localDatasets.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Field
                    label="Seed"
                    value={form.seed}
                    onChange={(value) => setForm({ ...form, seed: value })}
                  />
                </div>
              </details>
              <div className="flex gap-2">
                <Button
                  onClick={createCase}
                  disabled={
                    !activeSuite ||
                    !form.caseTitle.trim() ||
                    !form.steps.trim() ||
                    !form.expected.trim()
                  }
                >
                  <Plus className="mr-1.5 h-4 w-4" />
                  {editingCaseId
                    ? t("Spara ändringar", "Save changes")
                    : t("Skapa testfall", "Create test case")}
                </Button>
                {editingCaseId && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setEditingCaseId("");
                      setForm({ ...form, ...emptyCaseForm });
                    }}
                  >
                    {t("Avbryt redigering", "Cancel editing")}
                  </Button>
                )}
              </div>
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  className="pl-9"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={t("Sök testfall, ansvarig…", "Search cases, assignee…")}
                />
              </div>
              {visibleCases.length === 0 ? (
                <p className="rounded border border-dashed p-6 text-center text-sm text-muted-foreground">
                  {t("Inga testfall i den här sviten ännu.", "No test cases in this suite yet.")}
                </p>
              ) : (
                visibleCases.map((testCase) => (
                  <article key={testCase.id} className="rounded-lg border border-border p-3 sm:p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <code className="text-xs text-muted-foreground">{testCase.id}</code>
                          <h3 className="font-medium">{testCase.title}</h3>
                          <Badge
                            variant={
                              testCase.priority === "critical" || testCase.priority === "high"
                                ? "destructive"
                                : "outline"
                            }
                          >
                            {testCase.priority}
                          </Badge>
                          {flakyIds.has(testCase.id) && <Badge variant="secondary">Flaky</Badge>}
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {state.suites.find((item) => item.id === testCase.suiteId)?.name} ·{" "}
                          {testCase.assignee || t("Ingen ansvarig", "Unassigned")} ·{" "}
                          {testCase.environment}
                        </p>
                        <div
                          className="mt-1 flex flex-wrap gap-1"
                          aria-label={t("Körningshistorik", "Run history")}
                        >
                          {planRuns
                            .flatMap((run) =>
                              run.results
                                .filter((result) => result.caseId === testCase.id)
                                .map((result) => ({ run, result })),
                            )
                            .slice(0, 5)
                            .map(({ run, result }) => (
                              <Badge
                                key={`${run.id}-${result.caseId}`}
                                variant={
                                  result.status === "failed"
                                    ? "destructive"
                                    : result.status === "passed"
                                      ? "secondary"
                                      : "outline"
                                }
                              >
                                {new Date(run.createdAt).toLocaleDateString()} · {result.status}
                              </Badge>
                            ))}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {testCase.tags.map((tag) => (
                            <Badge key={tag} variant="outline">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={t("Redigera testfall", "Edit test case")}
                          onClick={() => editCase(testCase)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={t("Duplicera testfall", "Duplicate test case")}
                          onClick={() => duplicateCase(testCase)}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                        <select
                          className="h-8 rounded border border-border bg-background px-2 text-xs"
                          value={testCase.status}
                          onChange={(event) =>
                            setCaseStatus(testCase, event.target.value as Status)
                          }
                          aria-label={`${testCase.id} status`}
                        >
                          {Object.entries(statusLabels).map(([key, labels]) => (
                            <option key={key} value={key}>
                              {sv ? labels[0] : labels[1]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <details className="mt-3">
                      <summary className="cursor-pointer text-sm text-muted-foreground">
                        {t(
                          "Steg, evidens, kommentarer och spårbarhet",
                          "Steps, evidence, comments and traceability",
                        )}
                      </summary>
                      <div className="mt-3 grid gap-4 lg:grid-cols-2">
                        <section className="space-y-2 text-sm">
                          <p>
                            <strong>{t("Beskrivning", "Description")}:</strong>{" "}
                            {testCase.description || "—"}
                          </p>
                          <p>
                            <strong>{t("Förutsättningar", "Preconditions")}:</strong>{" "}
                            {testCase.preconditions || "—"}
                          </p>
                          <p>
                            <strong>{t("Förväntat", "Expected")}:</strong> {testCase.expected}
                          </p>
                          <h4 className="font-medium">{t("Kör steg", "Execute steps")}</h4>
                          <ol className="space-y-2">
                            {testCase.steps.map((step, index) => (
                              <li
                                key={`${testCase.id}-step-${index}`}
                                className="flex flex-wrap items-center justify-between gap-2 rounded bg-surface-subtle p-2"
                              >
                                <span className="min-w-0 flex-1">
                                  {index + 1}. {step}
                                </span>
                                <select
                                  className="h-7 rounded border border-border bg-background px-2 text-xs"
                                  value={testCase.stepStatuses[index] ?? "untested"}
                                  onChange={(event) =>
                                    updateStep(testCase, index, event.target.value as Status)
                                  }
                                  aria-label={`${testCase.id} step ${index + 1}`}
                                >
                                  {(
                                    [
                                      "untested",
                                      "passed",
                                      "failed",
                                      "blocked",
                                      "skipped",
                                    ] as RunStatus[]
                                  ).map((key) => (
                                    <option key={key} value={key}>
                                      {sv ? statusLabels[key][0] : statusLabels[key][1]}
                                    </option>
                                  ))}
                                </select>
                              </li>
                            ))}
                          </ol>
                          <Label>
                            {t(
                              "Felobservation (används i failure analysis)",
                              "Observed failure (used in failure analysis)",
                            )}
                          </Label>
                          <Textarea
                            value={testCase.failureNote}
                            onChange={(event) =>
                              updateCase(testCase.id, { failureNote: event.target.value })
                            }
                            placeholder={t(
                              "Beskriv observerat fel, inte en gissad orsak",
                              "Describe the observed failure, not a guessed cause",
                            )}
                          />
                        </section>
                        <section className="space-y-4">
                          <div>
                            <h4 className="mb-2 flex items-center gap-2 font-medium">
                              <Link2 className="h-4 w-4" />
                              {t("Kravkoppling", "Requirements")}
                            </h4>
                            {state.requirements.length ? (
                              <div className="max-h-32 space-y-1 overflow-y-auto">
                                {state.requirements.map((requirement) => (
                                  <label
                                    key={requirement.id}
                                    className="flex items-center gap-2 text-xs"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={testCase.requirementIds.includes(requirement.id)}
                                      onChange={() => toggleRequirement(testCase, requirement.id)}
                                    />
                                    <code>{requirement.id}</code>
                                    <span className="truncate">{requirement.title}</span>
                                  </label>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-muted-foreground">
                                {t(
                                  "Importera eller skapa krav nedan.",
                                  "Import or add requirements below.",
                                )}
                              </p>
                            )}
                          </div>
                          <div>
                            <h4 className="mb-2 flex items-center gap-2 font-medium">
                              {t("Kopplade buggar", "Linked bugs")}
                            </h4>
                            {bugReports.length ? (
                              <div className="max-h-28 space-y-1 overflow-y-auto">
                                {bugReports.map((bug) => (
                                  <label key={bug.id} className="flex items-center gap-2 text-xs">
                                    <input
                                      type="checkbox"
                                      checked={testCase.bugIds.includes(bug.id)}
                                      onChange={() =>
                                        updateCase(testCase.id, {
                                          bugIds: testCase.bugIds.includes(bug.id)
                                            ? testCase.bugIds.filter((id) => id !== bug.id)
                                            : [...testCase.bugIds, bug.id],
                                        })
                                      }
                                    />
                                    <code>{bug.id}</code>
                                    <span className="truncate">{bug.title}</span>
                                    <Badge variant="outline">{bug.status}</Badge>
                                  </label>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-muted-foreground">
                                {t(
                                  "Skapa buggrapporter i Bug Reproduction Studio för att koppla dem.",
                                  "Create bug reports in Bug Reproduction Studio to link them here.",
                                )}
                              </p>
                            )}
                            {testCase.datasetId && (
                              <p className="mt-1 text-xs text-muted-foreground">
                                {t("Dataset", "Dataset")}:{" "}
                                {localDatasets.find((item) => item.id === testCase.datasetId)
                                  ?.name ?? testCase.datasetId}{" "}
                                · seed {testCase.seed ?? "—"}
                              </p>
                            )}
                          </div>
                          <div>
                            <h4 className="mb-2 flex items-center gap-2 font-medium">
                              <Upload className="h-4 w-4" />
                              {t("Evidensbilagor", "Evidence attachments")}
                            </h4>
                            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs hover:bg-accent">
                              <FileUp className="h-4 w-4" />
                              {t("Bifoga fil eller bild", "Attach file or image")}
                              <input
                                type="file"
                                className="sr-only"
                                multiple
                                accept="image/*,.pdf,.txt,.log,.json,.csv"
                                onChange={(event) => void addFiles(testCase, event)}
                              />
                            </label>
                            <p className="mt-1 text-[11px] text-muted-foreground">
                              {t(
                                "Filer lagras lokalt i webbläsaren, max 1,5 MB per fil.",
                                "Files are stored locally in this browser, max 1.5 MB each.",
                              )}
                            </p>
                            <div className="mt-2 flex flex-wrap gap-2">
                              {testCase.evidence.map((file) => (
                                <a
                                  key={file.id}
                                  href={file.dataUrl}
                                  download={file.name}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="flex max-w-full items-center gap-2 rounded border p-2 text-xs hover:bg-accent"
                                >
                                  {file.mimeType.startsWith("image/") ? (
                                    <img
                                      src={file.dataUrl}
                                      alt={file.name}
                                      className="h-10 w-10 rounded object-cover"
                                    />
                                  ) : (
                                    <FileUp className="h-4 w-4 shrink-0" />
                                  )}
                                  <span className="max-w-40 truncate">{file.name}</span>
                                  <span>{(file.size / 1024).toFixed(0)} KB</span>
                                </a>
                              ))}
                            </div>
                          </div>
                          <div>
                            <h4 className="mb-2 flex items-center gap-2 font-medium">
                              <MessageSquare className="h-4 w-4" />
                              {t("Kommentarer", "Comments")}
                            </h4>
                            <div className="mb-2 flex gap-2">
                              <Input
                                value={author}
                                onChange={(event) => setAuthor(event.target.value)}
                                placeholder={t("Ditt namn", "Your name")}
                                className="max-w-36"
                              />
                              <Input
                                placeholder={t("Skriv kommentar…", "Write a comment…")}
                                onKeyDown={(event) => {
                                  if (event.key === "Enter")
                                    addComment(testCase, event.currentTarget);
                                }}
                              />
                            </div>
                            <div className="space-y-2">
                              {testCase.comments.map((comment) => (
                                <div
                                  key={comment.id}
                                  className="rounded bg-surface-subtle p-2 text-xs"
                                >
                                  <div className="flex justify-between gap-2 font-medium">
                                    <span>{comment.author}</span>
                                    <time dateTime={comment.createdAt}>
                                      {new Date(comment.createdAt).toLocaleString()}
                                    </time>
                                  </div>
                                  <p className="mt-1 whitespace-pre-wrap text-muted-foreground">
                                    {comment.text}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        </section>
                      </div>
                    </details>
                  </article>
                ))
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>{t("Testkörning", "Test run")}</CardTitle>
                <CardDescription>
                  {t(
                    "Sparar oförändrad resultatögonblicksbild för projekt och miljö.",
                    "Stores an immutable results snapshot for this project and environment.",
                  )}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!planRuns.length}
                    onClick={() =>
                      downloadBlob(
                        "dataforge-test-run-history.json",
                        JSON.stringify(planRuns, null, 2),
                        "application/json",
                      )
                    }
                  >
                    <Download className="mr-1 h-4 w-4" />
                    JSON
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!planRuns.length}
                    onClick={() =>
                      downloadBlob(
                        "dataforge-test-run-history.csv",
                        [
                          "run_id,run_name,project,environment,status,case_id,result,actual_result,failure_note,execution_type",
                          ...planRuns.flatMap((run) =>
                            run.results.map((result) =>
                              [
                                run.id,
                                run.name,
                                run.projectName,
                                run.environment,
                                run.status,
                                result.caseId,
                                result.status,
                                result.actualResult,
                                result.failureNote,
                                result.executionKind,
                              ]
                                .map((value) => csvCell(String(value)))
                                .join(","),
                            ),
                          ),
                        ].join("\n"),
                        "text/csv;charset=utf-8",
                      )
                    }
                  >
                    <Download className="mr-1 h-4 w-4" />
                    CSV
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!planRuns.length}
                    onClick={() => window.print()}
                  >
                    {t("Skriv ut rapport / PDF", "Print report / PDF")}
                  </Button>
                </div>
                <div className="flex gap-2">
                  <Input
                    value={runName}
                    onChange={(event) => setRunName(event.target.value)}
                    placeholder={t("Namn på körningen (valfritt)", "Run name (optional)")}
                  />
                  <Button onClick={() => createRun()} disabled={!planCases.length || !!activeRun}>
                    <Play className="mr-1.5 h-4 w-4" />
                    {t("Spara körning", "Save run")}
                  </Button>
                </div>
                <div className="space-y-2">
                  {planRuns.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {t("Ingen körningshistorik ännu.", "No run history yet.")}
                    </p>
                  ) : (
                    planRuns.map((run) => {
                      const passed = run.results.filter((item) => item.status === "passed").length;
                      const failed = run.results.filter((item) => item.status === "failed").length;
                      const blocked = run.results.filter(
                        (item) => item.status === "blocked",
                      ).length;
                      const skipped = run.results.filter(
                        (item) => item.status === "skipped",
                      ).length;
                      const notRun = run.results.filter(
                        (item) => item.status === "untested",
                      ).length;
                      return (
                        <div key={run.id} className="rounded border p-3">
                          <div className="flex flex-wrap justify-between gap-2">
                            <strong className="text-sm">{run.name}</strong>
                            <time
                              className="text-xs text-muted-foreground"
                              dateTime={run.createdAt}
                            >
                              {new Date(run.createdAt).toLocaleString()}
                            </time>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {run.projectName} · {run.environment} · {run.status} · {passed} ✓ ·{" "}
                            {failed} ✕ · {blocked} {t("blockerade", "blocked")} · {skipped}{" "}
                            {t("överhoppade", "skipped")} · {notRun} {t("ej körda", "not run")}
                          </p>
                          {failed > 0 && (
                            <div className="mt-2 space-y-1">
                              {run.results
                                .filter((result) => result.status === "failed")
                                .map((result) => (
                                  <p key={result.caseId} className="text-xs text-destructive">
                                    {result.caseId}:{" "}
                                    {result.failureNote ||
                                      t(
                                        "misslyckad utan felnotering",
                                        "failed without a failure note",
                                      )}
                                  </p>
                                ))}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>
                  {t("Flaky-test och failure analysis", "Flaky tests & failure analysis")}
                </CardTitle>
                <CardDescription>
                  {t(
                    "Summerar endast sparade körningsresultat; ingen automatisk orsaksgissning.",
                    "Summarizes recorded run results only; no inferred root causes.",
                  )}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h3 className="mb-2 flex items-center gap-2 text-sm font-medium">
                    <AlertTriangle className="h-4 w-4 text-warning" />
                    {t("Instabila testfall", "Flaky cases")}
                  </h3>
                  {flakyIds.size ? (
                    <ul className="space-y-1 text-sm">
                      {planCases
                        .filter((item) => flakyIds.has(item.id))
                        .map((item) => (
                          <li key={item.id} className="flex justify-between rounded border p-2">
                            <span>
                              {item.id} · {item.title}
                            </span>
                            <Badge variant="secondary">
                              {t("växlar mellan pass/fail", "alternates pass/fail")}
                            </Badge>
                          </li>
                        ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      {t(
                        "Inte tillräckligt med varierande historiska resultat för att flagga flaky-test.",
                        "No alternating historical outcomes sufficient to flag flaky tests.",
                      )}
                    </p>
                  )}
                </div>
                <div>
                  <h3 className="mb-2 text-sm font-medium">
                    {t("Återkommande observerade fel", "Recurring observed failures")}
                  </h3>
                  {failureGroups.length ? (
                    <ul className="space-y-1 text-sm">
                      {failureGroups.map((group) => (
                        <li key={group.note} className="rounded border p-2">
                          <div className="flex justify-between gap-2">
                            <span>{group.note}</span>
                            <Badge variant="destructive">{group.count}</Badge>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {t("Testfall", "Cases")}: {group.cases.join(", ")}
                          </p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      {t(
                        "Inga återkommande felnoteringar registrerade.",
                        "No recurring failure notes recorded.",
                      )}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>{t("Regression impact analysis", "Regression impact analysis")}</CardTitle>
              <CardDescription>
                {t(
                  "Välj ett ändrat krav för att hitta alla länkade testfall i planen, oavsett vald svit.",
                  "Select a changed requirement to find every linked case across all suites in this plan.",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  className="h-9 min-w-56 rounded-md border border-input bg-background px-3 text-sm"
                  value={changedRequirementId}
                  onChange={(event) => {
                    setChangedRequirementId(event.target.value);
                    setChangedDatasetId("");
                  }}
                >
                  <option value="">{t("Välj ändrat krav", "Select changed requirement")}</option>
                  {state.requirements.map((requirement) => (
                    <option key={requirement.id} value={requirement.id}>
                      {requirement.id} · {requirement.title}
                    </option>
                  ))}
                </select>
                <select
                  className="h-9 min-w-56 rounded-md border border-input bg-background px-3 text-sm"
                  value={changedDatasetId}
                  onChange={(event) => {
                    setChangedDatasetId(event.target.value);
                    setRunDatasetId(event.target.value);
                    setChangedRequirementId("");
                  }}
                >
                  <option value="">{t("Välj ändrat dataset", "Select changed dataset")}</option>
                  {dataset && (
                    <option value={dataset.id}>
                      {t("Aktivt genererat dataset", "Active generated dataset")}
                    </option>
                  )}
                  {localDatasets.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
                {changedDatasetId && (
                  <p className="w-full text-xs text-muted-foreground">
                    {activeDatasetSnapshot && datasetBaseline
                      ? `${changedDatasetFields.length} schema fields changed${datasetConfigChanged ? " · generator config changed" : ""}.`
                      : t(
                          "Ingen baseline-snapshot ännu. Kör aktivt dataset för att skapa en jämförelse.",
                          "No baseline snapshot yet. Run the active dataset to create a comparison.",
                        )}
                  </p>
                )}
                {(changedRequirementId || changedDatasetId) && (
                  <Button
                    variant="outline"
                    onClick={() => createRun(impactCases)}
                    disabled={!impactCases.length}
                  >
                    <Play className="mr-1 h-4 w-4" />
                    {t("Kör riktad regression", "Save targeted regression run")}
                  </Button>
                )}
              </div>
              {changedRequirementId || changedDatasetId ? (
                impactCases.length ? (
                  <ul className="space-y-1 text-sm">
                    {impactCases.map((item) => (
                      <li key={item.id} className="flex justify-between gap-2 rounded border p-2">
                        <span>
                          {item.id} · {item.title}
                        </span>
                        <Badge variant="outline">
                          {state.suites.find((suiteItem) => suiteItem.id === item.suiteId)?.name}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {t(
                      "Inga testfall är länkade till det här kravet.",
                      "No cases are linked to this requirement.",
                    )}
                  </p>
                )
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t(
                    "Koppla krav till testfall och välj sedan ett krav för konsekvensanalys.",
                    "Link requirements to cases, then select one to analyze impact.",
                  )}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>
                {t(
                  "Krav, spårbarhet och coverage assistant",
                  "Requirements, traceability & coverage assistant",
                )}
              </CardTitle>
              <CardDescription>
                {t(
                  "Importera CSV/JSON-krav, koppla dem till testfall och se otäckta krav.",
                  "Import CSV/JSON requirements, link them to cases and find uncovered requirements.",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-end gap-2">
                <div className="w-32 space-y-1">
                  <Label>{t("Krav-ID", "Requirement ID")}</Label>
                  <Input
                    value={requirementInput.id}
                    onChange={(event) =>
                      setRequirementInput({ ...requirementInput, id: event.target.value })
                    }
                    placeholder="REQ-001"
                  />
                </div>
                <div className="min-w-48 flex-1 space-y-1">
                  <Label>{t("Krav", "Requirement")}</Label>
                  <Input
                    value={requirementInput.title}
                    onChange={(event) =>
                      setRequirementInput({ ...requirementInput, title: event.target.value })
                    }
                  />
                </div>
                <div className="min-w-48 flex-1 space-y-1">
                  <Label>{t("Beskrivning", "Description")}</Label>
                  <Input
                    value={requirementInput.description}
                    onChange={(event) =>
                      setRequirementInput({ ...requirementInput, description: event.target.value })
                    }
                  />
                </div>
                <Button
                  variant="outline"
                  onClick={() => {
                    addRequirement();
                    setRequirementInput({ id: "", title: "", description: "" });
                  }}
                  disabled={!requirementInput.title.trim()}
                >
                  <Plus className="mr-1 h-4 w-4" />
                  {t("Lägg till", "Add")}
                </Button>
                <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm hover:bg-accent">
                  <Upload className="h-4 w-4" />
                  {t("Importera", "Import")}
                  <input
                    type="file"
                    accept=".csv,.json,application/json,text/csv"
                    className="sr-only"
                    onChange={(event) => void importRequirements(event)}
                  />
                </label>
                <Button
                  variant="ghost"
                  onClick={exportRequirements}
                  disabled={!state.requirements.length}
                >
                  <Download className="mr-1 h-4 w-4" />
                  CSV
                </Button>
                <Button
                  variant="ghost"
                  onClick={() =>
                    downloadBlob(
                      "dataforge-requirements.json",
                      JSON.stringify(state.requirements, null, 2),
                      "application/json",
                    )
                  }
                  disabled={!state.requirements.length}
                >
                  <Download className="mr-1 h-4 w-4" />
                  JSON
                </Button>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-2">
                  {state.requirements.map((requirement) => {
                    const linked = state.cases.filter((item) =>
                      item.requirementIds.includes(requirement.id),
                    );
                    return (
                      <div
                        key={requirement.id}
                        className="flex items-center justify-between gap-2 rounded border p-2 text-sm"
                      >
                        <span className="min-w-0">
                          <code className="mr-2 text-xs">{requirement.id}</code>
                          {requirement.title}
                        </span>
                        <div className="flex items-center gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={t("Redigera krav", "Edit requirement")}
                            onClick={() =>
                              setRequirementInput({
                                id: requirement.id,
                                title: requirement.title,
                                description: requirement.description,
                              })
                            }
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={t("Ta bort krav", "Delete requirement")}
                            onClick={() => {
                              if (
                                !window.confirm(
                                  t(
                                    "Ta bort kravet och dess testfallskopplingar?",
                                    "Delete requirement and its test-case links?",
                                  ),
                                )
                              )
                                return;
                              persist({
                                ...state,
                                requirements: state.requirements.filter(
                                  (item) => item.id !== requirement.id,
                                ),
                                cases: state.cases.map((item) => ({
                                  ...item,
                                  requirementIds: item.requirementIds.filter(
                                    (id) => id !== requirement.id,
                                  ),
                                })),
                              });
                            }}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                        <Badge variant={linked.length ? "secondary" : "destructive"}>
                          {linked.length
                            ? `${linked.length} ${t("testfall", "cases")}`
                            : t("Otäckt", "Uncovered")}
                        </Badge>
                      </div>
                    );
                  })}
                  {!state.requirements.length && (
                    <p className="text-sm text-muted-foreground">
                      {t(
                        "Lägg till eller importera krav för att analysera täckning.",
                        "Add or import requirements to analyze coverage.",
                      )}
                    </p>
                  )}
                </div>
                <div className="rounded-lg bg-surface-subtle p-4">
                  <h3 className="font-medium">
                    {t("Täckningsrekommendationer", "Coverage recommendations")}
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {state.requirements.length
                      ? t(
                          `${state.requirements.filter((item) => !state.cases.some((testCase) => testCase.requirementIds.includes(item.id))).length} otäckta krav av ${state.requirements.length}. Koppla varje krav till minst ett testfall.`,
                          `${state.requirements.filter((item) => !state.cases.some((testCase) => testCase.requirementIds.includes(item.id))).length} uncovered requirements out of ${state.requirements.length}. Link each requirement to at least one test case.`,
                        )
                      : t(
                          "Importera krav för att få konkreta täckningsrekommendationer.",
                          "Import requirements to get concrete coverage recommendations.",
                        )}
                  </p>
                  <div className="mt-3 text-xs">
                    {t("Körningsgrad", "Execution coverage")}: {coverage}% ({doneSteps}/{stepCount}{" "}
                    {t("steg utförda", "steps executed")})
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{t("Pågående testkörning", "Active test run")}</CardTitle>
              <CardDescription>
                {t(
                  "Registrera manuella resultat per körning. Historiken påverkas inte när testfallet senare ändras.",
                  "Record results per run. Historical snapshots do not change when a test case is edited later.",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label>
                    {t("Välj sviter (tomt = vald svit)", "Select suites (empty = current suite)")}
                  </Label>
                  <div className="max-h-24 space-y-1 overflow-y-auto rounded border p-2">
                    {activePlan?.suiteIds.map((id) => {
                      const suite = state.suites.find((item) => item.id === id);
                      return suite ? (
                        <label key={id} className="flex items-center gap-2 text-xs">
                          <input
                            type="checkbox"
                            checked={runSuiteIds.includes(id)}
                            onChange={() =>
                              setRunSuiteIds(
                                runSuiteIds.includes(id)
                                  ? runSuiteIds.filter((value) => value !== id)
                                  : [...runSuiteIds, id],
                              )
                            }
                          />
                          {suite.name}
                        </label>
                      ) : null;
                    })}
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>{t("Dataset för körningen", "Run dataset")}</Label>
                  <select
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={runDatasetId}
                    onChange={(event) => setRunDatasetId(event.target.value)}
                  >
                    <option value="">{t("Inget dataset", "No dataset")}</option>
                    {dataset && (
                      <option value={dataset.id}>
                        {t("Aktivt genererat dataset", "Active generated dataset")}
                      </option>
                    )}
                    {localDatasets.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>{t("Körningsmetod", "Execution method")}</Label>
                  <select
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={executionKind}
                    onChange={(event) =>
                      setExecutionKind(event.target.value as RunResult["executionKind"])
                    }
                  >
                    <option value="manual">{t("Manuellt registrerat", "Manually recorded")}</option>
                    <option value="local-validation">
                      {t("Lokal validering", "Local validation")}
                    </option>
                  </select>
                </div>
              </div>
              <div className="flex gap-2">
                <Input
                  value={runName}
                  onChange={(event) => setRunName(event.target.value)}
                  placeholder={t("Namn på körningen", "Run name")}
                />
                <Button onClick={() => createRun()} disabled={!allPlanCases.length || !!activeRun}>
                  <Play className="mr-1 h-4 w-4" />
                  {t("Starta vald körning", "Start selected run")}
                </Button>
              </div>
              {activeRun ? (
                <div className="space-y-3 rounded border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong>{activeRun.name}</strong>
                      <p className="text-xs text-muted-foreground">
                        {activeRun.projectName} · {activeRun.environment} ·{" "}
                        {activeRun.datasetId
                          ? (localDatasets.find((item) => item.id === activeRun.datasetId)?.name ??
                            activeRun.datasetId)
                          : t("utan dataset", "without dataset")}
                      </p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => finishRun(activeRun)}>
                      {t("Avsluta körning", "Finish run")}
                    </Button>
                  </div>
                  {activeRun.results.map((result) => {
                    const testCase = state.cases.find((item) => item.id === result.caseId);
                    if (!testCase) return null;
                    return (
                      <div
                        key={result.caseId}
                        className="grid gap-2 rounded bg-surface-subtle p-2 lg:grid-cols-[minmax(12rem,1fr)_10rem_1fr]"
                      >
                        <div>
                          <strong className="text-sm">
                            {testCase.id} · {testCase.title}
                          </strong>
                          <p className="text-xs text-muted-foreground">{testCase.expected}</p>
                          <details className="mt-1">
                            <summary className="cursor-pointer text-xs">
                              {t("Stegresultat", "Step results")}
                            </summary>
                            <ol className="mt-1 space-y-1">
                              {testCase.steps.map((step, index) => (
                                <li
                                  key={`${result.caseId}-run-step-${index}`}
                                  className="flex items-center justify-between gap-2 text-xs"
                                >
                                  <span className="truncate">
                                    {index + 1}. {step}
                                  </span>
                                  <select
                                    className="h-7 rounded border bg-background px-1"
                                    value={result.stepStatuses[index] ?? "untested"}
                                    onChange={(event) => {
                                      const stepStatuses = result.stepStatuses.map(
                                        (status, stepIndex) =>
                                          stepIndex === index
                                            ? (event.target.value as RunStatus)
                                            : status,
                                      );
                                      updateRunResult(activeRun, result.caseId, { stepStatuses });
                                    }}
                                    aria-label={`${result.caseId} run step ${index + 1}`}
                                  >
                                    {["untested", "passed", "failed", "blocked", "skipped"].map(
                                      (status) => (
                                        <option key={status} value={status}>
                                          {statusLabels[status as Status][sv ? 0 : 1]}
                                        </option>
                                      ),
                                    )}
                                  </select>
                                </li>
                              ))}
                            </ol>
                          </details>
                        </div>
                        <select
                          className="h-8 rounded border bg-background px-2 text-xs"
                          value={result.status}
                          onChange={(event) =>
                            updateRunResult(activeRun, result.caseId, {
                              status: event.target.value as RunStatus,
                            })
                          }
                        >
                          {["untested", "passed", "failed", "blocked", "skipped"].map((status) => (
                            <option key={status} value={status}>
                              {statusLabels[status as Status][sv ? 0 : 1]}
                            </option>
                          ))}
                        </select>
                        <div className="space-y-1">
                          <Input
                            value={result.actualResult}
                            onChange={(event) =>
                              updateRunResult(activeRun, result.caseId, {
                                actualResult: event.target.value,
                              })
                            }
                            placeholder={t("Faktiskt resultat", "Actual result")}
                          />
                          <Input
                            value={result.failureNote}
                            onChange={(event) =>
                              updateRunResult(activeRun, result.caseId, {
                                failureNote: event.target.value,
                              })
                            }
                            placeholder={t(
                              "Avvikelse / felobservation",
                              "Deviation / observed failure",
                            )}
                          />
                        </div>
                      </div>
                    );
                  })}
                  <div className="space-y-2 border-t pt-3">
                    <Label>{t("Körningsbevis", "Run evidence")}</Label>
                    <label className="ml-2 inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs hover:bg-accent">
                      {t(
                        "Importera verkliga automationsresultat (JSON)",
                        "Import actual automation results (JSON)",
                      )}
                      <input
                        type="file"
                        className="sr-only"
                        accept=".json,application/json"
                        onChange={(event) => void importAutomatedResults(event)}
                      />
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs hover:bg-accent">
                      <FileUp className="h-4 w-4" />
                      {t("Bifoga logg, bild eller rapport", "Attach log, image or report")}
                      <input
                        type="file"
                        className="sr-only"
                        multiple
                        accept="image/*,.pdf,.txt,.log,.json,.csv"
                        onChange={(event) => void addRunFiles(activeRun, event)}
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {activeRun.evidence.map((file) => (
                        <a
                          key={file.id}
                          href={file.dataUrl}
                          download={file.name}
                          className="rounded border p-2 text-xs"
                        >
                          {file.name} · {(file.size / 1024).toFixed(0)} KB
                        </a>
                      ))}
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t("Metod", "Method")}: {activeRun.results[0]?.executionKind}.{" "}
                    {t(
                      "Detta är en manuell registrering, inte en automatisk exekvering.",
                      "This is a manual result entry, not automated execution.",
                    )}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t(
                    "Ingen aktiv körning. Skapa en från vald svit eller valda sviter.",
                    "No active run. Start one from the selected suite or suites.",
                  )}
                </p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>
                {t("Krav och dataspårbarhet", "Requirements and data traceability")}
              </CardTitle>
              <CardDescription>
                {t(
                  "Följ krav till testfall, resultat, dataset och buggar.",
                  "Trace requirements to cases, results, datasets and bugs.",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {state.requirements.map((requirement) => {
                const linked = allPlanCases.filter((item) =>
                  item.requirementIds.includes(requirement.id),
                );
                const failed = planRuns
                  .flatMap((run) => run.results)
                  .filter(
                    (result) =>
                      linked.some((item) => item.id === result.caseId) &&
                      result.status === "failed",
                  ).length;
                return (
                  <details key={requirement.id} className="rounded border p-2">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm">
                      <span>
                        <code className="mr-2 text-xs">{requirement.id}</code>
                        {requirement.title}
                      </span>
                      <span className="flex gap-2">
                        <Badge variant={linked.length ? "secondary" : "destructive"}>
                          {linked.length} {t("testfall", "cases")}
                        </Badge>
                        {failed > 0 && (
                          <Badge variant="destructive">
                            {failed} {t("misslyckade körresultat", "failed run results")}
                          </Badge>
                        )}
                      </span>
                    </summary>
                    {requirement.description && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        {requirement.description}
                      </p>
                    )}
                    <ul className="mt-2 space-y-1 text-xs">
                      {linked.map((item) => (
                        <li
                          key={item.id}
                          className="flex flex-wrap justify-between gap-2 rounded bg-surface-subtle p-2"
                        >
                          <span>
                            {item.id} · {item.title}
                          </span>
                          <span>
                            {item.fieldName || t("fält ej mappat", "field not mapped")} ·{" "}
                            {localDatasets.find((ds) => ds.id === item.datasetId)?.name ??
                              t("inget dataset", "no dataset")}{" "}
                            ·{" "}
                            {item.bugIds
                              .map((id) => bugReports.find((bug) => bug.id === id)?.title ?? id)
                              .join(", ") || t("inga buggar", "no linked bugs")}
                          </span>
                        </li>
                      ))}
                    </ul>
                    {!linked.length && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        {t(
                          "Koppla kravet till ett eller flera testfall för att slutföra spårbarheten.",
                          "Link the requirement to one or more test cases to complete traceability.",
                        )}
                      </p>
                    )}
                  </details>
                );
              })}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>
                {t(
                  "Evidenshanterare: buggar och testfall",
                  "Evidence manager: bugs and test cases",
                )}
              </CardTitle>
              <CardDescription>
                {t(
                  "Bifoga faktiska loggar, bilder eller exporter till buggrapporter. Max 1,5 MB per fil.",
                  "Attach actual logs, images or exports to bug reports. 1.5 MB maximum per file.",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {bugReports.length ? (
                bugReports.map((bug) => (
                  <div
                    key={bug.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded border p-2 text-sm"
                  >
                    <span>
                      <code>{bug.id}</code> · {bug.title} · {bug.status}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="cursor-pointer rounded border px-2 py-1 text-xs hover:bg-accent">
                        {t("Bifoga bevis", "Attach evidence")}
                        <input
                          type="file"
                          className="sr-only"
                          multiple
                          accept="image/*,.pdf,.txt,.log,.json,.csv"
                          onChange={(event) => void addBugFiles(bug, event)}
                        />
                      </label>
                      {(bug.evidence ?? []).map((file) => (
                        <a
                          key={file.id}
                          className="rounded border px-2 py-1 text-xs"
                          href={file.dataUrl}
                          download={file.name}
                        >
                          {file.name}
                        </a>
                      ))}
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t(
                    "Inga buggrapporter hittades. Skapa dem i Bug Reproduction Studio.",
                    "No bug reports found. Create them in Bug Reproduction Studio.",
                  )}
                </p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>
                {t(
                  "Coverage assistant: fält och scenarier",
                  "Coverage assistant: fields and scenarios",
                )}
              </CardTitle>
              <CardDescription>
                {t(
                  "Använder aktivt dataset, fältkrav och befintliga testtaggar. Detta är inte kodtäckning; förslag är kandidater som QA behöver granska.",
                  "Uses the active dataset, required fields and existing case tags. This is not code coverage; suggestions are candidates for QA review.",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {coverageSuggestions.length ? (
                coverageSuggestions.map((suggestion) => (
                  <div
                    key={suggestion.key}
                    className="flex flex-wrap items-center justify-between gap-2 rounded border p-2 text-sm"
                  >
                    <span>
                      <strong>{suggestion.title}</strong>
                      <span className="ml-2 text-xs text-muted-foreground">
                        {suggestion.reason}
                      </span>
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!activeSuite}
                      onClick={() => createSuggestedCase(suggestion)}
                    >
                      {t("Skapa utkast", "Create draft")}
                    </Button>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  {dataset
                    ? t(
                        "Inga fältbaserade luckor hittades. Generella scenariokontroller finns i testsviterna.",
                        "No field-based gaps found. Generic scenario checks are available in suites.",
                      )
                    : t(
                        "Välj eller generera ett dataset för fältanalys.",
                        "Select or generate a dataset for field analysis.",
                      )}
                </p>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
}) {
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      {multiline ? (
        <Textarea value={value} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <Input value={value} onChange={(event) => onChange(event.target.value)} />
      )}
    </div>
  );
}
function Metric({
  icon: Icon,
  label,
  value,
  suffix = "",
}: {
  icon: typeof CircleDashed;
  label: string;
  value: number;
  suffix?: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-3">
        <Icon className="h-4 w-4 shrink-0 text-primary" />
        <div>
          <div className="font-display text-xl font-semibold">
            {value}
            {suffix}
          </div>
          <div className="text-xs text-muted-foreground">{label}</div>
        </div>
      </CardContent>
    </Card>
  );
}
