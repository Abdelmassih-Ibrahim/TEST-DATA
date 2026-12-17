import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  ArrowRight,
  Briefcase,
  Building2,
  Code2,
  CreditCard,
  Clock3,
  Database,
  Dices,
  KeyRound,
  Layers,
  ShieldCheck,
  ShoppingBag,
  Star,
  Users,
  ClipboardCheck,
  PlugZap,
  FolderOpen,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";
import { getCloudOverview } from "@/lib/cloud.functions";
import { getGeneratorCategoryLabel } from "@/lib/generator/types";
import type { GeneratorCategory, GeneratorConfig } from "@/lib/generator/types";
import { useAppPrefs } from "@/lib/i18n";
import { useWorkspace } from "@/lib/workspace-store";
import { PremiumDashboard } from "@/components/PremiumWorkspace";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DataForge — Quality Engineering Workspace" },
      {
        name: "description",
        content:
          "A connected quality engineering workspace for synthetic data, testing and release evidence.",
      },
      { property: "og:title", content: "DataForge — Quality Engineering Workspace" },
      {
        property: "og:description",
        content:
          "A connected quality engineering workspace for synthetic data, testing and release evidence.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardPage,
});

const QUICK_CATS: Array<{
  id: GeneratorCategory;
  sv: string;
  en: string;
  icon: typeof Users;
}> = [
  { id: "personal", sv: "Persondata", en: "Personal", icon: Users },
  { id: "company", sv: "Företag", en: "Company", icon: Building2 },
  { id: "financial", sv: "Finans", en: "Financial", icon: CreditCard },
  { id: "ecommerce", sv: "E-handel", en: "E-commerce", icon: ShoppingBag },
  { id: "hr", sv: "HR", en: "HR", icon: Briefcase },
  { id: "technical", sv: "Teknisk", en: "Technical", icon: Code2 },
  { id: "saas", sv: "SaaS", en: "SaaS", icon: Layers },
  { id: "logistics", sv: "Logistik", en: "Logistics", icon: Database },
  { id: "support", sv: "Support", en: "Support", icon: Users },
  { id: "api_events", sv: "API-events", en: "API events", icon: Code2 },
];

