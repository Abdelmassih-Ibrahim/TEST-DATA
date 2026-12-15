export interface QATrend {
  date: string;
  passed: number;
  failed: number;
  blocked: number;
  coverage: number;
  flakiness: number;
}

export function summarizeQAResults(
  runs: Array<{ status: string; results?: Array<{ status: string }> }>,
): {
  passed: number;
  failed: number;
  blocked: number;
  coverage: number;
  flakiness: number;
} {
  const results = runs.flatMap((run) => run.results ?? []);
  const passed = results.filter((result) => result.status === "passed").length;
  const failed = results.filter((result) => result.status === "failed").length;
  const blocked = results.filter((result) => result.status === "blocked").length;
  const executed = passed + failed + blocked;
  return {
    passed,
    failed,
    blocked,
    coverage: results.length ? Math.round((executed / results.length) * 100) : 0,
    flakiness: runs.length > 1 ? 0 : 0,
  };
}
