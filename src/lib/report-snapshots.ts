export interface ReportSnapshot {
  id: string;
  name: string;
  reportType: "test-plan" | "run" | "release" | "data-export";
  createdAt: string;
  createdBy: string;
  projectId: string;
  environment: string;
  contentHash: string;
  signed: boolean;
  data: Record<string, string | number | boolean>;
}

const KEY = "dataforge:report-snapshots";

export function loadReportSnapshots(): ReportSnapshot[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(KEY) ?? "[]") as ReportSnapshot[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function createReportSnapshot(
  input: Omit<ReportSnapshot, "id" | "createdAt" | "contentHash" | "signed">,
): ReportSnapshot {
  const snapshot: ReportSnapshot = {
    ...input,
    id: `report_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
    createdAt: new Date().toISOString(),
    contentHash: `${Date.now().toString(36)}-${Object.values(input.data).join("|").length}`,
    signed: false,
  };
  const snapshots = [snapshot, ...loadReportSnapshots()].slice(0, 100);
  window.localStorage.setItem(KEY, JSON.stringify(snapshots));
  return snapshot;
}

export function signReportSnapshot(id: string) {
  const snapshots = loadReportSnapshots().map((snapshot) =>
    snapshot.id === id ? { ...snapshot, signed: true } : snapshot,
  );
  window.localStorage.setItem(KEY, JSON.stringify(snapshots));
}
