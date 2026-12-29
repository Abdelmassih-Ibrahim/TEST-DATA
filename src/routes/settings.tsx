import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Building2, ShieldCheck, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";
import { useAppPrefs } from "@/lib/i18n";
import {
  appendEnterpriseAudit,
  canManageOrganization,
  ENTERPRISE_ROLE_LABELS,
  loadActiveOrganizationId,
  loadEnterpriseAudit,
  loadOrganizations,
  saveActiveOrganizationId,
  saveOrganizations,
  type EnterpriseMember,
  type EnterpriseOrganization,
  type EnterpriseRole,
} from "@/lib/enterprise";
import {
  loadDataPolicies,
  loadExportAudit,
  saveDataPolicies,
  type DataPolicy,
  type ExportAuditEntry,
} from "@/lib/data-governance";
import { DOMAIN_PROFILES } from "@/lib/domain-profiles";
import {
  INTEGRATION_DEFINITIONS,
  loadIntegrations,
  saveIntegrations,
  type IntegrationConfig,
} from "@/lib/integrations";
import { COMMERCIAL_PLANS } from "@/lib/commercial-plans";
import { DEFAULT_ENTERPRISE_RUNTIME, type EnterpriseRuntimeConfig } from "@/lib/enterprise-runtime";
import { useServerFn } from "@tanstack/react-start";
import { createOrganizationFn, listOrganizationsFn } from "@/lib/cloud.functions";
import { toast } from "sonner";
import {
  getUsageCounter,
  incrementUsage,
  loadWebhooks,
  saveWebhooks,
  testAndSendWebhook,
  type IntegrationWebhook,
} from "@/lib/enterprise-platform";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — DataForge" },
      {
        name: "description",
        content: "Manage language, appearance theme, and account session settings.",
      },
      { property: "og:title", content: "Settings — DataForge" },
      {
        property: "og:description",
        content: "Manage language, appearance theme, and account session settings.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { lang, setLang, theme, setTheme, t } = useAppPrefs();
  const { user, setAuthModalOpen, signOut } = useAuth();
  const createOrganizationCloud = useServerFn(createOrganizationFn);
  const listOrganizationsCloud = useServerFn(listOrganizationsFn);
  const [organizations, setOrganizations] = useState<EnterpriseOrganization[]>([]);
  const [activeOrganizationId, setActiveOrganizationId] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [organizationDescription, setOrganizationDescription] = useState("");
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState<EnterpriseRole>("tester");
  const [auditEntries, setAuditEntries] = useState(loadEnterpriseAudit);
  const [dataPolicies, setDataPolicies] = useState<DataPolicy[]>(loadDataPolicies);
  const [exportAudit, setExportAudit] = useState<ExportAuditEntry[]>(loadExportAudit);
  const [activeDomainProfile, setActiveDomainProfile] = useState(
    typeof window === "undefined"
      ? "banking"
      : (window.localStorage.getItem("dataforge:active-domain-profile") ?? "banking"),
  );
  const [integrations, setIntegrations] = useState<IntegrationConfig[]>(loadIntegrations);
  const [enterpriseRuntime, setEnterpriseRuntime] = useState<EnterpriseRuntimeConfig>(
    typeof window === "undefined"
      ? DEFAULT_ENTERPRISE_RUNTIME
      : (() => {
          try {
            return {
              ...DEFAULT_ENTERPRISE_RUNTIME,
              ...(JSON.parse(
                window.localStorage.getItem("dataforge:enterprise-runtime") ?? "{}",
              ) as Partial<EnterpriseRuntimeConfig>),
            };
          } catch {
            return DEFAULT_ENTERPRISE_RUNTIME;
          }
        })(),
  );
  const [webhooks, setWebhooks] = useState<IntegrationWebhook[]>(loadWebhooks);
  const [selectedPlan, setSelectedPlan] = useState<"individual" | "team" | "enterprise">("team");
  const [usageCounter, setUsageCounter] = useState(
    typeof window === "undefined"
      ? { month: "", datasets: 0, apiRequests: 0, exports: 0, users: 1, storageBytes: 0 }
      : getUsageCounter("local"),
  );

  useEffect(() => {
    const loaded = loadOrganizations();
    setOrganizations(loaded);
    const active = loadActiveOrganizationId();
    setActiveOrganizationId(
      active && loaded.some((item) => item.id === active) ? active : (loaded[0]?.id ?? ""),
    );
    if (user) {
      void listOrganizationsCloud()
        .then((cloudOrganizations) => {
          if (cloudOrganizations.length === 0) return;
          const merged = cloudOrganizations.map((item) => ({
            id: item.id,
            name: item.name,
            slug: item.slug,
            role: "owner" as EnterpriseRole,
            members: [],
            updatedAt: item.updated_at,
          }));
          persistOrganizations(merged, merged[0]?.id);
        })
        .catch((error) => {
          toast.warning(
            error instanceof Error
              ? error.message
              : t(
                  "Molnorganisationer kunde inte laddas.",
                  "Cloud organizations could not be loaded.",
                ),
          );
        });
    }
  }, [listOrganizationsCloud, t, user]);

  const activeOrganization = organizations.find((item) => item.id === activeOrganizationId) ?? null;

  const persistOrganizations = (next: EnterpriseOrganization[], activeId?: string) => {
    setOrganizations(next);
    saveOrganizations(next);
    if (activeId) {
      setActiveOrganizationId(activeId);
      saveActiveOrganizationId(activeId);
    }
  };

  const createOrganization = async () => {
    const name = organizationName.trim();
    if (!name) return;
    const slug =
      name
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "") || `org-${Date.now()}`;
    let organizationId = `org_${Date.now()}_${Math.floor(Math.random() * 9999)}`;
    if (user) {
      try {
        const created = await createOrganizationCloud({ data: { name, slug } });
        organizationId = created.id;
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : t(
                "Organisationen kunde inte skapas i molnet.",
                "The organization could not be created in the cloud.",
              ),
        );
        return;
      }
    }
    const organization: EnterpriseOrganization = {
      id: organizationId,
      name,
      slug,
      role: "owner",
      members: [
        {
          id: `member_${Date.now()}`,
          name: user?.email?.split("@")[0] ?? (lang === "sv" ? "Ägare" : "Owner"),
          email: user?.email ?? "local-owner@example.test",
          role: "owner",
          status: "active",
          addedAt: new Date().toISOString(),
        },
      ],
      updatedAt: new Date().toISOString(),
    };
    persistOrganizations([organization, ...organizations], organization.id);
    appendEnterpriseAudit({
      organizationId: organization.id,
      actor: user?.email ?? "local-owner",
      action: "organization_created",
      targetType: "organization",
      targetId: organization.id,
      details: { name, description: organizationDescription },
    });
    setAuditEntries(loadEnterpriseAudit());
    setOrganizationName("");
    setOrganizationDescription("");
  };

  const inviteMember = () => {
    if (
      !activeOrganization ||
      !memberEmail.trim() ||
      !canManageOrganization(activeOrganization.role)
    )
      return;
    const email = memberEmail.trim().toLowerCase();
    if (activeOrganization.members.some((member) => member.email.toLowerCase() === email)) return;
    const member: EnterpriseMember = {
      id: `member_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
      name: email.split("@")[0] || email,
      email,
      role: memberRole,
      status: "invited",
      addedAt: new Date().toISOString(),
    };
    const next = organizations.map((organization) =>
      organization.id === activeOrganization.id
        ? {
            ...organization,
            members: [...organization.members, member],
            updatedAt: new Date().toISOString(),
          }
        : organization,
    );
    persistOrganizations(next);
    appendEnterpriseAudit({
      organizationId: activeOrganization.id,
      actor: user?.email ?? "local-owner",
      action: "member_invited",
      targetType: "organization_member",
      targetId: member.id,
      details: { email, role: memberRole },
    });
    setAuditEntries(loadEnterpriseAudit());
    setMemberEmail("");
  };

  return (
    <div className="route-view space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          {t("Inställningar", "Settings")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t(
            "Anpassa språk, färgtema och konto.",
            "Customize language, appearance theme, and account.",
          )}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-display text-base">{t("Språk", "Language")}</CardTitle>
            <CardDescription>
              {t("Välj gränssnittsspråk.", "Choose interface language.")}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Button variant={lang === "sv" ? "default" : "outline"} onClick={() => setLang("sv")}>
              Svenska
            </Button>
            <Button variant={lang === "en" ? "default" : "outline"} onClick={() => setLang("en")}>
              English
            </Button>
          </CardContent>
        </Card>

        {activeOrganization && (
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">
                {t("Organisationshistorik", "Organization audit history")}
              </CardTitle>
              <CardDescription>
                {t(
                  "Ändringar och administratörsaktivitet för den aktiva organisationen.",
                  "Changes and administrator activity for the active organization.",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {auditEntries.filter((entry) => entry.organizationId === activeOrganization.id)
                .length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t("Ingen historik ännu.", "No history yet.")}
                </p>
              ) : (
                auditEntries
                  .filter((entry) => entry.organizationId === activeOrganization.id)
                  .slice(0, 25)
                  .map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-start justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm"
                    >
                      <div>
                        <div className="font-medium">{entry.action}</div>
                        <div className="text-xs text-muted-foreground">
                          {entry.actor} · {entry.targetType}
                        </div>
                      </div>
                      <time className="shrink-0 text-xs text-muted-foreground">
                        {new Date(entry.createdAt).toLocaleString(
                          lang === "sv" ? "sv-SE" : "en-US",
                        )}
                      </time>
                    </div>
                  ))
              )}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="font-display text-base">{t("Utseende", "Appearance")}</CardTitle>
            <CardDescription>
              {t("Växla mellan ljust och mörkt tema.", "Switch between light and dark mode.")}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Button
              variant={theme === "light" ? "default" : "outline"}
              onClick={() => setTheme("light")}
            >
              {t("Ljust", "Light")}
            </Button>
            <Button
              variant={theme === "dark" ? "default" : "outline"}
              onClick={() => setTheme("dark")}
            >
              {t("Mörkt", "Dark")}
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-base">
            {t("Datasäkerhet & exportpolicy", "Data security & export policy")}
          </CardTitle>
          <CardDescription>
            {t(
              "Blockera riktiga personuppgifter, begränsa länder och registrera alla exporter.",
              "Block real PII, restrict countries and record every export.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                const policy: DataPolicy = {
                  id: `policy_${Date.now()}`,
                  name:
                    lang === "sv"
                      ? "Standardpolicy för syntetisk data"
                      : "Default synthetic data policy",
                  enabled: true,
                  requireSyntheticData: true,
                  blockRealPii: true,
                  blockedFields: ["ssn", "national_id", "passport", "credit_card"],
                  allowedCountries: ["SE", "NO", "DK", "FI", "DE", "GB", "US"],
                  updatedAt: new Date().toISOString(),
                };
                const next = [policy, ...dataPolicies];
                setDataPolicies(next);
                saveDataPolicies(next);
              }}
              disabled={dataPolicies.length > 0}
            >
              {t("Aktivera standardpolicy", "Enable default policy")}
            </Button>
          </div>
          {dataPolicies.map((policy) => (
            <div
              key={policy.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3"
            >
              <div>
                <div className="font-medium">{policy.name}</div>
                <div className="text-xs text-muted-foreground">
                  {t("Syntetisk data", "Synthetic data")}:{" "}
                  {policy.requireSyntheticData ? "ON" : "OFF"} · PII:{" "}
                  {policy.blockRealPii ? "BLOCK" : "OFF"}
                </div>
              </div>
              <Badge variant={policy.enabled ? "secondary" : "outline"}>
                {policy.enabled ? t("Aktiv", "Active") : t("Avaktiverad", "Disabled")}
              </Badge>
            </div>
          ))}
          {exportAudit.length > 0 && (
            <div className="space-y-2 border-t border-border pt-3">
              <p className="text-sm font-medium">
                {t("Senaste exportkontroller", "Recent export audit")}
              </p>
              {exportAudit.slice(0, 10).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-3 rounded-md bg-surface-subtle px-3 py-2 text-sm"
                >
                  <span>
                    {entry.exportFormat.toUpperCase()} · {entry.recordCount} {t("rader", "rows")} ·{" "}
                    {entry.environment}
                  </span>
                  <Badge variant={entry.policyResult === "passed" ? "secondary" : "destructive"}>
                    {entry.policyResult === "passed"
                      ? t("Godkänd", "Passed")
                      : t("Blockerad", "Blocked")}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-base">
            {t("Integrationer", "Integrations")}
          </CardTitle>
          <CardDescription>
            {t(
              "Konfigurera kopplingar till befintliga QA- och samarbetsverktyg.",
              "Configure connections to existing QA and collaboration tools.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {INTEGRATION_DEFINITIONS.map((definition) => {
            const configured = integrations.find((item) => item.id === definition.id);
            return (
              <div
                key={definition.id}
                className="flex items-center justify-between gap-3 rounded-md border border-border p-3"
              >
                <div>
                  <div className="font-medium">{definition.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {definition.scopes.join(", ")}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant={configured?.enabled ? "default" : "outline"}
                  onClick={() => {
                    const next = integrations.filter((item) => item.id !== definition.id);
                    next.push({
                      id: definition.id,
                      name: definition.name,
                      enabled: !(configured?.enabled ?? false),
                      baseUrl: configured?.baseUrl ?? "",
                      projectKey: configured?.projectKey ?? "",
                      webhookUrl: configured?.webhookUrl ?? "",
                      scopes: definition.scopes,
                      updatedAt: new Date().toISOString(),
                    });
                    setIntegrations(next);
                    saveIntegrations(next);
                  }}
                >
                  {configured?.enabled ? t("Aktiv", "Enabled") : t("Aktivera", "Enable")}
                </Button>
              </div>
            );
          })}
        </CardContent>
        <CardContent className="border-t border-border pt-4">
          <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
            <div className="space-y-1.5">
              <Label>{t("Webhook-endpoint", "Webhook endpoint")}</Label>
              <Input
                id="integration-webhook"
                placeholder="https://example.test/hooks/dataforge"
                onChange={(event) => {
                  const endpoint = event.target.value.trim();
                  setWebhooks((current) => {
                    const existing = current[0];
                    const next: IntegrationWebhook = existing
                      ? { ...existing, endpoint, updatedAt: new Date().toISOString() }
                      : {
                          id: `webhook_${Date.now()}`,
                          provider: "ci",
                          name: "CI webhook",
                          endpoint,
                          secret: "",
                          enabled: true,
                          retryCount: 0,
                          lastStatus: "never",
                          lastAttemptAt: null,
                          createdAt: new Date().toISOString(),
                          updatedAt: new Date().toISOString(),
                        };
                    saveWebhooks([next, ...current.filter((item) => item.id !== next.id)]);
                    return [next, ...current.filter((item) => item.id !== next.id)];
                  });
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("HMAC-hemlighet", "HMAC secret")}</Label>
              <Input
                type="password"
                placeholder="••••••••"
                onChange={(event) => {
                  const secret = event.target.value;
                  setWebhooks((current) => {
                    const next = current.map((item, index) =>
                      index === 0 ? { ...item, secret, updatedAt: new Date().toISOString() } : item,
                    );
                    saveWebhooks(next);
                    return next;
                  });
                }}
              />
            </div>
            <Button
              className="md:mt-6"
              variant="outline"
              onClick={async () => {
                const webhook = webhooks[0];
                if (!webhook?.endpoint) {
                  toast.warning(
                    t("Ange en webhook-endpoint först.", "Enter a webhook endpoint first."),
                  );
                  return;
                }
                const result = await testAndSendWebhook(webhook, {
                  event: "dataforge.test",
                  createdAt: new Date().toISOString(),
                });
                const next = webhooks.map((item, index) =>
                  index === 0
                    ? {
                        ...item,
                        lastStatus: result.success ? ("success" as const) : ("failed" as const),
                        lastAttemptAt: new Date().toISOString(),
                        retryCount: item.retryCount + (result.success ? 0 : 1),
                        updatedAt: new Date().toISOString(),
                      }
                    : item,
                );
                saveWebhooks(next);
                setWebhooks(next);
                toast[result.success ? "success" : "error"](
                  result.success
                    ? t("Webhook levererad.", "Webhook delivered.")
                    : t("Webhook kunde inte levereras.", "Webhook delivery failed."),
                );
              }}
            >
              {t("Testa webhook", "Test webhook")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-base">
            {t("Plan & användningsgränser", "Plan & usage limits")}
          </CardTitle>
          <CardDescription>
            {t(
              "Översikt av kapacitet för individ, team och enterprise.",
              "Capacity overview for individual, team and enterprise.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-3">
          {COMMERCIAL_PLANS.map((plan) => (
            <button
              type="button"
              key={plan.id}
              aria-pressed={selectedPlan === plan.id}
              onClick={() => setSelectedPlan(plan.id)}
              className={`rounded-lg border p-4 text-left ${selectedPlan === plan.id ? "border-primary bg-primary/5" : "border-border"}`}
            >
              <div className="font-display font-semibold">{plan.name}</div>
              <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                <div>
                  {t("Arbetsytor", "Workspaces")}: {plan.workspaces === -1 ? "∞" : plan.workspaces}
                </div>
                <div>
                  {t("Användare", "Users")}: {plan.users === -1 ? "∞" : plan.users}
                </div>
                <div>
                  {t("Dataset/mån", "Datasets/month")}:{" "}
                  {plan.datasetsPerMonth === -1 ? "∞" : plan.datasetsPerMonth}
                </div>
                <div>
                  {t("Lagring", "Retention")}:{" "}
                  {plan.retentionDays === -1 ? "∞" : `${plan.retentionDays} d`}
                </div>
              </div>
            </button>
          ))}
        </CardContent>
        <CardContent className="grid gap-3 border-t border-border pt-4 sm:grid-cols-4">
          {[
            [t("Dataset denna månad", "Datasets this month"), usageCounter.datasets],
            [t("API-anrop", "API requests"), usageCounter.apiRequests],
            [t("Exporter", "Exports"), usageCounter.exports],
            [t("Lagring", "Storage"), `${Math.round(usageCounter.storageBytes / 1024)} KB`],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-md bg-surface-subtle p-3">
              <div className="text-xs text-muted-foreground">{label}</div>
              <div className="mt-1 font-display text-xl font-semibold">{value}</div>
            </div>
          ))}
          <Button
            variant="outline"
            className="sm:col-span-4"
            onClick={() => {
              incrementUsage("local", "datasets");
              incrementUsage("local", "exports");
              setUsageCounter(getUsageCounter("local"));
              toast.success(t("Användning uppdaterad.", "Usage updated."));
            }}
          >
            {t("Simulera användning", "Simulate usage")}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-base">
            {t("Enterprise-driftsläge", "Enterprise runtime")}
          </CardTitle>
          <CardDescription>
            {t(
              "Förbered för SSO, SCIM, kundnycklar, regional lagring och isolering.",
              "Prepare for SSO, SCIM, customer keys, regional storage and isolation.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            [t("SSO", "SSO"), enterpriseRuntime.ssoEnabled],
            [t("SAML", "SAML"), enterpriseRuntime.samlEnabled],
            [t("SCIM", "SCIM"), enterpriseRuntime.scimEnabled],
            [
              t("Kundhanterade nycklar", "Customer-managed keys"),
              enterpriseRuntime.customerManagedKeys,
            ],
            [t("Backup", "Backup"), enterpriseRuntime.backupEnabled],
          ].map(([label, enabled]) => (
            <div
              key={String(label)}
              className="flex items-center justify-between rounded-md border border-border p-3 text-sm"
            >
              <span>{label}</span>
              <Badge variant={enabled ? "secondary" : "outline"}>{enabled ? "ON" : "OFF"}</Badge>
            </div>
          ))}
          <div className="rounded-md border border-border p-3 text-sm sm:col-span-2">
            {t("Region", "Region")}: <strong>{enterpriseRuntime.region}</strong>
          </div>
          <div className="rounded-md border border-border p-3 text-sm sm:col-span-2">
            {t("Isolering", "Isolation")}: <strong>{enterpriseRuntime.tenantIsolation}</strong>
          </div>
          <div className="sm:col-span-4">
            <Button
              variant="outline"
              onClick={() => {
                window.localStorage.setItem(
                  "dataforge:enterprise-runtime",
                  JSON.stringify(enterpriseRuntime),
                );
                toast.success(
                  t("Enterprise-konfiguration sparad.", "Enterprise runtime configuration saved."),
                );
              }}
            >
              {t("Spara driftkonfiguration", "Save runtime configuration")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-base">
            {t("Branschprofil", "Industry profile")}
          </CardTitle>
          <CardDescription>
            {t(
              "Välj en mall för relevanta fält, regler och rapporter.",
              "Choose a template for relevant fields, rules and reports.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {DOMAIN_PROFILES.map((profile) => {
              const active = activeDomainProfile === profile.id;
              return (
                <button
                  key={profile.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setActiveDomainProfile(profile.id);
                    window.localStorage.setItem("dataforge:active-domain-profile", profile.id);
                  }}
                  className={`rounded-lg border p-3 text-left ${active ? "border-primary bg-primary/5" : "border-border hover:bg-accent"}`}
                >
                  <span className="block font-medium">
                    {lang === "sv" ? profile.nameSv : profile.nameEn}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {profile.fields.slice(0, 3).join(" · ")}
                  </span>
                </button>
              );
            })}
          </div>
          {(() => {
            const profile =
              DOMAIN_PROFILES.find((item) => item.id === activeDomainProfile) ?? DOMAIN_PROFILES[0];
            if (!profile) return null;
            return (
              <div className="rounded-md bg-surface-subtle p-3 text-sm">
                <div className="font-medium">
                  {profile.reportTemplate}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {profile.rules.join(" · ")}
                </div>
              </div>
            );
          })()}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-display text-base">
            <Building2 className="h-4 w-4 text-primary" />
            {t("Organisationer & projektåtkomst", "Organizations & project access")}
          </CardTitle>
          <CardDescription>
            {t(
              "Skapa en organisation, bjud in teammedlemmar och tilldela enterprise-roller.",
              "Create an organization, invite team members and assign enterprise roles.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
            <div className="space-y-1.5">
              <Label htmlFor="organization-name">
                {t("Organisationsnamn", "Organization name")}
              </Label>
              <Input
                id="organization-name"
                value={organizationName}
                onChange={(event) => setOrganizationName(event.target.value)}
                placeholder={t("Exempel AB QA", "Example Inc QA")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="organization-description">{t("Beskrivning", "Description")}</Label>
              <Textarea
                id="organization-description"
                value={organizationDescription}
                onChange={(event) => setOrganizationDescription(event.target.value)}
                className="min-h-9"
              />
            </div>
            <Button
              className="md:mt-6"
              onClick={createOrganization}
              disabled={!organizationName.trim()}
            >
              {t("Skapa organisation", "Create organization")}
            </Button>
          </div>

          {organizations.length > 0 && (
            <div className="space-y-4 border-t border-border pt-4">
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{t("Aktiv organisation", "Active organization")}</Label>
                  <Select
                    value={activeOrganizationId}
                    onValueChange={(id) => {
                      setActiveOrganizationId(id);
                      saveActiveOrganizationId(id);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {organizations.map((organization) => (
                        <SelectItem key={organization.id} value={organization.id}>
                          {organization.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {activeOrganization && (
                  <div className="flex items-end gap-2 pb-1">
                    <Badge variant="secondary" className="gap-1">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {lang === "sv"
                        ? ENTERPRISE_ROLE_LABELS[activeOrganization.role].sv
                        : ENTERPRISE_ROLE_LABELS[activeOrganization.role].en}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      /{activeOrganization.slug}
                    </span>
                  </div>
                )}
              </div>

              {activeOrganization && canManageOrganization(activeOrganization.role) && (
                <div className="grid gap-3 rounded-lg bg-surface-subtle p-3 md:grid-cols-[minmax(0,1fr)_180px_auto]">
                  <div className="space-y-1.5">
                    <Label htmlFor="member-email">{t("E-postadress", "Email address")}</Label>
                    <Input
                      id="member-email"
                      type="email"
                      value={memberEmail}
                      onChange={(event) => setMemberEmail(event.target.value)}
                      placeholder="teammate@example.test"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>{t("Roll", "Role")}</Label>
                    <Select
                      value={memberRole}
                      onValueChange={(value) => setMemberRole(value as EnterpriseRole)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(
                          [
                            "administrator",
                            "test_lead",
                            "tester",
                            "developer",
                            "viewer",
                          ] as EnterpriseRole[]
                        ).map((role) => (
                          <SelectItem key={role} value={role}>
                            {lang === "sv"
                              ? ENTERPRISE_ROLE_LABELS[role].sv
                              : ENTERPRISE_ROLE_LABELS[role].en}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button className="md:mt-6" onClick={inviteMember} disabled={!memberEmail.trim()}>
                    <UserPlus className="mr-1.5 h-4 w-4" />
                    {t("Bjud in", "Invite")}
                  </Button>
                </div>
              )}

              {activeOrganization && (
                <div className="space-y-2">
                  {activeOrganization.members.map((member) => (
                    <div
                      key={member.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-sm"
                    >
                      <div>
                        <div className="font-medium">{member.name}</div>
                        <div className="text-xs text-muted-foreground">{member.email}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={member.status === "active" ? "secondary" : "outline"}>
                          {t(
                            member.status === "active" ? "Aktiv" : "Inbjuden",
                            member.status === "active" ? "Active" : "Invited",
                          )}
                        </Badge>
                        <Badge variant="outline">
                          {lang === "sv"
                            ? ENTERPRISE_ROLE_LABELS[member.role].sv
                            : ENTERPRISE_ROLE_LABELS[member.role].en}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-base">
            {t("Introduktion", "Onboarding")}
          </CardTitle>
          <CardDescription>
            {t(
              "Ändra din rekommenderade roll eller visa introduktionen igen.",
              "Change your recommended role or show the introduction again.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="outline"
            onClick={() => {
              window.localStorage.removeItem("dataforge:onboarding-complete");
              window.dispatchEvent(new Event("dataforge:open-onboarding"));
            }}
          >
            {t("Starta om introduktionen", "Restart onboarding")}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-base">
            {t("Konto & Molnsynk", "Account & Cloud Sync")}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-muted-foreground">
            {user
              ? `${t("Inloggad som", "Signed in as")} ${user.email}`
              : t("Inte inloggad (lokalt läge).", "Not signed in (local mode).")}
          </div>
          {user ? (
            <Button variant="outline" onClick={() => void signOut()}>
              {t("Logga ut", "Sign out")}
            </Button>
          ) : (
            <Button onClick={() => setAuthModalOpen(true)}>{t("Logga in", "Sign in")}</Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
