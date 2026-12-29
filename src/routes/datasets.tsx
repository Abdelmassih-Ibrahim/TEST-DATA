import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  Copy,
  Play,
  Star,
  Trash2,
  Search,
  Database,
  SlidersHorizontal,
  Plus,
  SearchX,
  History,
  ArrowUpRight,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/lib/auth";
import {
  deleteConfigurationFn,
  deleteDatasetFn,
  getCloudOverview,
  saveConfigurationFn,
  toggleFavoriteConfigFn,
} from "@/lib/cloud.functions";
import { getGeneratorCategoryLabel } from "@/lib/generator/types";
import type { GeneratorCategory, GeneratorConfig } from "@/lib/generator/types";
import { readChaosReportFromConfig, stripChaosMetadata } from "@/lib/generator/quality";
import { useAppPrefs } from "@/lib/i18n";
import { useWorkspace, type LocalDatasetRecord } from "@/lib/workspace-store";
import { isGeneratorConfig } from "@/lib/test-intelligence/workflows";

export const Route = createFileRoute("/datasets")({
  head: () => ({
    meta: [
      { title: "My Datasets — DataForge" },
      {
        name: "description",
        content: "Manage saved synthetic data configurations and generation history.",
      },
      { property: "og:title", content: "My Datasets — DataForge" },
      {
        property: "og:description",
        content: "Manage saved synthetic data configurations and generation history.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DatasetsPage,
});

function DatasetsPage() {
  const { t, lang } = useAppPrefs();
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const {
    readOnly,
    isHydrated,
    loadPartialConfig,
    localConfigs,
    localDatasets,
    saveLocalConfig,
    toggleLocalFavorite,
    deleteLocalConfig,
    deleteLocalDataset,
    updateDatasetLifecycle,
  } = useWorkspace();

  const cloudQuery = useQuery({
    queryKey: ["cloud-overview", user?.id],
    queryFn: () => getCloudOverview(),
    enabled: Boolean(user),
  });

  const toggleFav = useServerFn(toggleFavoriteConfigFn);
  const deleteCfg = useServerFn(deleteConfigurationFn);
  const saveCfg = useServerFn(saveConfigurationFn);
  const deleteDs = useServerFn(deleteDatasetFn);

  const [query, setQuery] = useState("");
  const [pending, setPending] = useState<{
    name: string;
    id: string;
    type: "history" | "configs";
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const configs = user ? (cloudQuery.data?.configurations ?? []) : localConfigs;
  const history = user ? (cloudQuery.data?.datasets ?? []) : localDatasets;

  const openInGenerator = (category: string, cfg: unknown) => {
    const generatorConfig = stripChaosMetadata(cfg);
    if (!isGeneratorConfig(generatorConfig) || generatorConfig.category !== category) {
      toast.error(
        t(
          "Den sparade datasetkonfigurationen är ogiltig.",
          "The saved dataset configuration is invalid.",
        ),
      );
      return;
    }
    loadPartialConfig(category, generatorConfig);
    void navigate({ to: "/generate" });
  };

  const handleToggleFav = async (id: string, current: boolean) => {
    if (user) {
      await toggleFav({ data: { id, favorite: !current } });
      void queryClient.invalidateQueries({ queryKey: ["cloud-overview"] });
    } else {
      toggleLocalFavorite(id);
    }
  };

  const handleDuplicate = async (name: string, category: string, cfg: unknown) => {
    if (user) {
      await saveCfg({
        data: {
          name: `${name} (${t("kopia", "copy")})`,
          category: category as GeneratorCategory,
          config: (cfg ?? {}) as Record<string, unknown>,
        },
      });
      void queryClient.invalidateQueries({ queryKey: ["cloud-overview"] });
    } else {
      if (!saveLocalConfig(`${name} (${t("kopia", "copy")})`, cfg as GeneratorConfig)) return;
    }
    toast.success(t("Konfiguration duplicerad.", "Configuration duplicated."));
  };

  const handleDeleteConfig = async (id: string) => {
    if (user) {
      await deleteCfg({ data: { id } });
      void queryClient.invalidateQueries({ queryKey: ["cloud-overview"] });
    } else {
      if (!deleteLocalConfig(id)) return;
    }
    toast.success(t("Konfiguration borttagen.", "Configuration deleted."));
  };

  const handleDeleteDataset = async (id: string) => {
    if (user) {
      await deleteDs({ data: { id } });
      void queryClient.invalidateQueries({ queryKey: ["cloud-overview"] });
    } else {
      if (!deleteLocalDataset(id)) return;
    }
    toast.success(t("Historikpost borttagen.", "History entry deleted."));
  };

  const perform = async (action: () => Promise<void>) => {
    if (busy || readOnly) return;
    setBusy(true);
    try {
      await action();
    } catch {
      toast.error(
        t("Kunde inte spara ändringen. Försök igen.", "Could not save your change. Try again."),
      );
    } finally {
      setBusy(false);
    }
  };
  const filter = (item: { name: string; category: string }) =>
    [item.name, item.category, getGeneratorCategoryLabel(item.category, lang)].some((text) =>
      text.toLowerCase().includes(query.trim().toLowerCase()),
    );
  const saved = configs
    .filter(filter)
    .sort(
      (a, b) => Number(b.favorite) - Number(a.favorite) || b.updated_at.localeCompare(a.updated_at),
    );
  const datasets = history.filter(filter);
  const date = (timestamp: string) =>
    new Date(timestamp).toLocaleString(lang, { dateStyle: "medium", timeStyle: "short" });
  const empty = (kind: "configs" | "history") => {
    const Icon = query ? SearchX : kind === "history" ? Database : SlidersHorizontal;
    return (
      <div className="flex flex-col items-center rounded-lg border bg-card px-6 py-14 text-center">
        <span className="mb-4 grid size-14 place-items-center rounded-xl bg-sidebar-accent text-sidebar-accent-foreground">
          <Icon className="size-6" />
        </span>
        <h2 className="text-xl font-semibold">
          {query
            ? t("Inga träffar", "No matches")
            : kind === "history"
              ? t("Inga dataset ännu", "No datasets yet")
              : t("Inga sparade inställningar", "No saved settings")}
        </h2>
        <p className="mt-2 mb-5 max-w-sm text-sm leading-6 text-muted-foreground">
          {query
            ? t(
                "Sök efter ett annat namn eller en annan datatyp.",
                "Try a different name or data type.",
              )
            : kind === "history"
              ? t(
                  "Här kan du öppna tidigare genereringar och följa vilka dataset som har använts i tester.",
                  "Reopen previous generations and track the datasets used in your tests.",
                )
              : t(
                  "Välj Spara i generatorn för att återanvända dina inställningar.",
                  "Choose Save in the generator to reuse your settings.",
                )}
        </p>
        {query ? (
          <Button variant="outline" onClick={() => setQuery("")}>
            {t("Rensa sökning", "Clear search")}
          </Button>
        ) : (
          <Button asChild variant="outline">
            <Link to="/templates">
              {t("Välj en mall", "Choose a template")}
              <ArrowUpRight />
            </Link>
          </Button>
        )}
      </div>
    );
  };

  return (
    <div className="route-view space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1>{t("Mina dataset", "My datasets")}</h1>
          <p className="text-sm text-muted-foreground">
            {user
              ? t(
                  "Historik och inställningar för ditt molnkonto.",
                  "History and settings for your cloud account.",
                )
              : t(
                  "Sparat i den här webbläsaren för valt projekt och vald miljö.",
                  "Stored in this browser for the selected project and environment.",
                )}
          </p>
        </div>
        <Button asChild>
          <Link to="/generate">
            <Plus />
            {t("Skapa dataset", "Create dataset")}
          </Link>
        </Button>
      </header>
      {readOnly && (
        <p className="text-sm text-warning">
          {t(
            "Skrivskyddat. Projektet är arkiverat eller miljön är låst.",
            "Read only. The project is archived or the environment is locked.",
          )}
        </p>
      )}
      {loading || !isHydrated || (user && cloudQuery.isLoading) ? (
        <p role="status">{t("Hämtar dataset…", "Loading datasets…")}</p>
      ) : user && cloudQuery.isError ? (
        <div role="alert" className="space-y-4">
          <p>{t("Kunde inte hämta dina dataset.", "Could not load your datasets.")}</p>
          <Button variant="outline" onClick={() => void cloudQuery.refetch()}>
            {t("Försök igen", "Retry")}
          </Button>
        </div>
      ) : (
        <Tabs defaultValue={history.length || !configs.length ? "history" : "configs"}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <TabsList className="max-sm:grid max-sm:w-full max-sm:grid-cols-2 [&_button]:max-sm:px-1 [&_button]:max-sm:text-[13px]">
              <TabsTrigger value="history">
                {t("Historik", "History")} ({history.length})
              </TabsTrigger>
              <TabsTrigger value="configs">
                {t("Inställningar", "Settings")} ({configs.length})
              </TabsTrigger>
            </TabsList>
            <div className="relative w-full sm:max-w-xs">
              <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
              <Input
                type="search"
                className="pl-9"
                placeholder={t("Sök namn eller datatyp…", "Search name or type…")}
                aria-label={t("Sök dataset", "Search datasets")}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>
          <TabsContent value="history" className="mt-5 space-y-2.5">
            {!datasets.length
              ? empty("history")
              : datasets.map((ds) => {
                  const chaos =
                    ("chaos" in ds ? ds.chaos : undefined) ?? readChaosReportFromConfig(ds.config);
                  const config = stripChaosMetadata(ds.config);
                  const valid = isGeneratorConfig(config);
                  return (
                    <div
                      key={ds.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-card p-4 sm:px-5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <History className="hidden size-5 shrink-0 text-chart-2 sm:block" />
                        <div className="min-w-0">
                          <h2 className="truncate text-base font-semibold" title={ds.name}>
                            {ds.name}
                          </h2>
                          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                            <span>{getGeneratorCategoryLabel(ds.category, lang)}</span>
                            <span>
                              · {ds.record_count.toLocaleString(lang)} {t("rader", "rows")}
                            </span>
                            {ds.format && ds.format !== "preview" && (
                              <span>· {ds.format.toUpperCase()}</span>
                            )}
                            <span>· {date(ds.created_at)}</span>
                            {valid && config.randomization === "deterministic" && (
                              <span className="font-mono">· Seed {config.seed}</span>
                            )}
                            {chaos && chaos.enabled.length > 0 && (
                              <span className="text-warning">
                                · {chaos.enabled.length} {t("feltyper", "anomalies")}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {!user && (
                          <select
                            className="h-9 rounded-md border bg-background px-2 text-xs"
                            aria-label={t("Datasetets status", "Dataset status")}
                            value={("lifecycle" in ds && ds.lifecycle) || "generated"}
                            disabled={readOnly}
                            onChange={(e) =>
                              updateDatasetLifecycle(
                                ds.id,
                                e.target.value as NonNullable<LocalDatasetRecord["lifecycle"]>,
                              )
                            }
                          >
                            <option value="draft">{t("Utkast", "Draft")}</option>
                            <option value="generated">{t("Genererat", "Generated")}</option>
                            <option value="validated">{t("Validerat", "Validated")}</option>
                            <option value="assigned">{t("Tilldelat", "Assigned")}</option>
                            <option value="used">{t("Använt i test", "Used in test")}</option>
                            <option value="archived">{t("Arkiverat", "Archived")}</option>
                          </select>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openInGenerator(ds.category, ds.config)}
                        >
                          <Play />
                          {t("Öppna", "Open")}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={busy || readOnly}
                          aria-label={t("Ta bort ", "Delete ") + ds.name}
                          onClick={() => setPending({ name: ds.name, id: ds.id, type: "history" })}
                        >
                          <Trash2 className="text-muted-foreground hover:text-destructive" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
          </TabsContent>
          <TabsContent value="configs" className="mt-5 space-y-2.5">
            {!saved.length
              ? empty("configs")
              : saved.map((cfg) => (
                  <div
                    key={cfg.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-card p-4"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={busy || readOnly}
                        aria-label={t("Favorit", "Favorite")}
                        aria-pressed={cfg.favorite}
                        onClick={() => void perform(() => handleToggleFav(cfg.id, cfg.favorite))}
                      >
                        <Star
                          className={
                            cfg.favorite ? "fill-signal text-signal" : "text-muted-foreground"
                          }
                        />
                      </Button>
                      <div className="min-w-0">
                        <h2 className="truncate font-semibold">{cfg.name}</h2>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {getGeneratorCategoryLabel(cfg.category, lang)} · {date(cfg.updated_at)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openInGenerator(cfg.category, cfg.config)}
                      >
                        <Play />
                        {t("Återanvänd", "Reuse")}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={busy || readOnly}
                        aria-label={t("Duplicera", "Duplicate")}
                        onClick={() =>
                          void perform(() => handleDuplicate(cfg.name, cfg.category, cfg.config))
                        }
                      >
                        <Copy />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={busy || readOnly}
                        aria-label={t("Ta bort ", "Delete ") + cfg.name}
                        onClick={() => setPending({ name: cfg.name, id: cfg.id, type: "configs" })}
                      >
                        <Trash2 className="text-muted-foreground" />
                      </Button>
                    </div>
                  </div>
                ))}
          </TabsContent>
        </Tabs>
      )}
      <AlertDialog
        open={!!pending}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
      >
        <AlertDialogContent className="max-w-[min(90vw,28rem)] rounded-lg">
          <AlertDialogHeader>
            <AlertDialogTitle className="break-all">
              {t("Ta bort", "Delete")} {pending?.name}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t(
                "Posten tas bort permanent. Det går inte att ångra.",
                "This entry will be permanently deleted. You cannot undo this.",
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Avbryt", "Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground"
              onClick={() => {
                if (pending)
                  void perform(() =>
                    pending.type === "history"
                      ? handleDeleteDataset(pending.id)
                      : handleDeleteConfig(pending.id),
                  );
              }}
            >
              {t("Ta bort", "Delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
