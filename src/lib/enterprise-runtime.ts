export interface EnterpriseRuntimeConfig {
  ssoEnabled: boolean;
  samlEnabled: boolean;
  scimEnabled: boolean;
  customerManagedKeys: boolean;
  region: "eu-west" | "eu-north" | "us-east";
  retentionDays: number;
  tenantIsolation: "shared" | "dedicated";
  backupEnabled: boolean;
}

export const DEFAULT_ENTERPRISE_RUNTIME: EnterpriseRuntimeConfig = {
  ssoEnabled: false,
  samlEnabled: false,
  scimEnabled: false,
  customerManagedKeys: false,
  region: "eu-west",
  retentionDays: 365,
  tenantIsolation: "shared",
  backupEnabled: true,
};
