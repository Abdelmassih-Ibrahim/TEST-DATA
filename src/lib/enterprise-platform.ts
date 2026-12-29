export type EnterpriseStatus = "draft" | "active" | "blocked" | "approved" | "archived";

export interface Requirement {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: EnterpriseStatus;
  priority: "low" | "medium" | "high" | "critical";
  createdAt: string;
  updatedAt: string;
}

export interface ReleaseRecord {
  id: string;
  projectId: string;
  name: string;
  environment: string;
  status: "planning" | "blocked" | "approved" | "deployed";
  requirements: string[];
  blockers: string[];
  approvals: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DefectRecord {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: "open" | "in_progress" | "retest" | "resolved" | "closed";
  priority: "low" | "medium" | "high" | "critical";
  severity: "low" | "medium" | "high" | "critical";
  assignee: string;
  requirementId: string;
  testCaseId: string;
  runId: string;
  evidence: string[];
  comments: Array<{ id: string; author: string; text: string; createdAt: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface IntegrationWebhook {
  id: string;
  provider: "jira" | "github" | "azure-devops" | "slack" | "teams" | "ci";
  name: string;
  endpoint: string;
  secret: string;
  enabled: boolean;
  retryCount: number;
  lastStatus: "never" | "success" | "failed";
  lastAttemptAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UsageCounter {
  month: string;
  datasets: number;
  apiRequests: number;
  exports: number;
  users: number;
  storageBytes: number;
}

export interface CollabPresence {
  id: string;
  user: string;
  area: string;
  recordId: string;
  updatedAt: string;
}

const keys = {
  requirements: "dataforge:enterprise:requirements",
  releases: "dataforge:enterprise:releases",
  defects: "dataforge:enterprise:defects",
  webhooks: "dataforge:enterprise:webhooks",
  usage: "dataforge:enterprise:usage",
  presence: "dataforge:enterprise:presence",
  runtime: "dataforge:enterprise:runtime",
};

function loadArray<T>(key: string): T[] {
  try {
    if (typeof window === "undefined") return [];
    const parsed = JSON.parse(window.localStorage.getItem(key) ?? "[]") as T[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveArray<T>(key: string, value: T[]) {
  try {
    if (typeof window !== "undefined") window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage may be unavailable in SSR or restricted test environments.
  }
}

export function loadRequirements(): Requirement[] {
  return loadArray<Requirement>(keys.requirements);
}

export function saveRequirements(requirements: Requirement[]) {
  saveArray(keys.requirements, requirements);
}

export function loadReleases(): ReleaseRecord[] {
  return loadArray<ReleaseRecord>(keys.releases);
}

export function saveReleases(releases: ReleaseRecord[]) {
  saveArray(keys.releases, releases);
}

export function loadEnterpriseDefects(): DefectRecord[] {
  return loadArray<DefectRecord>(keys.defects);
}

export function saveEnterpriseDefects(defects: DefectRecord[]) {
  saveArray(keys.defects, defects);
}

export function loadWebhooks(): IntegrationWebhook[] {
  return loadArray<IntegrationWebhook>(keys.webhooks);
}

export function saveWebhooks(webhooks: IntegrationWebhook[]) {
  saveArray(keys.webhooks, webhooks);
}

export function getUsageCounter(projectId: string): UsageCounter {
  const month = new Date().toISOString().slice(0, 7);
  const counters = loadArray<UsageCounter & { projectId: string }>(keys.usage);
  const existing = counters.find((item) => item.projectId === projectId && item.month === month);
  return existing ?? { month, datasets: 0, apiRequests: 0, exports: 0, users: 1, storageBytes: 0 };
}

export function incrementUsage(
  projectId: string,
  field: "datasets" | "apiRequests" | "exports" | "storageBytes",
  amount = 1,
) {
  const month = new Date().toISOString().slice(0, 7);
  const counters = loadArray<UsageCounter & { projectId: string }>(keys.usage);
  const index = counters.findIndex((item) => item.projectId === projectId && item.month === month);
  const current = counters[index] ?? {
    projectId,
    month,
    datasets: 0,
    apiRequests: 0,
    exports: 0,
    users: 1,
    storageBytes: 0,
  };
  current[field] += amount;
  if (index >= 0) counters[index] = current;
  else counters.push(current);
  saveArray(keys.usage, counters);
  return current;
}

export function loadPresence(area: string, recordId: string): CollabPresence[] {
  const cutoff = Date.now() - 5 * 60 * 1000;
  return loadArray<CollabPresence>(keys.presence).filter(
    (item) =>
      item.area === area &&
      item.recordId === recordId &&
      new Date(item.updatedAt).getTime() >= cutoff,
  );
}

export function updatePresence(area: string, recordId: string, user: string): CollabPresence[] {
  const now = new Date().toISOString();
  const others = loadArray<CollabPresence>(keys.presence).filter(
    (item) => item.updatedAt && new Date(item.updatedAt).getTime() >= Date.now() - 5 * 60 * 1000,
  );
  const next = [
    ...others.filter(
      (item) => !(item.area === area && item.recordId === recordId && item.user === user),
    ),
    { id: `presence_${area}_${recordId}_${user}`, user, area, recordId, updatedAt: now },
  ];
  saveArray(keys.presence, next);
  return next.filter((item) => item.area === area && item.recordId === recordId);
}

export async function testAndSendWebhook(
  webhook: IntegrationWebhook,
  payload: unknown,
): Promise<{ success: boolean; status: number | null }> {
  if (!webhook.endpoint) return { success: false, status: null };
  try {
    const body = JSON.stringify(payload);
    const encoder = new TextEncoder();
    let signature = "";
    if (webhook.secret) {
      const key = await crypto.subtle.importKey(
        "raw",
        encoder.encode(webhook.secret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
      );
      signature = Array.from(
        new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(body))),
      )
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
    }
    const response = await fetch(webhook.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(signature ? { "X-DataForge-Signature": `sha256=${signature}` } : {}),
      },
      body,
    });
    return { success: response.ok, status: response.status };
  } catch {
    return { success: false, status: null };
  }
}
