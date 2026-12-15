export type IntegrationType = "jira" | "github" | "azure-devops" | "slack" | "teams" | "ci";

export interface IntegrationConfig {
  id: IntegrationType;
  name: string;
  enabled: boolean;
  baseUrl: string;
  projectKey: string;
  webhookUrl: string;
  scopes: string[];
  updatedAt: string;
}

const KEY = "dataforge:integrations";

export const INTEGRATION_DEFINITIONS: Array<{
  id: IntegrationType;
  name: string;
  scopes: string[];
}> = [
  { id: "jira", name: "Jira", scopes: ["issues:read", "issues:write"] },
  { id: "github", name: "GitHub", scopes: ["issues:read", "issues:write", "checks:write"] },
  { id: "azure-devops", name: "Azure DevOps", scopes: ["work-items:read", "work-items:write"] },
  { id: "slack", name: "Slack", scopes: ["notifications:write"] },
  { id: "teams", name: "Microsoft Teams", scopes: ["notifications:write"] },
  { id: "ci", name: "CI/CD", scopes: ["runs:read", "runs:write", "artifacts:write"] },
];

export function loadIntegrations(): IntegrationConfig[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(KEY) ?? "[]") as IntegrationConfig[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveIntegrations(integrations: IntegrationConfig[]) {
  window.localStorage.setItem(KEY, JSON.stringify(integrations));
}
