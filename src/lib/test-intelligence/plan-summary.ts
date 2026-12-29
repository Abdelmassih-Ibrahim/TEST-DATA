import type { BugReport } from "./workflows";

interface PlanData {
  activePlanId?: string;
  cases?: Array<{
    id: string;
    planId: string;
    priority: string;
    status?: string;
    requirementIds?: string[];
    bugIds?: string[];
  }>;
  requirements?: Array<{ id: string; title: string }>;
  runs?: Array<{
    planId: string;
    status: string;
    createdAt: string;
    completedAt?: string;
    results: Array<{ caseId: string; status: string }>;
  }>;
}

export function planStorageKey(projectId: string, environment: string) {
  return `dataforge:qa:${projectId}:${environment}`;
}

export function summarizePlan(qa: PlanData | null, bugs: Pick<BugReport, "id" | "status">[]) {
  const cases = (qa?.cases ?? []).filter(
    (item) =>
      item.planId === qa?.activePlanId && item.status !== "deprecated" && item.status !== "draft",
  );
  const runs = (qa?.runs ?? []).filter((run) => run.planId === qa?.activePlanId);
  const completed = runs
    .filter((run) => run.status === "completed")
    .sort((a, b) => (b.completedAt || b.createdAt).localeCompare(a.completedAt || a.createdAt));
  const results = new Map<string, string>();
  for (const run of completed) {
    for (const result of run.results) {
      if (!results.has(result.caseId)) results.set(result.caseId, result.status);
    }
  }
  const total = cases.length;
  const count = (status: string) => cases.filter((item) => results.get(item.id) === status).length;
  const passed = count("passed");
  const failed = count("failed");
  const blocked = count("blocked");
  const notRun = total - passed - failed - blocked;
  const requirements = qa?.requirements ?? [];
  const covered = new Set(cases.flatMap((item) => item.requirementIds ?? []));
  const uncovered = requirements.filter((item) => !covered.has(item.id));
  const criticalNotPassed = cases.filter(
    (item) => ["critical", "high"].includes(item.priority) && results.get(item.id) !== "passed",
  ).length;
  const linked = new Set(cases.flatMap((item) => item.bugIds ?? []));
  const openBugs = bugs.filter((bug) => linked.has(bug.id) && bug.status !== "fixed").length;
  const missingBugs = [...linked].filter((id) => !bugs.some((bug) => bug.id === id)).length;
  return {
    total,
    passed,
    failed,
    blocked,
    notRun,
    requirements,
    uncovered,
    criticalNotPassed,
    openBugs,
    missingBugs,
    completed: completed.length,
    running: runs.some((run) => run.status === "running"),
    hasResults: passed + failed + blocked > 0,
  };
}

export type PlanSummary = ReturnType<typeof summarizePlan>;
