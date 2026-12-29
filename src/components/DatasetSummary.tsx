import { CheckCircle2, TriangleAlert } from "lucide-react";
import { useAppPrefs } from "@/lib/i18n";
import type { GeneratedDataset } from "@/lib/generator/types";

export function DatasetSummary({ dataset }: { dataset: GeneratedDataset }) {
  const { t, lang } = useAppPrefs();
  const { validation, config } = dataset;
  const failed = dataset.integrity?.checks.filter((check) => check.status === "fail") ?? [];
  const review = failed.length > 0 || !validation.syntheticVerified;
  const Status = review ? TriangleAlert : CheckCircle2;
  const stats = [
    [t("Rader", "Rows"), validation.totalRows],
    ["NULL", validation.nullCells],
    [t("Dubbletter", "Duplicates"), validation.duplicateRows],
    ["Seed", config.seed],
  ] as const;
  return (
    <div className="space-y-3">
      <dl className="grid grid-cols-2 gap-y-3 rounded-lg border bg-surface-subtle py-3 sm:grid-cols-4">
        {stats.map(([label, value]) => (
          <div
            key={label}
            className="min-w-0 px-3 odd:sm:border-l even:border-l first:border-l-0 sm:px-4"
          >
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 font-mono text-sm font-medium">
              {label === "Seed" ? value : value.toLocaleString(lang)}
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span
          className={`inline-flex items-center gap-1.5 ${review ? "text-warning" : "text-success"}`}
        >
          <Status className="size-4" />
          {!validation.syntheticVerified
            ? t("Kontrollera personuppgifter", "Review personal data")
            : failed.length
              ? t(`Misslyckade kontroller: ${failed.length}`, `Failed checks: ${failed.length}`)
              : t("Inga fel i utförda kontroller", "No errors in completed checks")}
        </span>
        {config.generatorVersion && (
          <span className="font-mono text-[11px] text-muted-foreground">
            DataForge v{config.generatorVersion} · {t("Konfig.", "Config")} v{config.configVersion}
          </span>
        )}
      </div>
    </div>
  );
}
