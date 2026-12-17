import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowUpDown,
  CheckCircle2,
  Columns3,
  Copy,
  GitBranch,
  Download,
  Search,
  ShieldAlert,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DataUniverseGraph } from "@/components/DataUniverseGraph";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { downloadExport, serializeExport, type SqlDialect } from "@/lib/generator/exporters";
import type { ExportFormat, GeneratedDataset } from "@/lib/generator/types";
import { useAppPrefs } from "@/lib/i18n";
import { appendExportAudit, evaluateDataPolicy } from "@/lib/data-governance";
import { useWorkspace } from "@/lib/workspace-store";

const EXPORT_FORMATS: Array<{ id: ExportFormat; label: string }> = [
  { id: "csv", label: "CSV" },
  { id: "json", label: "JSON" },
  { id: "api-json", label: "API JSON" },
  { id: "xml", label: "XML" },
  { id: "sql", label: "SQL" },
  { id: "xlsx", label: "XLSX" },
];

interface Props {
  dataset: GeneratedDataset;
  isStale?: boolean;
  onExported?: (format: ExportFormat) => void;
}

export function DataPreviewTable({ dataset, isStale = false, onExported }: Props) {
  const { lang, t } = useAppPrefs();
  const { activeProject } = useWorkspace();
  const [tableIdx, setTableIdx] = useState(0);
  const [query, setQuery] = useState("");
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);
  const [hiddenCols, setHiddenCols] = useState<Record<string, boolean>>({});
  const [previewMode, setPreviewMode] = useState<"rows" | "universe">("rows");
  const [sqlDialogOpen, setSqlDialogOpen] = useState(false);
  const [sqlDialect, setSqlDialect] = useState<SqlDialect>("sqlserver");
  const [createSqlTable, setCreateSqlTable] = useState(true);
  const [exportAllSqlTables, setExportAllSqlTables] = useState(false);

  const activeTable = dataset.tables[tableIdx] ?? dataset.tables[0]!;
  useEffect(() => {
    setTableIdx(0);
    setPage(1);
    setHiddenCols({});
    setPreviewMode("rows");
  }, [dataset.id]);
  const visibleCols = useMemo(
    () => activeTable.columns.filter((c) => !hiddenCols[c.key]),
    [activeTable.columns, hiddenCols],
  );
  const selectedColKeys = useMemo(() => visibleCols.map((c) => c.key), [visibleCols]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = q
      ? activeTable.rows.filter((r) =>
          Object.values(r).some((v) =>
            String(v ?? "")
              .toLowerCase()
              .includes(q),
          ),
        )
      : activeTable.rows;
    if (!sortCol) return base;
    return [...base].sort((a, b) => {
      const av = a[sortCol] ?? "";
      const bv = b[sortCol] ?? "";
      if (typeof av === "number" && typeof bv === "number") return sortAsc ? av - bv : bv - av;
      return sortAsc ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
    });
  }, [activeTable.rows, query, sortCol, sortAsc]);

  const pageSize = 15;
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: string) => {
    if (sortCol === key) setSortAsc(!sortAsc);
    else {
      setSortCol(key);
      setSortAsc(true);
    }
  };

  const handleDownload = (
    format: ExportFormat,
    sqlOptions?: { dialect: SqlDialect; createTable: boolean; allTables?: boolean },
  ) => {
    try {
      const fieldNames = dataset.tables.flatMap((table) =>
        table.columns.map((column) => column.key),
      );
      const evaluation = evaluateDataPolicy({
        country: dataset.config.country,
        fieldNames,
        containsRealPii: !dataset.validation.syntheticVerified,
        syntheticOnly: dataset.validation.syntheticVerified,
      });
      appendExportAudit({
        organizationId: null,
        projectId: activeProject.id,
        environment: activeProject.environment,
        actor: "local-user",
        exportFormat: format,
        recordCount: dataset.validation.totalRows,
        seed: dataset.config.seed,
        configurationHash: `${dataset.id}:${dataset.generatedAt}`,
        policyResult: evaluation.passed ? "passed" : "blocked",
        blockedReasons: evaluation.blockedReasons,
      });
      if (!evaluation.passed) {
        toast.error(
          t(
            `Export blockerad: ${evaluation.blockedReasons.join(" ")}`,
            `Export blocked: ${evaluation.blockedReasons.join(" ")}`,
          ),
        );
        return;
      }
      downloadExport(
        dataset,
        format,
        tableIdx,
        sqlOptions?.allTables ? undefined : selectedColKeys,
        sqlOptions,
      );
      onExported?.(format);
      toast.success(t(`Exporterade ${format.toUpperCase()}.`, `Exported ${format.toUpperCase()}.`));
    } catch {
      toast.error(t("Exporten misslyckades. Försök igen.", "The export failed. Please try again."));
    }
  };

  const handleCopyJson = async () => {
    try {
      const text = serializeExport(dataset, "json", tableIdx, selectedColKeys);
      await navigator.clipboard.writeText(text);
      toast.success(t("JSON kopierad till urklipp.", "JSON copied to clipboard."));
    } catch {
      toast.error(
        t(
          "Kunde inte kopiera. Tillåt urklippsåtkomst och försök igen.",
          "Could not copy. Allow clipboard access and try again.",
        ),
      );
    }
  };

  const toggleColumn = (key: string, checked: boolean) => {
    if (!checked && visibleCols.length === 1 && !hiddenCols[key]) {
      toast.info(
        t("Minst en kolumn måste vara synlig.", "At least one column must remain visible."),
      );
      return;
    }
    setHiddenCols((prev) => ({ ...prev, [key]: !checked }));
  };

  const { validation } = dataset;

  return (
    <>
      <Card>
        <CardHeader className="space-y-3 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="font-display text-base">
              {t("Förhandsgranskning & export", "Preview & Export")}{" "}
              <span className="font-mono text-xs font-normal text-muted-foreground">
                ({activeTable.rows.length} {t("rader", "rows")})
              </span>
            </CardTitle>

            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant={validation.syntheticVerified ? "secondary" : "destructive"}
                className="gap-1"
              >
                {validation.syntheticVerified ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                ) : (
                  <ShieldAlert className="h-3.5 w-3.5" />
                )}
                {validation.syntheticVerified
                  ? t("100 % Syntetisk", "100% Synthetic")
                  : t("Kontrollera data", "Check data")}
              </Badge>
              {validation.reservedDomainsOnly && (
                <Badge variant="outline">{t("Reserverade domäner", "Reserved domains")}</Badge>
              )}
              {isStale && (
                <Badge variant="outline" className="border-warning text-warning-foreground">
                  {t("Inställningar ändrade — generera igen", "Settings changed — generate again")}
                </Badge>
              )}
              {validation.nullCells > 0 && (
                <Badge variant="outline">NULL: {validation.nullCells}</Badge>
              )}
              {validation.duplicateRows > 0 && (
                <Badge variant="outline">
                  {t("Dubbletter", "Duplicates")}: {validation.duplicateRows}
                </Badge>
              )}
            </div>
          </div>

          <div
            role="tablist"
            aria-label={t("Vy för dataset", "Dataset views")}
            className="flex w-fit items-center gap-1 border-b border-border/70"
          >
            <Button
              type="button"
              role="tab"
              aria-selected={previewMode === "rows"}
              variant={previewMode === "rows" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setPreviewMode("rows")}
            >
              <Columns3 className="mr-1.5 h-3.5 w-3.5" />
              {t("Rader", "Rows")}
            </Button>
            <Button
              type="button"
              role="tab"
              aria-selected={previewMode === "universe"}
              variant={previewMode === "universe" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setPreviewMode("universe")}
            >
              <GitBranch className="mr-1.5 h-3.5 w-3.5" />
              {t("Data Universe", "Data Universe")}
            </Button>
          </div>

          {previewMode === "rows" && dataset.tables.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {dataset.tables.map((tbl, idx) => (
                <Button
                  key={tbl.name}
                  size="sm"
                  variant={idx === tableIdx ? "default" : "outline"}
                  onClick={() => {
                    setTableIdx(idx);
                    setPage(1);
                    setHiddenCols({});
                  }}
                >
                  {lang === "sv" ? tbl.labelSv : tbl.labelEn} ({tbl.rows.length})
                </Button>
              ))}
            </div>
          )}

          {previewMode === "rows" && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <div className="relative w-full max-w-xs">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setPage(1);
                    }}
                    placeholder={t("Sök i rader...", "Search rows...")}
                    aria-label={t("Sök i genererade rader", "Search generated rows")}
                    className="pl-8"
                  />
                </div>

                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm">
                      <Columns3 className="mr-1.5 h-3.5 w-3.5" />
                      {t("Kolumner", "Columns")} ({visibleCols.length}/{activeTable.columns.length})
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-56 p-3" align="start">
                    <div className="space-y-2">
                      {activeTable.columns.map((col) => (
                        <label
                          key={col.key}
                          className="flex cursor-pointer items-center gap-2 text-xs"
                        >
                          <Checkbox
                            checked={!hiddenCols[col.key]}
                            onCheckedChange={(checked) => toggleColumn(col.key, checked === true)}
                          />
                          <span className="truncate font-mono">{col.key}</span>
                        </label>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={visibleCols.length === 0}
                  onClick={() => void handleCopyJson()}
                >
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                  {t("Kopiera JSON", "Copy JSON")}
                </Button>
                {EXPORT_FORMATS.map((fmt) => (
                  <Button
                    key={fmt.id}
                    variant="secondary"
                    size="sm"
                    disabled={visibleCols.length === 0}
                    onClick={() =>
                      fmt.id === "sql" ? setSqlDialogOpen(true) : handleDownload(fmt.id)
                    }
                  >
                    <Download className="mr-1 h-3 w-3" />
                    {fmt.label}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </CardHeader>

        {previewMode === "universe" ? (
          <CardContent>
            <DataUniverseGraph
              dataset={dataset}
              selectedTableName={activeTable.name}
              onSelectTable={(tableName) => {
                const index = dataset.tables.findIndex((table) => table.name === tableName);
                if (index >= 0) setTableIdx(index);
              }}
              language={lang}
            />
          </CardContent>
        ) : (
          <CardContent className="space-y-3">
            <div className="overflow-x-auto rounded-md border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    {visibleCols.map((col) => (
                      <TableHead key={col.key} className="whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleSort(col.key)}
                          className="inline-flex items-center gap-1 font-mono text-xs hover:text-foreground"
                        >
                          {col.key}
                          <ArrowUpDown className="h-3 w-3 opacity-60" />
                        </button>
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pageRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={Math.max(1, visibleCols.length)}
                        className="py-8 text-center text-sm text-muted-foreground"
                      >
                        {t("Inga matchande rader.", "No matching rows.")}
                      </TableCell>
                    </TableRow>
                  ) : (
                    pageRows.map((row, rIdx) => (
                      <TableRow key={rIdx}>
                        {visibleCols.map((col) => {
                          const val = row[col.key];
                          return (
                            <TableCell
                              key={col.key}
                              className="max-w-56 truncate font-mono text-xs"
                            >
                              {val === null || val === undefined ? (
                                <span className="italic text-muted-foreground">NULL</span>
                              ) : (
                                String(val)
                              )}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                {t("Sida", "Page")} {safePage} / {totalPages} ({filteredRows.length}{" "}
                {t("rader", "rows")})
              </span>
              <div className="flex gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  {t("Föregående", "Previous")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  {t("Nästa", "Next")}
                </Button>
              </div>
            </div>
          </CardContent>
        )}
      </Card>
      <Dialog open={sqlDialogOpen} onOpenChange={setSqlDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("Förbered SQL-fil", "Prepare SQL file")}</DialogTitle>
            <DialogDescription>
              {t(
                "Välj databasen du kör frågan i. SQL Server är förvalt. Filen innehåller instruktioner för att skapa tabellen och lägga in raderna.",
                "Choose the database where you will run the query. SQL Server is selected by default. The file includes statements to create the table and insert the rows.",
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="sql-dialect">{t("Databas", "Database")}</Label>
              <Select
                value={sqlDialect}
                onValueChange={(value) => setSqlDialect(value as SqlDialect)}
              >
                <SelectTrigger id="sql-dialect">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sqlserver">Microsoft SQL Server / Azure SQL</SelectItem>
                  <SelectItem value="postgres">PostgreSQL</SelectItem>
                  <SelectItem value="mysql">MySQL</SelectItem>
                  <SelectItem value="sqlite">SQLite</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <label className="flex cursor-pointer items-start gap-2 text-sm">
              <Checkbox
                checked={createSqlTable}
                onCheckedChange={(checked) => setCreateSqlTable(checked === true)}
              />
              <span>
                <span className="block font-medium">
                  {t("Skapa tabellen om den saknas", "Create the table if it does not exist")}
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {t(
                    "Avmarkera om tabellen redan finns med kompatibla kolumner.",
                    "Uncheck if the table already exists with compatible columns.",
                  )}
                </span>
              </span>
            </label>
            {dataset.tables.length > 1 && (
              <label className="flex cursor-pointer items-start gap-2 text-sm">
                <Checkbox
                  checked={exportAllSqlTables}
                  onCheckedChange={(checked) => setExportAllSqlTables(checked === true)}
                />
                <span>
                  <span className="block font-medium">
                    {t("Ta med alla relaterade tabeller", "Include all related tables")}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {t(
                      "Exporten tar med deklarerade primär- och främmande nycklar. Annars exporteras bara tabellen utan relationsbegränsningar.",
                      "Declared primary and foreign keys are included. Otherwise, only the selected table is exported without relationship constraints.",
                    )}
                  </span>
                </span>
              </label>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSqlDialogOpen(false)}>
              {t("Avbryt", "Cancel")}
            </Button>
            <Button
              onClick={() => {
                handleDownload("sql", {
                  dialect: sqlDialect,
                  createTable: createSqlTable,
                  allTables: exportAllSqlTables,
                });
                setSqlDialogOpen(false);
              }}
            >
              <Download className="mr-2 h-4 w-4" />
              {t("Ladda ner SQL", "Download SQL")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
