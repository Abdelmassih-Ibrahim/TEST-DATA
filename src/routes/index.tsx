import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Database, KeyRound, Layers, ShieldCheck, Star, Wand2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";
import { getCloudOverview } from "@/lib/cloud.functions";
import type { GeneratorCategory, GeneratorConfig } from "@/lib/generator/types";
import { useAppPrefs } from "@/lib/i18n";
import { useWorkspace } from "@/lib/workspace-store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard — DataForge Synthetic Data Generator" },
      { name: "description", content: "Overview of synthetic datasets, saved configurations, and quick generator actions." },
      { property: "og:title", content: "Dashboard — DataForge Synthetic Data Generator" },
      { property: "og:description", content: "Overview of synthetic datasets, saved configurations, and quick generator actions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardPage,
});

const QUICK_CATS: Array<{ id: GeneratorCategory; sv: string; en: string }> = [
  { id: "personal", sv: "Persondata", en: "Personal" },
  { id: "company", sv: "Företag", en: "Company" },
  { id: "financial", sv: "Finans", en: "Financial" },
  { id: "ecommerce", sv: "E-handel", en: "E-commerce" },
  { id: "hr", sv: "HR", en: "HR" },
  { id: "technical", sv: "Teknisk", en: "Technical" },
];

function DashboardPage() {
  const { lang, t } = useAppPrefs();
  const { user, setAuthModalOpen } = useAuth();
  const { applyCategory, loadPartialConfig, localDatasets, localConfigs } = useWorkspace();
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">{t("Översikt", "Dashboard")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("Generera, hantera och exportera 100 % syntetisk testdata.", "Generate, manage, and export 100% synthetic test data.")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!user && (
            <Button variant="outline" onClick={() => setAuthModalOpen(true)}>
              {t("Logga in för molnsynk", "Sign in to sync")}
            </Button>
          )}
          <Button asChild>
            <Link to="/generate">
              <Wand2 className="mr-1.5 h-4 w-4" />
              {t("Ny generering", "New generation")}
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">{t("Genererade dataset", "Generated datasets")}</CardTitle>
            <Database className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="font-display text-2xl font-semibold">{datasets.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">{t("Syntetiska rader", "Synthetic records")}</CardTitle>
            <Layers className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="font-display text-2xl font-semibold">{totalRows.toLocaleString()}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">{t("Sparade konfigurationer", "Saved configs")}</CardTitle>
            <Star className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="font-display text-2xl font-semibold">{configs.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">{t("Aktiva API-nycklar", "Active API keys")}</CardTitle>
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
            <CardTitle className="font-display text-base">{t("Dataset per kategori", "Datasets by category")}</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="datasets" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="font-display text-base">{t("Snabbstarta kategori", "Quick launch")}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2">
            {QUICK_CATS.map((cat) => (
              <Button key={cat.id} variant="outline" className="justify-start" onClick={() => launchCategory(cat.id)}>
                {lang === "sv" ? cat.sv : cat.en}
              </Button>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="font-display text-base">{t("Senaste genereringar", "Recent datasets")}</CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link to="/datasets">{t("Visa alla", "View all")}</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {datasets.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">
                {t("Inga genererade dataset än. Skapa ditt första i generatorn.", "No datasets yet. Generate your first in the generator.")}
              </p>
            ) : (
              datasets.slice(0, 5).map((ds) => (
                <div key={ds.id} className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{ds.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {ds.record_count} {t("rader", "rows")} · {ds.format ?? "preview"}
                    </div>
                  </div>
                  <Badge variant="secondary">{ds.category}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="font-display text-base">{t("Favoritkonfigurationer", "Favorite configurations")}</CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link to="/templates">{t("Mallar", "Templates")}</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {favorites.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">
                {t("Stjärnmarkera en konfiguration under Mina dataset för snabb åtkomst.", "Star a configuration in My Datasets for quick access.")}
              </p>
            ) : (
              favorites.map((cfg) => (
                <div key={cfg.id} className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{cfg.name}</div>
                    <div className="text-xs text-muted-foreground">{cfg.category}</div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      loadPartialConfig(cfg.category as GeneratorCategory, cfg.config as Partial<GeneratorConfig>);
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
      </div>

      <div className="flex items-center gap-2 rounded-lg border border-border bg-surface-subtle px-4 py-3 text-xs text-muted-foreground">
        <ShieldCheck className="h-4 w-4 shrink-0 text-success" />
        <span>
          {t(
            "Alla e-postadresser använder reserverade RFC-domäner (.example, .test) och inga riktiga personnummer eller personuppgifter genereras.",
            "All email addresses use reserved RFC domains (.example, .test) and zero real personal IDs or PII are ever generated.",
          )}
        </span>
      </div>
    </div>
  );
}
