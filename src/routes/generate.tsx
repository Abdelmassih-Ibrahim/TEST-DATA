import { useEffect, useState, useRef } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  WandSparkles,
  Save,
  ChevronDown,
  FlaskConical,
  SlidersHorizontal,
  Workflow,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogDescription,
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
    readOnly,
    setConfig,
    applyCategory,
    dataset,
    datasetStale: generationStale,
    runGenerate,
    addLocalDataset,
    saveLocalConfig,
  } = useWorkspace();
  const recordDataset = useServerFn(recordDatasetFn);
  const saveConfig = useServerFn(saveConfigurationFn);

  const [saveOpen, setSaveOpen] = useState(false);
  const [configName, setConfigName] = useState("");
  const [saving, setSaving] = useState(false);
  const [activeExperience, setActiveExperience] = useState<"laboratory" | "scenario">("laboratory");
  const chaosConfig = config.chaos ?? DEFAULT_CHAOS_CONFIG;
  const setChaosConfig = (chaos: ChaosConfig) => setConfig((prev) => ({ ...prev, chaos }));

  const previewRef = useRef<HTMLDivElement>(null);
  const invalid =
    !Number.isInteger(config.count) || config.count < 1 || config.count > 5000
      ? t("Välj ett antal mellan 1 och 5 000.", "Choose a count from 1 to 5,000.")
      : !Number.isInteger(config.seed) || config.seed < 1 || config.seed > 99999999
        ? t(
            "Seed måste vara ett heltal mellan 1 och 99 999 999.",
            "Seed must be an integer from 1 to 99,999,999.",
          )
        : !config.dateStart || !config.dateEnd || config.dateStart > config.dateEnd
          ? t("Kontrollera datumintervallet under Avancerat.", "Check the date range in Advanced.")
          : config.numMin > config.numMax || config.ageMin > config.ageMax
            ? t(
                "Kontrollera min- och maxvärden under Avancerat.",
                "Check the minimums and maximums in Advanced.",
              )
            : !config.relational.enabled && !config.fields.some((field) => field.enabled)
              ? t("Välj minst ett fält under Fält.", "Select at least one field under Fields.")
              : "";

  useEffect(() => {
    if (!dataset && !invalid) {
      runGenerate();
    }
  }, [dataset, runGenerate, invalid]);

  const handleGenerate = async () => {
    if (invalid || readOnly) return;
    const generated = runGenerate(undefined, chaosConfig);
    if (window.matchMedia("(max-width: 1199px)").matches) {
      requestAnimationFrame(() => previewRef.current?.focus());
    }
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
      if (
        !addLocalDataset({
          id: generated.id,
          name: dsName,
          category: generatedConfig.category,
          record_count: generated.validation.totalRows,
          format: "preview",
          config: generatedConfig,
          created_at: generated.generatedAt,
          chaos: generated.chaos,
        })
      )
        return;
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
    if (!name || readOnly) return;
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
        if (!saveLocalConfig(name, config)) return;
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
      <Tabs
        value={activeExperience}
        onValueChange={(v) => setActiveExperience(v as typeof activeExperience)}
      >
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h1>{t("Skapa data", "Generate data")}</h1>
          <TabsList
            aria-label={t("Verktyg", "Tools")}
            className="min-h-0 gap-1 rounded-lg border bg-card p-1 [&_button]:rounded-md [&_button]:border-0 [&_button]:px-3 [&_button]:py-2 [&_button]:text-[13px] [&_button[data-state=active]]:bg-secondary"
          >
            <TabsTrigger value="laboratory">
              <SlidersHorizontal className="mr-2 size-4" />
              {t("Generator", "Generator")}
            </TabsTrigger>
            <TabsTrigger value="scenario">
              <Workflow className="mr-2 size-4" />
              {t("Scenarier", "Scenarios")}
            </TabsTrigger>
          </TabsList>
        </header>
        <TabsContent value="laboratory">
          <div className="grid items-start gap-5 min-[1200px]:grid-cols-[minmax(350px,0.93fr)_minmax(0,1.8fr)]">
            <div className="min-w-0">
              <GeneratorForm config={config} onChange={setConfig} onCategoryChange={applyCategory}>
                <details className="group border-y py-4">
                  <summary className="flex list-none items-center gap-2 text-sm font-medium">
                    <FlaskConical className="size-4 text-muted-foreground" />
                    {t("Lägg till testfel", "Inject test errors")}
                    {chaosConfig.enabled.length > 0 && (
                      <span className="rounded-md bg-warning/10 px-2 text-xs text-warning">
                        {chaosConfig.enabled.length}
                      </span>
                    )}
                    <ChevronDown className="ml-auto size-4 text-muted-foreground transition-transform group-open:rotate-180" />
                  </summary>
                  <ChaosEngineControls
                    config={chaosConfig}
                    onChange={setChaosConfig}
                    dataset={dataset}
                    stale={generationStale}
                    language={lang}
                  />
                </details>
                {readOnly && (
                  <p className="text-sm text-warning" role="status">
                    {t(
                      "Projektet är arkiverat eller miljön är låst. Välj en aktiv miljö för att generera och spara.",
                      "The project is archived or the environment is locked. Choose an active environment to generate and save.",
                    )}
                  </p>
                )}
                {invalid && (
                  <p role="alert" className="text-sm text-destructive">
                    {invalid}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button
                    className="h-10 flex-1"
                    disabled={!!invalid || readOnly}
                    onClick={() => void handleGenerate()}
                  >
                    <WandSparkles /> {t("Generera dataset", "Generate dataset")}
                  </Button>
                  <Button
                    className="h-10"
                    variant="outline"
                    aria-label={t("Spara konfiguration", "Save configuration")}
                    disabled={!!invalid || readOnly}
                    onClick={() => setSaveOpen(true)}
                  >
                    <Save />
                    {t("Spara", "Save")}
                  </Button>
                </div>
              </GeneratorForm>
            </div>
            <div
              className="min-w-0 scroll-mt-20 focus-visible:outline-none"
              tabIndex={-1}
              ref={previewRef}
            >
              {dataset && (
                <DataPreviewTable
                  key={dataset.id}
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
            <DialogDescription>
              {t(
                "Inställningarna kan öppnas igen från Mina dataset.",
                "Reopen these settings from My datasets.",
              )}
            </DialogDescription>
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
              <Button type="submit" disabled={saving || !configName.trim()}>
                {t("Spara", "Save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
