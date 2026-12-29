import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Copy, Play, Star, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
  const { user, setAuthModalOpen } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const {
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

  const configs = user ? (cloudQuery.data?.configurations ?? []) : localConfigs;
  const datasets = user ? (cloudQuery.data?.datasets ?? []) : localDatasets;

  const openInGenerator = (category: string, cfg: unknown) => {
    const generatorConfig = stripChaosMetadata(cfg);
    if (!isGeneratorConfig(generatorConfig)) {
      toast.error(
        t(
          "Den sparade datasetkonfigurationen är ogiltig.",
          "The saved dataset configuration is invalid.",
        ),
      );
      return;
    }
    loadPartialConfig(category as GeneratorCategory, generatorConfig);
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
      saveLocalConfig(`${name} (${t("kopia", "copy")})`, cfg as GeneratorConfig);
    }
    toast.success(t("Konfiguration duplicerad.", "Configuration duplicated."));
  };

  const handleDeleteConfig = async (id: string) => {
    if (user) {
      await deleteCfg({ data: { id } });
      void queryClient.invalidateQueries({ queryKey: ["cloud-overview"] });
    } else {
      deleteLocalConfig(id);
    }
    toast.success(t("Konfiguration borttagen.", "Configuration deleted."));
  };

  const handleDeleteDataset = async (id: string) => {
    if (user) {
      await deleteDs({ data: { id } });
      void queryClient.invalidateQueries({ queryKey: ["cloud-overview"] });
    } else {
      deleteLocalDataset(id);
    }
    toast.success(t("Historikpost borttagen.", "History entry deleted."));
  };

  return (
    <div className="route-view space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            {t("Mina dataset", "My Datasets")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {user
              ? t("Synkroniserade med ditt molnkonto.", "Synced to your cloud account.")
              : t(
                  "Sparat lokalt i denna webbläsare. Logga in för molnsynk.",
                  "Stored locally in this browser. Sign in for cloud sync.",
                )}
          </p>
        </div>
        {!user && (
          <Button variant="outline" onClick={() => setAuthModalOpen(true)}>
            {t("Logga in", "Sign in")}
          </Button>
        )}
      </div>

      <Tabs defaultValue="configs">
        <TabsList>
          <TabsTrigger value="configs">
            {t("Sparade konfigurationer", "Saved configs")} ({configs.length})
          </TabsTrigger>
          <TabsTrigger value="history">
            {t("Genereringshistorik", "Generation history")} ({datasets.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="configs" className="space-y-2.5 pt-4">
          {configs.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                {t(
                  "Inga sparade konfigurationer än. Spara en från Generera data.",
                  "No saved configurations yet. Save one from Generate Data.",
                )}
              </CardContent>
            </Card>
          ) : (
            configs.map((cfg) => (
              <Card key={cfg.id}>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium">{cfg.name}</span>
                      <Badge variant="secondary">
                        {getGeneratorCategoryLabel(cfg.category, lang)}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(cfg.updated_at).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => void handleToggleFav(cfg.id, cfg.favorite)}
                    >
                      <Star
                        className={cfg.favorite ? "h-4 w-4 fill-warning text-warning" : "h-4 w-4"}
                      />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openInGenerator(cfg.category, cfg.config)}
                    >
                      <Play className="mr-1 h-3.5 w-3.5" />
                      {t("Återanvänd", "Reuse")}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => void handleDuplicate(cfg.name, cfg.category, cfg.config)}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => void handleDeleteConfig(cfg.id)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="history" className="space-y-2.5 pt-4">
          {datasets.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                {t("Ingen genereringshistorik än.", "No generation history yet.")}
              </CardContent>
            </Card>
          ) : (
            datasets.map((ds) => {
              const chaos =
                ("chaos" in ds ? ds.chaos : undefined) ?? readChaosReportFromConfig(ds.config);
              return (
                <Card key={ds.id}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-medium">{ds.name}</span>
                        <Badge variant="secondary">
                          {getGeneratorCategoryLabel(ds.category, lang)}
                        </Badge>
                        <Badge variant="outline">{ds.format ?? "preview"}</Badge>
                        {chaos && chaos.enabled.length > 0 && (
                          <Badge variant="outline" className="border-warning/45 text-warning">
                            {t("Chaos", "Chaos")} · {chaos.enabled.length} · {chaos.intensity}%
                          </Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {ds.record_count} {t("rader", "rows")} ·{" "}
                        {new Date(ds.created_at).toLocaleString()}
                      </div>
                      {!user && (
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                          <span>{t("Livscykel", "Lifecycle")}:</span>
                          <select
                            className="rounded border border-border bg-background px-1.5 py-0.5 text-[11px]"
                            value={("lifecycle" in ds && ds.lifecycle) || "generated"}
                            onChange={(event) =>
                              updateDatasetLifecycle(
                                ds.id,
                                event.target.value as NonNullable<LocalDatasetRecord["lifecycle"]>,
                              )
                            }
                            aria-label={t("Datasetets livscykel", "Dataset lifecycle")}
                          >
                            <option value="draft">{t("Utkast", "Draft")}</option>
                            <option value="generated">{t("Genererat", "Generated")}</option>
                            <option value="validated">{t("Validerat", "Validated")}</option>
                            <option value="assigned">{t("Tilldelat", "Assigned")}</option>
                            <option value="used">{t("Använt i test", "Used in test")}</option>
                            <option value="archived">{t("Arkiverat", "Archived")}</option>
                          </select>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openInGenerator(ds.category, ds.config)}
                      >
                        <Play className="mr-1 h-3.5 w-3.5" />
                        {t("Öppna", "Open")}
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => void handleDeleteDataset(ds.id)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
