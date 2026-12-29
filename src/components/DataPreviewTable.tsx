import { useMemo, useState } from "react";
import { ColumnScrollButtons, ColumnViewport } from "@/components/ColumnScroll";
import { useColumnScroll } from "@/hooks/use-column-scroll";
import { toast } from "sonner";
import {
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ArrowUp,
  ArrowDown,
  FlaskConical,
  Table2,
  Columns3,
  Copy,
  GitBranch,
  Download,
  Search,
  ShieldAlert,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { DatasetSummary } from "@/components/DatasetSummary";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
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
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { downloadExport, serializeExport, type SqlDialect } from "@/lib/generator/exporters";
import type { ExportFormat, FieldType, GeneratedDataset } from "@/lib/generator/types";
import { useAppPrefs } from "@/lib/i18n";
import { cn } from "@/lib/utils";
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

function isNumeric(type: FieldType) {
  return type === "number" || type === "currency";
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
  const scroll = useColumnScroll(tableIdx, previewMode === "rows");
  const [sqlDialogOpen, setSqlDialogOpen] = useState(false);
  const [sqlDialect, setSqlDialect] = useState<SqlDialect>("sqlserver");
  const [createSqlTable, setCreateSqlTable] = useState(true);
  const [exportAllSqlTables, setExportAllSqlTables] = useState(false);

  const activeTable = dataset.tables[tableIdx] ?? dataset.tables[0]!;
  const switchTable = (index: number) => {
    setTableIdx(index);
    setQuery("");
    setSortCol(null);
    setPage(1);
    setHiddenCols({});
  };
  const visibleCols = useMemo(
    () => activeTable.columns.filter((c) => !hiddenCols[c.key]),
    [activeTable.columns, hiddenCols],
  );
  const selectedColKeys = useMemo(() => visibleCols.map((c) => c.key), [visibleCols]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = q
      ? activeTable.rows.filter((r) =>
          visibleCols.some(({ key }) =>
            String(r[key] ?? "NULL")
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
  }, [activeTable.rows, query, sortCol, sortAsc, visibleCols]);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const pageRows = filteredRows.slice(start, start + pageSize);

  const toggleSort = (key: string) => {
    setPage(1);
    if (sortCol === key) setSortAsc(!sortAsc);
    else {
      setSortCol(key);
      setSortAsc(true);
    }
  };

  const filtered = query.trim().length > 0;
  const exportDisabled = isStale || !visibleCols.length || !filteredRows.length;
  const exportData = {
    ...dataset,
    tables: dataset.tables.map((table, index) =>
      index === tableIdx ? { ...table, rows: filteredRows } : table,
    ),
  };
  const allowExport = (format: string, allTables = false) => {
    if (exportDisabled) return false;
    const fieldNames = dataset.tables.flatMap((table) => table.columns.map((column) => column.key));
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
      recordCount: allTables ? dataset.validation.totalRows : filteredRows.length,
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
      return false;
    }
    return true;
  };

  const handleDownload = (
    format: ExportFormat,
    sqlOptions?: { dialect: SqlDialect; createTable: boolean; allTables?: boolean },
  ) => {
    try {
      if (!allowExport(format, (format === "xlsx" && !filtered) || sqlOptions?.allTables)) return;
      downloadExport(
        filtered ? { ...exportData, tables: [exportData.tables[tableIdx]!] } : exportData,
        format,
        filtered ? 0 : tableIdx,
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
      if (!allowExport("clipboard-json")) return;
      const text = serializeExport(exportData, "json", tableIdx, selectedColKeys);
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
    if (!checked && sortCol === key) setSortCol(null);
    setPage(1);
    setHiddenCols((prev) => ({ ...prev, [key]: !checked }));
  };

  return (
    <>
      <Card className="@container">
        <CardHeader className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="step-heading">
              <span>3</span>
              {t("Förhandsvisning", "Preview")}
            </h2>
            {previewMode === "rows" && (
              <div className="flex items-center gap-2">
                <Button
                  size="icon"
                  variant="outline"
                  aria-label={t("Kopiera JSON", "Copy JSON")}
                  title={t("Kopiera JSON", "Copy JSON")}
                  disabled={exportDisabled}
                  onClick={() => void handleCopyJson()}
                >
                  <Copy />
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" disabled={exportDisabled}>
                      <Download /> {t("Exportera", "Export")} <ChevronDown />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-60 p-1.5">
                    <DropdownMenuLabel className="text-xs text-muted-foreground">
                      {filteredRows.length} {t("rader", "rows")} · {visibleCols.length}{" "}
                      {t("kolumner", "columns")}
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {EXPORT_FORMATS.map(({ id, label }) => (
                      <DropdownMenuItem
                        key={id}
                        onSelect={() =>
                          id === "sql" ? setSqlDialogOpen(true) : handleDownload(id)
                        }
                      >
                        <Download />
                        {label}
                        {id === "xlsx" && !filtered && dataset.tables.length > 1 && (
                          <span className="ml-auto text-xs text-muted-foreground">
                            {t("Alla tabeller", "All tables")}
                          </span>
                        )}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}
          </div>
          {isStale && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-md border border-warning/40 bg-warning/10 p-3 text-[13px] text-warning"
            >
              <ShieldAlert className="size-4 shrink-0" />
              {t(
                "Inställningarna har ändrats. Generera på nytt före export.",
                "Settings have changed. Generate again before exporting.",
              )}
            </div>
          )}
          <DatasetSummary dataset={dataset} />
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <div className="flex gap-1">
              <Button
                aria-pressed={previewMode === "rows"}
                size="sm"
                variant={previewMode === "rows" ? "secondary" : "ghost"}
                onClick={() => setPreviewMode("rows")}
              >
                <Table2 />
                {t("Tabell", "Table")}
              </Button>
              <Button
                aria-pressed={previewMode === "universe"}
                size="sm"
                variant={previewMode === "universe" ? "secondary" : "ghost"}
                onClick={() => setPreviewMode("universe")}
              >
                <GitBranch />
                {t("Relationer", "Relationships")}
              </Button>
            </div>
            {!isStale && (
              <Link
                to="/test-intelligence"
                hash="quality"
                className="inline-flex items-center gap-2 text-[13px] font-medium text-muted-foreground hover:text-foreground"
              >
                <FlaskConical className="size-4" /> {t("Testa data", "Test data")}
              </Link>
            )}
          </div>
          {previewMode === "rows" && dataset.tables.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {dataset.tables.map((tbl, idx) => (
                <Button
                  key={tbl.name}
                  size="sm"
                  variant={idx === tableIdx ? "default" : "outline"}
                  onClick={() => switchTable(idx)}
                >
                  {lang === "sv" ? tbl.labelSv : tbl.labelEn} ({tbl.rows.length})
                </Button>
              ))}
            </div>
          )}

          {previewMode === "rows" && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2">
                <div className="relative min-w-32 flex-1 @max-[28rem]:basis-full">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setPage(1);
                    }}
                    placeholder={t("Sök i rader...", "Search rows...")}
                    aria-label={t("Sök i genererade rader", "Search generated rows")}
                    type="search"
                    className="h-9 pl-8"
                  />
                </div>

                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm">
                      <Columns3 />
                      {t("Kolumner", "Columns")} ({visibleCols.length}/{activeTable.columns.length})
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="max-h-[55vh] w-56 overflow-y-auto p-3" align="start">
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
                <ColumnScrollButtons scroll={scroll} />
              </div>

              {filtered && (
                <p className="w-full text-xs text-muted-foreground" role="status">
                  {t(
                    `${filteredRows.length} träffar. Export och kopiering gäller endast sökträffarna.`,
                    `${filteredRows.length} matches. Export and copy include only matching rows.`,
                  )}
                </p>
              )}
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
                if (index >= 0) switchTable(index);
              }}
              language={lang}
            />
          </CardContent>
        ) : (
          <CardContent className="space-y-3 p-4 pt-0 sm:p-5 sm:pt-0">
            <div className="relative overflow-hidden rounded-md border">
              <ColumnViewport scroll={scroll} label={t("Genererade rader", "Generated rows")}>
                <table
                  className="w-full text-[13px]"
                  aria-label={t(activeTable.labelSv, activeTable.labelEn)}
                >
                  <TableHeader>
                    <TableRow>
                      {visibleCols.map((col) => (
                        <TableHead
                          key={col.key}
                          scope="col"
                          className={cn(
                            "h-10 whitespace-nowrap bg-muted px-0 text-xs normal-case tracking-normal",
                            sortCol === col.key &&
                              "bg-sidebar-accent text-sidebar-accent-foreground",
                          )}
                          aria-sort={
                            sortCol === col.key ? (sortAsc ? "ascending" : "descending") : "none"
                          }
                        >
                          <button
                            type="button"
                            onClick={() => toggleSort(col.key)}
                            className={cn(
                              "flex h-10 w-full items-center gap-1.5 px-3.5 font-mono font-medium transition-colors hover:bg-accent hover:text-foreground focus-visible:-outline-offset-2",
                              isNumeric(col.type) && "flex-row-reverse",
                            )}
                          >
                            {col.key}
                            {sortCol === col.key ? (
                              sortAsc ? (
                                <ArrowUp className="size-3" />
                              ) : (
                                <ArrowDown className="size-3" />
                              )
                            ) : (
                              <ArrowUpDown className="size-3 opacity-70" />
                            )}
                          </button>
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pageRows.map((row, rIdx) => (
                      <TableRow key={rIdx} className="even:bg-surface-subtle/45 hover:bg-accent/70">
                        {visibleCols.map((col) => {
                          const val = row[col.key];
                          return (
                            <TableCell
                              key={col.key}
                              title={String(val ?? "NULL")}
                              className={cn(
                                "max-w-64 truncate px-3.5 py-2.5",
                                col.type === "id" && "font-mono text-xs text-chart-2",
                                col.type === "date" && "font-mono text-xs tabular-nums",
                                isNumeric(col.type) &&
                                  "text-right font-mono text-xs font-medium tabular-nums",
                              )}
                            >
                              {val === null || val === undefined ? (
                                <span className="rounded bg-warning/10 px-1 font-mono text-xs text-warning">
                                  NULL
                                </span>
                              ) : (
                                String(val)
                              )}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    ))}
                  </TableBody>
                </table>
              </ColumnViewport>
              {!pageRows.length && (
                <div className="flex flex-col items-center gap-2 py-8 text-sm text-muted-foreground">
                  <Search className="size-5" />
                  {t("Inga matchande rader.", "No matching rows.")}
                  {filtered && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setQuery("");
                        setPage(1);
                      }}
                    >
                      {t("Rensa sökning", "Clear search")}
                    </Button>
                  )}
                </div>
              )}
            </div>

            {pageRows.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums text-muted-foreground">
                <span aria-live="polite">
                  <span className="font-medium text-foreground">
                    {start + 1}–{start + pageRows.length}
                  </span>{" "}
                  {t("av", "of")} {filteredRows.length}{" "}
                  {filteredRows.length === 1 ? t("rad", "row") : t("rader", "rows")}
                </span>
                <nav
                  className="flex items-center gap-1"
                  aria-label={t("Tabellsidor", "Table pages")}
                >
                  <Button
                    variant="outline"
                    size="icon"
                    className="hidden @min-[28rem]:inline-flex"
                    disabled={safePage <= 1}
                    aria-label={t("Första sidan", "First page")}
                    title={t("Första sidan", "First page")}
                    onClick={() => setPage(1)}
                  >
                    <ChevronsLeft />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={t("Föregående", "Previous")}
                    title={t("Föregående", "Previous")}
                    disabled={safePage <= 1}
                    onClick={() => setPage(safePage - 1)}
                  >
                    <ChevronLeft />
                  </Button>
                  <span className="px-2">
                    <span className="sr-only @min-[28rem]:not-sr-only">{t("Sida", "Page")} </span>
                    <span className="font-medium text-foreground">{safePage}</span> / {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={t("Nästa", "Next")}
                    title={t("Nästa", "Next")}
                    disabled={safePage >= totalPages}
                    onClick={() => setPage(safePage + 1)}
                  >
                    <ChevronRight />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="hidden @min-[28rem]:inline-flex"
                    disabled={safePage >= totalPages}
                    aria-label={t("Sista sidan", "Last page")}
                    title={t("Sista sidan", "Last page")}
                    onClick={() => setPage(totalPages)}
                  >
                    <ChevronsRight />
                  </Button>
                </nav>
              </div>
            )}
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
            {!filtered && dataset.tables.length > 1 && (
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
                  allTables: !filtered && exportAllSqlTables,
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
