export type EnterpriseRole =
  "owner" | "administrator" | "test_lead" | "tester" | "developer" | "viewer";

export type ProjectRole = "project_admin" | "test_lead" | "tester" | "developer" | "viewer";

export interface EnterpriseMember {
  id: string;
  name: string;
  email: string;
  role: EnterpriseRole;
  status: "active" | "invited";
  addedAt: string;
}

export interface EnterpriseOrganization {
  id: string;
  name: string;
  slug: string;
  role: EnterpriseRole;
  members: EnterpriseMember[];
  updatedAt: string;
}

export interface EnterpriseAuditEntry {
  id: string;
  organizationId: string;
  actor: string;
  action: string;
  targetType: string;
  targetId: string;
  createdAt: string;
  details: Record<string, string>;
}

const ORGANIZATIONS_KEY = "dataforge:enterprise-organizations";
const ACTIVE_ORGANIZATION_KEY = "dataforge:active-enterprise-organization";
const AUDIT_KEY = "dataforge:enterprise-audit";

export const ENTERPRISE_ROLE_LABELS: Record<EnterpriseRole, { sv: string; en: string }> = {
  owner: { sv: "Ägare", en: "Owner" },
  administrator: { sv: "Administratör", en: "Administrator" },
  test_lead: { sv: "Testledare", en: "Test lead" },
  tester: { sv: "Testare", en: "Tester" },
  developer: { sv: "Utvecklare", en: "Developer" },
  viewer: { sv: "Läsbehörighet", en: "Viewer" },
};

export function loadOrganizations(): EnterpriseOrganization[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(ORGANIZATIONS_KEY) ?? "[]",
    ) as EnterpriseOrganization[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOrganizations(organizations: EnterpriseOrganization[]) {
  window.localStorage.setItem(ORGANIZATIONS_KEY, JSON.stringify(organizations));
}

export function loadActiveOrganizationId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ACTIVE_ORGANIZATION_KEY);
}

export function saveActiveOrganizationId(id: string) {
  window.localStorage.setItem(ACTIVE_ORGANIZATION_KEY, id);
}

export function loadEnterpriseAudit(): EnterpriseAuditEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(AUDIT_KEY) ?? "[]",
    ) as EnterpriseAuditEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendEnterpriseAudit(entry: Omit<EnterpriseAuditEntry, "id" | "createdAt">) {
  const next: EnterpriseAuditEntry = {
    ...entry,
    id: `audit_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
    createdAt: new Date().toISOString(),
  };
  const entries = [next, ...loadEnterpriseAudit()].slice(0, 200);
  window.localStorage.setItem(AUDIT_KEY, JSON.stringify(entries));
  return next;
}

export function canManageOrganization(role: EnterpriseRole): boolean {
  return role === "owner" || role === "administrator";
}

export function canManageProjects(role: EnterpriseRole): boolean {
  return role === "owner" || role === "administrator" || role === "test_lead";
}
