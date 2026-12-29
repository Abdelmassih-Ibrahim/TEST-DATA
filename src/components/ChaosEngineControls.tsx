import { Gauge, Sparkles } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import type { ChaosAnomaly, ChaosConfig, GeneratedDataset } from "@/lib/generator/types";

const ANOMALIES: Array<{
  id: ChaosAnomaly;
  title: [string, string];
  description: [string, string];
}> = [
  {
    id: "missing_values",
    title: ["Saknade värden", "Missing values"],
    description: ["Sätt valda celler till NULL.", "Set selected cells to NULL."],
  },
  {
    id: "duplicate_identifiers",
    title: ["Dubbla identifierare", "Duplicate identifiers"],
    description: ["Duplicera deklarerade primärnycklar.", "Duplicate declared primary keys."],
  },
  {
    id: "invalid_formats",
    title: ["Ogiltiga format", "Invalid formats"],
    description: [
      "Skapa värden som bryter mot fälttypen.",
      "Create values that violate field types.",
    ],
  },
  {
    id: "extreme_values",
    title: ["Extremvärden", "Extreme values"],
    description: [
      "Sätt numeriska fält till gränsvärden.",
      "Set numeric fields to boundary values.",
    ],
  },
  {
    id: "broken_relationships",
    title: ["Brutna relationer", "Broken relationships"],
    description: [
      "Lägg in referenser utan motsvarande nyckel.",
      "Insert references with no matching key.",
    ],
  },
  {
    id: "inconsistent_timestamps",
    title: ["Inkonsekventa tidsstämplar", "Inconsistent timestamps"],
    description: [
      "Flytta datum utanför det valda intervallet.",
      "Move dates outside the configured range.",
    ],
  },
];

function unavailableReason(anomaly: ChaosAnomaly, sv: boolean): string {
  switch (anomaly) {
    case "duplicate_identifiers":
      return sv
        ? "Ingen deklarerad primärnyckel med tillräckligt många rader."
        : "No declared primary key has enough rows.";
    case "invalid_formats":
      return sv ? "Inga fält med definierat format." : "No fields have a defined format.";
    case "extreme_values":
      return sv ? "Inga numeriska fält." : "No numeric fields.";
    case "broken_relationships":
      return sv
        ? "Aktivera relationell generering för att skapa främmande nycklar."
        : "Enable relational generation to create foreign keys.";
    case "inconsistent_timestamps":
      return sv ? "Inga datumfält i schemat." : "No date fields in the schema.";
    case "missing_values":
      return sv ? "Inga genererade celler." : "No generated cells.";
  }
}

interface Props {
  config: ChaosConfig;
  onChange: (config: ChaosConfig) => void;
  dataset: GeneratedDataset | null;
  stale: boolean;
  language: "sv" | "en";
}

export function ChaosEngineControls({ config, onChange, dataset, stale, language }: Props) {
  const sv = language === "sv";
  const t = (swedish: string, english: string) => (sv ? swedish : english);
  const report = dataset?.chaos;

  const toggleAnomaly = (anomaly: ChaosAnomaly, checked: boolean) => {
    onChange({
      ...config,
      enabled: checked
        ? [...new Set([...config.enabled, anomaly])]
        : config.enabled.filter((item) => item !== anomaly),
    });
  };

  return (
    <section className="space-y-4 pt-4">
      <p className="text-xs leading-relaxed text-muted-foreground">
        {t(
          "Lägg till avsiktliga fel för att testa hur systemet hanterar dem.",
          "Add intentional errors to test how your system handles them.",
        )}
      </p>
      <div className="grid gap-3">
        <div className="space-y-3 rounded-md border bg-background/35 p-3.5">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="chaos-intensity" className="inline-flex items-center gap-2 text-xs">
              <Gauge className="h-3.5 w-3.5 text-warning" />
              {t("Intensitet", "Intensity")}
            </Label>
            <span className="font-mono text-sm font-semibold tabular-nums">
              {config.intensity}%
            </span>
          </div>
          <Slider
            id="chaos-intensity"
            min={1}
            max={100}
            step={1}
            value={[config.intensity]}
            onValueChange={(value) => onChange({ ...config, intensity: value[0] ?? 20 })}
            aria-label={t("Chaos-intensitet", "Chaos intensity")}
          />
          <div className="flex justify-between font-mono text-[11px] text-muted-foreground">
            <span>1%</span>
            <span>100%</span>
          </div>
          <p className="text-xs leading-4 text-muted-foreground">
            {t(
              "Andelen genererade rader eller celler som påverkas. Resultatet visar exakt antal.",
              "Approximate share of generated rows or cells affected. The report shows the exact count.",
            )}
          </p>
        </div>

        <div className="grid gap-2 grid-cols-1">
          {ANOMALIES.map((anomaly) => {
            const checked = config.enabled.includes(anomaly.id);
            return (
              <label
                key={anomaly.id}
                className={`flex cursor-pointer items-start gap-2.5 rounded-md border px-3 py-2.5 transition-colors ${
                  checked
                    ? "border-warning/45 bg-warning/10"
                    : "border-border/70 bg-background/35 hover:border-warning/30"
                }`}
              >
                <Checkbox
                  checked={checked}
                  onCheckedChange={(value) => toggleAnomaly(anomaly.id, value === true)}
                  aria-label={sv ? anomaly.title[0] : anomaly.title[1]}
                  className="mt-0.5"
                />
                <span className="min-w-0">
                  <span className="block text-xs font-medium">
                    {sv ? anomaly.title[0] : anomaly.title[1]}
                  </span>
                  <span className="mt-0.5 block text-xs leading-4 text-muted-foreground">
                    {sv ? anomaly.description[0] : anomaly.description[1]}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {stale ? (
        <p role="status" className="flex items-center gap-2 text-xs text-warning">
          <Sparkles className="h-3.5 w-3.5" />
          {t(
            "Inställningarna ändrades. Generera igen för att applicera dem.",
            "Settings changed. Generate again to apply them.",
          )}
        </p>
      ) : report?.outcomes.length ? (
        <div className="grid gap-1.5 sm:grid-cols-2">
          {report.outcomes.map((outcome) => {
            const anomaly = ANOMALIES.find((item) => item.id === outcome.anomaly)!;
            return (
              <div
                key={outcome.anomaly}
                className="flex items-start justify-between gap-3 border border-border/70 bg-background/40 px-3 py-2"
              >
                <span className="text-xs">{sv ? anomaly.title[0] : anomaly.title[1]}</span>
                <span className="text-right font-mono text-xs text-muted-foreground">
                  {outcome.unavailableReason ? (
                    <span title={outcome.unavailableReason}>
                      {unavailableReason(outcome.anomaly, sv)}
                    </span>
                  ) : (
                    t(`${outcome.affected} ändringar`, `${outcome.affected} changes`)
                  )}
                </span>
              </div>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