function DashboardPage() {
  const { lang, t } = useAppPrefs();
  const { user } = useAuth();
  const {
    applyCategory,
    loadPartialConfig,
    localDatasets,
    localConfigs,
    activityLog,
    activeProject,
  } = useWorkspace();
  const navigate = useNavigate();

  const cloudQuery = useQuery({
    queryKey: ["cloud-overview", user?.id],
    queryFn: () => getCloudOverview(),
    enabled: Boolean(user),
  });

  const datasets = user ? (cloudQuery.data?.datasets ?? []) : localDatasets;
  const configs = user ? (cloudQuery.data?.configurations ?? []) : localConfigs;
  const apiKeysCount = user ? (cloudQuery.data?.apiKeys.length ?? 0) : 0;
  const totalRows = datasets.reduce((sum, d) => sum + (d.record_count ?? 0), 0);
  const favorites = configs.filter((c) => c.favorite).slice(0, 4);

  const chartData = QUICK_CATS.map((cat) => ({
    name: lang === "sv" ? cat.sv : cat.en,
    datasets: datasets.filter((d) => d.category === cat.id).length,
  }));

  const launchCategory = (cat: GeneratorCategory) => {
    applyCategory(cat);
    void navigate({ to: "/generate" });
  };

  return (
    <div className="route-view space-y-6">
      <section className="industrial-grid relative isolate overflow-hidden rounded-lg border border-border bg-gradient-to-br from-primary/10 via-card to-card p-5 sm:p-8 lg:p-10">
        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative grid items-center gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="max-w-2xl">
            <Badge variant="secondary" className="mb-5 gap-1.5 px-2.5 py-1">
              <Database className="h-3.5 w-3.5 text-primary" />
              {t("Syntetisk data för utvecklingsteam", "Synthetic data for development teams")}
            </Badge>
            <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-4xl 2xl:text-5xl">
              {t("Quality engineering, under kontroll.", "Quality engineering, in control.")}
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
              {t(
                "Från syntetisk data till reproducerbara tester, spårbara defekter och releasebeslut — i en sammanhållen arbetsyta.",
                "From synthetic data to reproducible tests, traceable defects and release decisions — in one connected workspace.",
              )}
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Button asChild size="lg">
                <Link to="/generate">
                  <Dices className="mr-2 h-4 w-4" />
                  {t("Skapa testdata", "Generate test data")}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/templates">{t("Utforska mallar", "Explore templates")}</Link>
              </Button>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-success" />
                {t("Genereras från grunden", "Generated from scratch")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Database className="h-4 w-4 text-primary" />
                {t("Ingen uppladdning av kunddata", "No customer data uploads")}
              </span>
            </div>
          </div>

          <div className="mx-auto w-full max-w-lg rounded-xl border border-border/80 bg-background/85 p-4 shadow-xl shadow-primary/5 backdrop-blur sm:p-5">
            <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
              <div>
                <div className="font-display text-sm font-semibold">
                  {t("Exempeldata", "Sample data")}
                </div>
                <div className="mt-1 font-mono text-[11px] text-muted-foreground">
                  synthetic_customers · JSON
                </div>
              </div>
              <Badge variant="outline" className="shrink-0 border-success/40 text-success">
                <ShieldCheck className="mr-1 h-3.5 w-3.5" />
                {t("Syntetisk", "Synthetic")}
              </Badge>
            </div>
            <div className="mt-4 space-y-2 font-mono text-xs">
              <div className="grid grid-cols-[1fr_1.2fr] gap-3 px-2 text-[10px] uppercase tracking-wider text-muted-foreground">
                <span>{t("Kund-ID", "Customer ID")}</span>
                <span>{t("E-post", "Email")}</span>
              </div>
              {[
                ["SYN-CUS-00001", "alex.sample@example.test"],
                ["SYN-CUS-00002", "sam.test@example.test"],
                ["SYN-CUS-00003", "jordan.demo@example.test"],
              ].map(([id, email]) => (
                <div
                  key={id}
                  className="grid grid-cols-[1fr_1.2fr] gap-3 rounded-md bg-surface-subtle px-2 py-2.5"
                >
                  <span className="truncate text-primary">{id}</span>
                  <span className="truncate text-muted-foreground">{email}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs">
              <span className="text-muted-foreground">
                {t("Reserverad testdomän", "Reserved test domain")}
              </span>
              <span className="font-mono font-medium text-success">example.test</span>
            </div>
          </div>
        </div>
      </section>

      <PremiumDashboard />

      <section
        aria-labelledby="qa-overview-title"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        {[
          {
            title: t("QA-dataset", "QA datasets"),
            value: datasets.length,
            detail: t("Genererade under projektet", "Generated within project scope"),
          },
          {
            title: t("Testdata rader", "Test data rows"),
            value: totalRows.toLocaleString(),
            detail: t("Totalt syntetiska rader", "Total synthetic rows"),
          },
          {
            title: t("Konfigurationer", "Configurations"),
            value: configs.length,
            detail: t("Återanvändbara startval", "Reusable starting configurations"),
          },
          {
            title: t("Aktiv projektmiljö", "Active project environment"),
            value: activeProject.environment,
            detail: activeProject.name,
          },
        ].map((metric) => (
          <Card key={metric.title}>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                {metric.title}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="truncate font-display text-2xl font-semibold">{metric.value}</div>
              <p className="mt-1 truncate text-xs text-muted-foreground">{metric.detail}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <section aria-labelledby="start-task-title" className="space-y-3">
        <div>
          <h2 id="start-task-title" className="font-display text-xl font-semibold">
            {t("Vad vill du göra?", "What would you like to do?")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t(
              "Välj ett mål så öppnar vi rätt arbetsflöde.",
              "Choose a goal to open the right workflow.",
            )}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Link
            to="/generate"
            className="group rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Dices className="mb-3 h-5 w-5 text-primary" />
            <span className="block font-medium">{t("Skapa testdata", "Create test data")}</span>
            <span className="mt-1 block text-sm text-muted-foreground">
              {t(
                "Bygg ett dataset från grunden eller en mall.",
                "Build a dataset from scratch or a template.",
              )}
            </span>
          </Link>
          <Link
            to="/test-intelligence"
            className="group rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ClipboardCheck className="mb-3 h-5 w-5 text-primary" />
            <span className="block font-medium">
              {t("Planera eller köra QA", "Plan or run QA")}
            </span>
            <span className="mt-1 block text-sm text-muted-foreground">
              {t(
                "Hantera testplaner, testfall och resultat.",
                "Manage test plans, cases and results.",
              )}
            </span>
          </Link>
          <Link
            to="/api"
            className="group rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <PlugZap className="mb-3 h-5 w-5 text-primary" />
            <span className="block font-medium">
              {t("Ansluta via API", "Connect through the API")}
            </span>
            <span className="mt-1 block text-sm text-muted-foreground">
              {t(
                "Hitta API-nycklar och integrationshjälp.",
                "Find API keys and integration guidance.",
              )}
            </span>
          </Link>
          <Link
            to="/datasets"
            className="group rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <FolderOpen className="mb-3 h-5 w-5 text-primary" />
            <span className="block font-medium">
              {t("Fortsätta där jag slutade", "Continue where I left off")}
            </span>
            <span className="mt-1 block text-sm text-muted-foreground">
              {t(
                "Öppna sparade dataset och konfigurationer.",
                "Open saved datasets and configurations.",
              )}
            </span>
          </Link>
        </div>
      </section>

      <details className="group rounded-xl border border-border bg-card">
        <summary className="cursor-pointer list-none px-4 py-3 font-medium marker:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="flex items-center justify-between">
            {t("Visa detaljerad översikt och snabbstart", "Show detailed overview and quick start")}
            <span
              aria-hidden="true"
              className="text-muted-foreground transition-transform group-open:rotate-180"
            >
              ⌄
            </span>
          </span>
        </summary>
        <div className="space-y-6 border-t border-border p-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  {t("Genererade dataset", "Generated datasets")}
                </CardTitle>
                <Database className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="font-display text-2xl font-semibold">{datasets.length}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  {t("Syntetiska rader", "Synthetic records")}
                </CardTitle>
                <Layers className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="font-display text-2xl font-semibold">
                  {totalRows.toLocaleString()}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  {t("Sparade konfigurationer", "Saved configs")}
                </CardTitle>
                <Star className="h-4 w-4 text-warning" />
              </CardHeader>
              <CardContent>
                <div className="font-display text-2xl font-semibold">{configs.length}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  {t("Aktiva API-nycklar", "Active API keys")}
                </CardTitle>
                <KeyRound className="h-4 w-4 text-success" />
              </CardHeader>
              <CardContent>
                <div className="font-display text-2xl font-semibold">{apiKeysCount}</div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="font-display text-base">
                  {t("Dataset per kategori", "Datasets by category")}
                </CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10 }}
                      interval={0}
                      angle={-25}
                      textAnchor="end"
                      height={56}
                    />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="datasets" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="font-display text-base">
                  {t("Snabbstarta kategori", "Quick launch")}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-2">
                {QUICK_CATS.map((cat) => (
                  <Button
                    key={cat.id}
                    variant="outline"
                    className="justify-start"
                    onClick={() => launchCategory(cat.id)}
                  >
                    <cat.icon className="mr-2 h-4 w-4 text-primary" />
                    {lang === "sv" ? cat.sv : cat.en}
                  </Button>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </details>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="font-display text-base">
              {t("Senaste genereringar", "Recent datasets")}
            </CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link to="/datasets">{t("Visa alla", "View all")}</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {datasets.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">
                {t(
                  "Inga genererade dataset än. Skapa ditt första i generatorn.",
                  "No datasets yet. Generate your first in the generator.",
                )}
              </p>
            ) : (
              datasets.slice(0, 5).map((ds) => (
                <div
                  key={ds.id}
                  className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium">{ds.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {ds.record_count} {t("rader", "rows")} · {ds.format ?? "preview"}
                    </div>
                  </div>
                  <Badge variant="secondary">{getGeneratorCategoryLabel(ds.category, lang)}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="font-display text-base">
              {t("Favoritkonfigurationer", "Favorite configurations")}
            </CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link to="/templates">{t("Mallar", "Templates")}</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {favorites.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">
                {t(
                  "Stjärnmarkera en konfiguration under Mina dataset för snabb åtkomst.",
                  "Star a configuration in My Datasets for quick access.",
                )}
              </p>
            ) : (
              favorites.map((cfg) => (
                <div
                  key={cfg.id}
                  className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium">{cfg.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {getGeneratorCategoryLabel(cfg.category, lang)}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      loadPartialConfig(
                        cfg.category as GeneratorCategory,
                        cfg.config as Partial<GeneratorConfig>,
                      );
                      void navigate({ to: "/generate" });
                    }}
                  >
                    {t("Öppna", "Open")}
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="font-display text-base">
              {t("Senaste aktivitet", "Recent activity")}
            </CardTitle>
            <Clock3 className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="mb-3 rounded-md bg-surface-subtle px-3 py-2 text-xs text-muted-foreground">
              {t("Projekt", "Project")}:{" "}
              <span className="font-medium text-foreground">{activeProject.name}</span> ·{" "}
              {activeProject.environment}
            </div>
            {activityLog.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">
                {t("Aktiviteter visas när du börjar arbeta.", "Activity appears as you work.")}
              </p>
            ) : (
              activityLog.slice(0, 5).map((activity) => (
                <div
                  key={activity.id}
                  className="flex items-start justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium">
                      {t(
                        activity.type === "dataset_generated"
                          ? "Dataset genererat"
                          : "Dataset uppdaterat",
                        activity.title,
                      )}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">{activity.detail}</div>
                  </div>
                  <time
                    className="shrink-0 text-[11px] text-muted-foreground"
                    dateTime={activity.created_at}
                  >
                    {new Date(activity.created_at).toLocaleDateString()}
                  </time>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-border bg-surface-subtle px-4 py-3 text-xs text-muted-foreground">
        <ShieldCheck className="h-4 w-4 shrink-0 text-success" />
        <span>
          {t(
            "Alla e-postadresser använder reserverade RFC-domäner (.example, .test) och inga riktiga personnummer eller personuppgifter genereras. Syntetisk data är inte automatiskt GDPR-kompatibel i alla användningsfall.",
            "All email addresses use reserved RFC domains (.example, .test), and no real personal IDs or PII are generated. Synthetic data is not automatically GDPR-compliant in every use case.",
          )}
        </span>
      </div>
    </div>
  );
}
