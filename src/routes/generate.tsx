import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dices, RefreshCw, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DataPreviewTable } from "@/components/DataPreviewTable";
import { ChaosEngineControls } from "@/components/ChaosEngineControls";
import { GeneratorForm } from "@/components/GeneratorForm";
import { ScenarioForge } from "@/components/ScenarioForge";
import { useAuth } from "@/lib/auth";
import { recordDatasetFn, saveConfigurationFn } from "@/lib/cloud.functions";
import type { ChaosConfig, ExportFormat, GeneratorConfig } from "@/lib/generator/types";
import { configWithChaosMetadata, DEFAULT_CHAOS_CONFIG } from "@/lib/generator/quality";
import { useAppPrefs } from "@/lib/i18n";
import { useWorkspace } from "@/lib/workspace-store";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/generate")({
  head: () => ({
    meta: [
      { title: "Generate Data — DataForge" },
      {
        name: "description",
        content:
          "Configure and generate synthetic test datasets across 14 categories and export to CSV, JSON, XML, SQL, or XLSX.",
      },
      { property: "og:title", content: "Generate Data — DataForge" },
      {
        property: "og:description",
        content:
          "Configure and generate synthetic test datasets across 14 categories and export to CSV, JSON, XML, SQL, or XLSX.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GeneratePage,
});

function GeneratePage() {
  const { t, lang } = useAppPrefs();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const {
    config,
    setConfig,
    applyCategory,
    dataset,
    runGenerate,
    addLocalDataset,
    saveLocalConfig,
  } = useWorkspace();
  const recordDataset = useServerFn(recordDatasetFn);
  const saveConfig = useServerFn(saveConfigurationFn);

  const [saveOpen, setSaveOpen] = useState(false);
  const [configName, setConfigName] = useState("");
  const [saving, setSaving] = useState(false);
  const [chaosConfig, setChaosConfig] = useState<ChaosConfig>(() => ({
    ...DEFAULT_CHAOS_CONFIG,
    enabled: [...DEFAULT_CHAOS_CONFIG.enabled],
  }));
  const [activeExperience, setActiveExperience] = useState<"laboratory" | "scenario">("laboratory");
  const chaosStale = Boolean(
    dataset &&
    (dataset.chaos?.intensity !== chaosConfig.intensity ||
      [...(dataset.chaos?.enabled ?? [])].sort().join(",") !==
        [...chaosConfig.enabled].sort().join(",")),
  );
  const generationStale = Boolean(dataset && (config !== dataset.config || chaosStale));

  useEffect(() => {
    if (!dataset) {
      runGenerate();
    }
  }, [dataset, runGenerate]);

  const handleGenerate = async () => {
    const generated = runGenerate(undefined, chaosConfig);
    const generatedConfig = generated.config;
    const dsName = generatedConfig.tableName.trim() || `synthetic_${generatedConfig.category}`;
    if (user) {
      try {
        await recordDataset({
          data: {
            name: dsName,
            category: generatedConfig.category,
            recordCount: generated.validation.totalRows,
            format: "preview",
            config: configWithChaosMetadata(generatedConfig, generated.chaos),
          },
        });
        void queryClient.invalidateQueries({ queryKey: ["cloud-overview"] });
      } catch {
        toast.warning(
          t(
            "Datasetet skapades, men historiken kunde inte sparas i molnet.",
            "The dataset was created, but its history could not be saved to the cloud.",
          ),
        );
      }
    } else {
      addLocalDataset({
        id: generated.id,
        name: dsName,
        category: generatedConfig.category,
        record_count: generated.validation.totalRows,
        format: "preview",
        config: generatedConfig,
        created_at: generated.generatedAt,
        chaos: generated.chaos,
      });
    }
    toast.success(
      t(
        `Genererade ${generated.validation.totalRows} syntetiska rader.`,
        `Generated ${generated.validation.totalRows} synthetic rows.`,
      ),
    );
  };

  const handleExported = async (format: ExportFormat) => {
    if (!dataset) return;
    const exportedConfig = dataset.config;
    const dsName = exportedConfig.tableName.trim() || `synthetic_${exportedConfig.category}`;
    if (user) {
      try {
        await recordDataset({
          data: {
            name: dsName,
            category: exportedConfig.category,
            recordCount: dataset.validation.totalRows,
            format,
            config: configWithChaosMetadata(exportedConfig, dataset.chaos),
          },
        });
        void queryClient.invalidateQueries({ queryKey: ["cloud-overview"] });
      } catch {
        toast.warning(
          t(
            "Exporten är klar, men historiken kunde inte sparas i molnet.",
            "The export is ready, but its history could not be saved to the cloud.",
          ),
        );
      }
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = configName.trim();
    if (!name) return;
    setSaving(true);
    try {
      if (user) {
        await saveConfig({
          data: {
            name,
            category: config.category,
            config: config as unknown as Record<string, unknown>,
          },
        });
        void queryClient.invalidateQueries({ queryKey: ["cloud-overview"] });
        toast.success(t("Konfiguration sparad i molnet.", "Configuration saved to cloud."));
      } else {
        saveLocalConfig(name, config);
        toast.success(
          t(
            "Konfiguration sparad lokalt i webbläsaren.",
            "Configuration saved locally in browser.",
          ),
        );
      }
      setConfigName("");
      setSaveOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Kunde inte spara.", "Failed to save."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="route-view space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="mb-1 font-mono text-[10px] uppercase tracking-[0.15em] text-signal">
            {t("Data engineering workspace", "Data engineering workspace")}
          </div>
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            {t("Data Laboratory", "Data Laboratory")}
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            {t(
              "Utforska schema, skapa syntetiska dataset, injicera kontrollerade felbilder och verifiera relationer.",
              "Explore schemas, generate synthetic datasets, inject controlled anomalies and verify relationships.",
            )}
          </p>
        </div>

        <div
          className="hidden gap-2 xl:grid xl:grid-cols-3"
          aria-label={t("Arbetsflöde", "Workflow")}
        >
          {[
            t("1. Välj vad datan ska handla om", "1. Choose what the data represents"),
            t("2. Välj antal rader", "2. Choose the number of rows"),
            t("3. Generera och exportera", "3. Generate and export"),
          ].map((text, index) => (
            <div
              key={text}
              className="flex items-center gap-2 border border-border bg-card px-3 py-2.5 text-sm"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                {index + 1}
              </span>
              <span>{text.replace(/^\d+\.\s*/, "")}</span>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setSaveOpen(true)}>
            <Save className="mr-1.5 h-4 w-4" />
            {t("Spara konfiguration", "Save config")}
          </Button>
          <Button onClick={() => void handleGenerate()}>
            {dataset ? (
              <RefreshCw className="mr-1.5 h-4 w-4" />
            ) : (
              <Dices className="mr-1.5 h-4 w-4" />
            )}
            {t("Generera dataset", "Generate dataset")}
          </Button>
        </div>
      </div>

      <Tabs
        value={activeExperience}
        onValueChange={(value) => setActiveExperience(value as "laboratory" | "scenario")}
        className="space-y-4"
      >
        <TabsList aria-label={t("Generatorupplevelser", "Generator experiences")}>
          <TabsTrigger value="laboratory">{t("Laboratorium", "Laboratory")}</TabsTrigger>
          <TabsTrigger value="scenario">{t("Scenario Forge", "Scenario Forge")}</TabsTrigger>
        </TabsList>
        <TabsContent value="laboratory" className="space-y-5">
          <div className="grid gap-5 xl:grid-cols-12">
            <div className="space-y-4 xl:col-span-5">
              <GeneratorForm
                config={config}
                onChange={setConfig}
                onCategoryChange={applyCategory}
              />
              <ChaosEngineControls
                config={chaosConfig}
                onChange={setChaosConfig}
                dataset={dataset}
                stale={generationStale}
                language={lang}
              />
            </div>
            <div className="min-w-0 xl:col-span-7">
              {dataset && (
                <DataPreviewTable
                  dataset={dataset}
                  isStale={generationStale}
                  onExported={(fmt) => void handleExported(fmt)}
                />
              )}
            </div>
          </div>
        </TabsContent>
        <TabsContent value="scenario">
          <ScenarioForge
            language={lang}
            config={config}
            dataset={dataset}
            onApplyConfig={(next: GeneratorConfig) => {
              setConfig(next);
              setActiveExperience("laboratory");
            }}
          />
        </TabsContent>
      </Tabs>

      <Dialog open={saveOpen} onOpenChange={setSaveOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("Spara konfiguration", "Save configuration")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveConfig} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="cfg-name">{t("Namn på konfiguration", "Configuration name")}</Label>
              <Input
                id="cfg-name"
                value={configName}
                onChange={(e) => setConfigName(e.target.value)}
                placeholder={t("t.ex. Svenska e-handelskunder QA", "e.g. Swedish E-commerce QA")}
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSaveOpen(false)}>
                {t("Avbryt", "Cancel")}
              </Button>
              <Button type="submit" disabled={saving}>
                {t("Spara", "Save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
