import { ArrowRight, CircleDot, KeyRound, Link2, ShieldCheck, ShieldX, Table2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type {
  DatasetIntegrityReport,
  DatasetRelationship,
  GeneratedDataset,
  GeneratedTable,
} from "@/lib/generator/types";
import { inspectDataset } from "@/lib/generator/quality";

interface Props {
  dataset: GeneratedDataset;
  selectedTableName: string;
  onSelectTable: (tableName: string) => void;
  language: "sv" | "en";
}

function relationshipStatusLabel(status: DatasetRelationship["status"], sv: boolean): string {
  if (status === "pass") return sv ? "Referenser giltiga" : "References valid";
  if (status === "fail") return sv ? "Brutna referenser" : "Broken references";
  if (status === "warning") return sv ? "Behöver granskas" : "Needs review";
  return sv ? "Ej kontrollerad" : "Not checked";
}

function FieldList({
  table,
  integrity,
  language,
}: {
  table: GeneratedTable;
  integrity: DatasetIntegrityReport;
  language: "sv" | "en";
}) {
  const sv = language === "sv";
  const keys = new Set(table.primaryKey ?? []);
  const foreignKeys = new Set((table.foreignKeys ?? []).map((item) => item.column));

  return (
    <div className="space-y-2">
      {table.columns.map((column) => {
        const values = table.rows
          .slice(0, 3)
          .map((row) => row[column.key])
          .filter((value) => value !== null && value !== undefined)
          .map(String);
        const integrityStatus = keys.has(column.key)
          ? (integrity.checks.find((check) => check.id === `primary:${table.name}`)?.status ??
            "unavailable")
          : foreignKeys.has(column.key)
            ? (integrity.checks.find((check) =>
                check.id.startsWith(`foreign:${table.name}.${column.key}`),
              )?.status ?? "unavailable")
            : "unavailable";
        return (
          <div
            key={column.key}
            className="grid gap-1 border-b border-border/55 py-2 last:border-0 sm:grid-cols-[minmax(130px,0.8fr)_100px_minmax(0,1.3fr)] sm:items-center"
          >
            <div className="flex min-w-0 items-center gap-2">
              {keys.has(column.key) ? (
                <KeyRound className="h-3 w-3 shrink-0 text-primary" />
              ) : foreignKeys.has(column.key) ? (
                <Link2 className="h-3 w-3 shrink-0 text-chart-2" />
              ) : (
                <CircleDot className="h-3 w-3 shrink-0 text-muted-foreground/60" />
              )}
              <span className="truncate font-mono text-[11px]">{column.key}</span>
            </div>
            <div className="flex items-center gap-1">
              <Badge variant="outline" className="px-1.5 py-0 text-[9px]">
                {column.type}
              </Badge>
              <span className="text-[9px] text-muted-foreground">
                {column.required ? (sv ? "Krävs" : "Required") : sv ? "Valfritt" : "Optional"}
              </span>
            </div>
            <div className="flex min-w-0 items-center gap-1.5">
              {values.length ? (
                <span className="truncate font-mono text-[9px] text-muted-foreground">
                  {values.join(" · ")}
                </span>
              ) : (
                <span className="text-[9px] italic text-muted-foreground">
                  {sv ? "Inga exempelvärden" : "No sample values"}
                </span>
              )}
              {(keys.has(column.key) || foreignKeys.has(column.key)) && (
                <span
                  title={
                    integrityStatus === "pass"
                      ? sv
                        ? "Nyckelintegritet godkänd"
                        : "Key integrity passed"
                      : sv
                        ? "Nyckelintegritet kräver granskning"
                        : "Key integrity needs review"
                  }
                  className="shrink-0"
                >
                  {integrityStatus === "pass" ? (
                    <ShieldCheck className="h-3 w-3 text-success" />
                  ) : (
                    <ShieldX className="h-3 w-3 text-warning" />
                  )}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function DataUniverseGraph({ dataset, selectedTableName, onSelectTable, language }: Props) {
  const sv = language === "sv";
  const t = (swedish: string, english: string) => (sv ? swedish : english);
  const integrity = dataset.integrity ?? inspectDataset(dataset.tables, dataset.config);
  const selectedTable =
    dataset.tables.find((table) => table.name === selectedTableName) ?? dataset.tables[0]!;
  const passedChecks = integrity.checks.filter((check) => check.status === "pass").length;
  const failedChecks = integrity.checks.filter((check) => check.status === "fail").length;
  const unavailableChecks = integrity.checks.filter(
    (check) => check.status === "unavailable",
  ).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 border border-border/70 bg-background/30 sm:grid-cols-4">
        {[
          [t("Tabeller", "Tables"), dataset.tables.length],
          [t("Poster", "Records"), dataset.validation.totalRows.toLocaleString()],
          [t("Relationer", "Relationships"), integrity.relationships.length],
          [
            t("Integritetskontroller", "Integrity checks"),
            `${passedChecks} / ${integrity.checks.length - unavailableChecks}`,
          ],
        ].map(([label, value], index) => (
          <div
            key={String(label)}
            className={`p-3 sm:p-3.5 ${index > 0 ? "border-l border-border/65" : ""} ${index >= 2 ? "border-t border-border/65 sm:border-t-0" : ""}`}
          >
            <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
              {label}
            </div>
            <div className="mt-1 font-display text-lg font-semibold tabular-nums">{value}</div>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.13em] text-muted-foreground">
            {t("Datasetets tabeller", "Dataset tables")}
          </h3>
          {failedChecks > 0 ? (
            <Badge variant="destructive">
              <ShieldX className="mr-1 h-3 w-3" />
              {t(`${failedChecks} fel`, `${failedChecks} failed`)}
            </Badge>
          ) : failedChecks === 0 && unavailableChecks === 0 ? (
            <Badge variant="secondary">
              <ShieldCheck className="mr-1 h-3 w-3" />
              {t("Inga upptäckta fel", "No failures detected")}
            </Badge>
          ) : (
            <Badge variant="outline">
              <ShieldCheck className="mr-1 h-3 w-3" />
              {t("Vissa kontroller saknas", "Some checks unavailable")}
            </Badge>
          )}
        </div>
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {dataset.tables.map((table, index) => {
            const selected = table.name === selectedTable.name;
            const primaryKeys = table.primaryKey ?? [];
            return (
              <button
                key={table.name}
                type="button"
                aria-pressed={selected}
                onClick={() => onSelectTable(table.name)}
                className={`min-w-0 border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  selected
                    ? "border-primary/50 bg-primary/5"
                    : "border-border/70 bg-card hover:border-primary/30 hover:bg-accent/30"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center bg-surface-subtle text-primary">
                      <Table2 className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-mono text-[11px] font-semibold">
                        {table.name}
                      </span>
                      <span className="block truncate text-[10px] text-muted-foreground">
                        {language === "sv" ? table.labelSv : table.labelEn}
                      </span>
                    </span>
                  </span>
                  <Badge variant="outline" className="shrink-0 font-mono text-[9px]">
                    {table.rows.length.toLocaleString()}
                  </Badge>
                </div>
                <div className="mt-3 flex flex-wrap gap-1">
                  {primaryKeys.length ? (
                    primaryKeys.map((key) => (
                      <Badge key={key} variant="secondary" className="gap-1 px-1.5 py-0 text-[9px]">
                        <KeyRound className="h-2.5 w-2.5" />
                        {key}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-[9px] text-muted-foreground">
                      {t("Ingen deklarerad primärnyckel", "No declared primary key")}
                    </span>
                  )}
                </div>
                {index < dataset.tables.length - 1 && (
                  <div className="mt-3 flex items-center gap-2 text-[9px] text-muted-foreground">
                    <span className="h-px flex-1 bg-border" />
                    {t("Utforska schema", "Explore schema")}
                    <ArrowRight className="h-3 w-3" />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <h3 className="font-mono text-[10px] uppercase tracking-[0.13em] text-muted-foreground">
          {t("Deklarerade relationer", "Declared relationships")}
        </h3>
        {integrity.relationships.length ? (
          <div className="grid gap-2 lg:grid-cols-2">
            {integrity.relationships.map((relationship) => (
              <button
                key={relationship.id}
                type="button"
                onClick={() => onSelectTable(relationship.sourceTable)}
                className={`flex min-w-0 items-center gap-2 border px-3 py-2.5 text-left transition-colors hover:bg-accent/35 ${
                  relationship.status === "fail"
                    ? "border-warning/50 bg-warning/5"
                    : "border-border/70 bg-card"
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 font-mono text-[10px]">
                    <span className="truncate">
                      {relationship.targetTable}.{relationship.targetColumn}
                    </span>
                    <ArrowRight className="h-3 w-3 shrink-0 text-chart-2" />
                    <span className="truncate">
                      {relationship.sourceTable}.{relationship.sourceColumn}
                    </span>
                  </span>
                  <span className="mt-1 block text-[9px] text-muted-foreground">
                    {relationship.cardinality === "one-to-many" ? "1 → N" : "1 → 1"}
                    {" · "}
                    {relationship.references.toLocaleString()} {t("referenser", "references")}
                    {relationship.orphanReferences > 0
                      ? ` · ${relationship.orphanReferences} ${t("föräldralösa", "orphaned")}`
                      : ""}
                  </span>
                </span>
                <Badge
                  variant={relationship.status === "pass" ? "secondary" : "outline"}
                  className="shrink-0 text-[9px]"
                >
                  {relationshipStatusLabel(relationship.status, sv)}
                </Badge>
              </button>
            ))}
          </div>
        ) : (
          <p className="border border-dashed border-border/80 px-3 py-4 text-xs text-muted-foreground">
            {t(
              "Motorn deklarerade inga främmande nycklar för det här datasetet. Inga relationer har härletts eller hittats på.",
              "The generator declared no foreign keys for this dataset. No relationships have been inferred or fabricated.",
            )}
          </p>
        )}
      </div>

      <Card className="overflow-hidden border-border/75">
        <CardHeader className="border-b border-border/65 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="font-display text-sm">
              {t("Tabellinspektör", "Table inspector")}
              <span className="ml-2 font-mono text-[10px] font-normal text-muted-foreground">
                {selectedTable.name}
              </span>
            </CardTitle>
            <Badge variant="outline">
              {selectedTable.rows.length.toLocaleString()} {t("poster", "records")}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="max-h-[420px] overflow-y-auto px-4 py-2">
          <FieldList table={selectedTable} integrity={integrity} language={language} />
        </CardContent>
      </Card>

      <div className="grid gap-2 sm:grid-cols-2">
        {integrity.checks.map((check) => (
          <div
            key={check.id}
            className="flex items-center justify-between gap-3 border border-border/65 bg-background/30 px-3 py-2"
          >
            <span className="min-w-0 truncate text-[10px]">{check.label}</span>
            <span
              className={`shrink-0 font-mono text-[9px] ${
                check.status === "pass"
                  ? "text-success"
                  : check.status === "fail"
                    ? "text-warning"
                    : "text-muted-foreground"
              }`}
            >
              {check.status === "pass"
                ? t("GODKÄND", "PASS")
                : check.status === "fail"
                  ? t(`${check.affected} FEL`, `${check.affected} FAIL`)
                  : t("EJ KONTROLLERAD", "NOT CHECKED")}
              {check.total > 0 ? ` · ${check.affected}/${check.total}` : ""}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
