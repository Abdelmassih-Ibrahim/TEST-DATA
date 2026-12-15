export interface DataPolicy {
  id: string;
  name: string;
  enabled: boolean;
  requireSyntheticData: boolean;
  blockRealPii: boolean;
  blockedFields: string[];
  allowedCountries: string[];
  updatedAt: string;
}

export interface ExportAuditEntry {
  id: string;
  organizationId: string | null;
  projectId: string;
  environment: string;
  actor: string;
  exportFormat: string;
  recordCount: number;
  seed: number | null;
  configurationHash: string;
  policyResult: "passed" | "blocked";
  blockedReasons: string[];
  createdAt: string;
}

export interface PolicyEvaluation {
  passed: boolean;
  blockedReasons: string[];
}

const POLICY_KEY = "dataforge:data-policies";
const EXPORT_AUDIT_KEY = "dataforge:export-audit";

export function loadDataPolicies(): DataPolicy[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(POLICY_KEY) ?? "[]") as DataPolicy[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveDataPolicies(policies: DataPolicy[]) {
  window.localStorage.setItem(POLICY_KEY, JSON.stringify(policies));
}

export function loadExportAudit(): ExportAuditEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(EXPORT_AUDIT_KEY) ?? "[]",
    ) as ExportAuditEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendExportAudit(entry: Omit<ExportAuditEntry, "id" | "createdAt">) {
  const next: ExportAuditEntry = {
    ...entry,
    id: `export_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
    createdAt: new Date().toISOString(),
  };
  window.localStorage.setItem(
    EXPORT_AUDIT_KEY,
    JSON.stringify([next, ...loadExportAudit()].slice(0, 200)),
  );
  return next;
}

export function evaluateDataPolicy(input: {
  country: string;
  fieldNames: string[];
  containsRealPii?: boolean;
  syntheticOnly?: boolean;
}): PolicyEvaluation {
  const blockedReasons: string[] = [];
  for (const policy of loadDataPolicies()) {
    if (!policy.enabled) continue;
    if (policy.blockRealPii && input.containsRealPii) {
      blockedReasons.push("The dataset contains real PII.");
    }
    if (policy.requireSyntheticData && input.syntheticOnly === false) {
      blockedReasons.push("Synthetic data is required by policy.");
    }
    if (policy.allowedCountries.length > 0 && !policy.allowedCountries.includes(input.country)) {
      blockedReasons.push(`Country ${input.country} is not allowed by policy.`);
    }
    const blockedField = input.fieldNames.find((field) =>
      policy.blockedFields.some((blocked) => field.toLowerCase().includes(blocked.toLowerCase())),
    );
    if (blockedField) {
      blockedReasons.push(`Field ${blockedField} is blocked by policy.`);
    }
  }
  return {
    passed: blockedReasons.length === 0,
    blockedReasons: Array.from(new Set(blockedReasons)),
  };
}
