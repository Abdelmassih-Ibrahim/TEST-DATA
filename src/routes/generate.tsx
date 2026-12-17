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
  const { t } = useAppPrefs();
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
            config: exportedConfig as unknown as Record<string, unknown>,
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
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            {t("Skapa ett dataset i tre steg", "Create a dataset in three steps")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t(
              "Du kan börja enkelt: 1) välj typ 2) välj antal 3) tryck generera.",
              "You can start simply: 1) choose a type 2) choose a quantity 3) click generate.",
            )}
          </p>
        </div>

        <div
          className="grid gap-2 sm:grid-cols-3"
          aria-label={t("Enkel startguide", "Simple start guide")}
        >
          {[
            t("1. Välj vad datan ska handla om", "1. Choose what the data represents"),
            t("2. Välj antal rader", "2. Choose the number of rows"),
            t("3. Generera och exportera", "3. Generate and export"),
          ].map((text, index) => (
            <div
              key={text}
              className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-sm"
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
