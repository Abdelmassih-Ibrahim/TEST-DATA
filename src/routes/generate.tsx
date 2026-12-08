import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { RefreshCw, Save, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DataPreviewTable } from "@/components/DataPreviewTable";
import { GeneratorForm } from "@/components/GeneratorForm";
import { useAuth } from "@/lib/auth";
import { recordDatasetFn, saveConfigurationFn } from "@/lib/cloud.functions";
import type { ExportFormat } from "@/lib/generator/types";
import { useAppPrefs } from "@/lib/i18n";
import { useWorkspace } from "@/lib/workspace-store";

export const Route = createFileRoute("/generate")({
  head: () => ({
    meta: [
      { title: "Generate Data — DataForge" },
      { name: "description", content: "Configure and generate synthetic test datasets across 14 categories and export to CSV, JSON, XML, SQL, or XLSX." },
      { property: "og:title", content: "Generate Data — DataForge" },
      { property: "og:description", content: "Configure and generate synthetic test datasets across 14 categories and export to CSV, JSON, XML, SQL, or XLSX." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GeneratePage,
});

function GeneratePage() {
  const { t } = useAppPrefs();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { config, setConfig, applyCategory, dataset, runGenerate, addLocalDataset, saveLocalConfig } = useWorkspace();
  const recordDataset = useServerFn(recordDatasetFn);
  const saveConfig = useServerFn(saveConfigurationFn);

  const [saveOpen, setSaveOpen] = useState(false);
  const [configName, setConfigName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!dataset) {
      runGenerate();
    }
  }, [dataset, runGenerate]);

  const handleGenerate = async () => {
    const generated = runGenerate();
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
            config: generatedConfig as unknown as Record<string, unknown>,
          },
        });
        void queryClient.invalidateQueries({ queryKey: ["cloud-overview"] });
      } catch {
        toast.warning(t("Datasetet skapades, men historiken kunde inte sparas i molnet.", "The dataset was created, but its history could not be saved to the cloud."));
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
      });
    }
    toast.success(
      t(`Genererade ${generated.validation.totalRows} syntetiska rader.`, `Generated ${generated.validation.totalRows} synthetic rows.`),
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
            config: exportedConfig as unknown as Record<string, unknown>,
          },
        });
        void queryClient.invalidateQueries({ queryKey: ["cloud-overview"] });
      } catch {
        toast.warning(t("Exporten är klar, men historiken kunde inte sparas i molnet.", "The export is ready, but its history could not be saved to the cloud."));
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
        toast.success(t("Konfiguration sparad lokalt i webbläsaren.", "Configuration saved locally in browser."));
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">{t("Generera syntetisk data", "Generate Synthetic Data")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("Anpassa fält, fördelning och relationer och exportera i valfritt format.", "Configure fields, distributions, and relations, then export in any format.")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setSaveOpen(true)}>
            <Save className="mr-1.5 h-4 w-4" />
            {t("Spara konfiguration", "Save config")}
          </Button>
          <Button onClick={() => void handleGenerate()}>
            {dataset ? <RefreshCw className="mr-1.5 h-4 w-4" /> : <Sparkles className="mr-1.5 h-4 w-4" />}
            {t("Generera dataset", "Generate dataset")}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-5">
          <GeneratorForm config={config} onChange={setConfig} onCategoryChange={applyCategory} />
        </div>
        <div className="min-w-0 xl:col-span-7">
          {dataset && (
            <DataPreviewTable
              dataset={dataset}
              isStale={config !== dataset.config}
              onExported={(fmt) => void handleExported(fmt)}
            />
          )}
        </div>
      </div>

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