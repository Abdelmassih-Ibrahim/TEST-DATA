import { describe, expect, it } from "vitest";
import { summarizePlan } from "@/lib/test-intelligence/plan-summary";

const active = {
  id: "a",
  planId: "current",
  priority: "high",
  requirementIds: ["R1"],
  bugIds: ["bug1"],
};
const plan = {
  activePlanId: "current",
  cases: [
    active,
    { ...active, id: "b", status: "draft" },
    { ...active, id: "c", status: "deprecated" },
    { ...active, id: "d", planId: "other" },
  ],
  requirements: [
    { id: "R1", title: "Login" },
    { id: "R2", title: "Logout" },
  ],
};
const result = (status: string, createdAt: string) => ({
  planId: "current",
  status: "completed",
  createdAt,
  results: [{ caseId: "a", status }],
});

describe("release evidence", () => {
  it("reports missing evidence when the plan has no runs", () => {
    expect(summarizePlan(plan, [])).toMatchObject({
      total: 1,
      notRun: 1,
      hasResults: false,
      criticalNotPassed: 1,
    });
  });
  it("uses the last completed result per active case, independent of storage order", () => {
    const summary = summarizePlan(
      {
        ...plan,
        runs: [
          result("failed", "2026-03-01"),
          result("passed", "2026-02-01"),
          { ...result("passed", "2026-04-01"), status: "running" },
          { ...result("passed", "2026-05-01"), planId: "other" },
        ],
      },
      [],
    );
    expect(summary).toMatchObject({
      total: 1,
      completed: 2,
      failed: 1,
      passed: 0,
      criticalNotPassed: 1,
      running: true,
    });
    expect(summary.uncovered.map((item) => item.id)).toEqual(["R2"]);
  });
  it.each(["untested", "skipped"])("counts %s as unexecuted", (status) => {
    const summary = summarizePlan({ ...plan, runs: [result(status, "2026-01-01")] }, []);
    expect(summary).toMatchObject({ total: 1, hasResults: false, notRun: 1 });
  });
  it("distinguishes unresolved, missing and unrelated bugs", () => {
    expect(summarizePlan(plan, [{ id: "bug2", status: "open" }])).toMatchObject({
      openBugs: 0,
      missingBugs: 1,
    });
    expect(summarizePlan(plan, [{ id: "bug1", status: "retest" }]).openBugs).toBe(1);
    expect(summarizePlan(plan, [{ id: "bug1", status: "fixed" }]).openBugs).toBe(0);
  });
});
