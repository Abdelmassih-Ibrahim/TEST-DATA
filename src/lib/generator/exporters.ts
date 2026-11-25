import * as XLSX from "xlsx";
import type { ExportFormat, GeneratedDataset, GeneratedTable } from "./types";

function filterTable(table: GeneratedTable, selectedColumns?: string[]): GeneratedTable {
  if (!selectedColumns || selectedColumns.length === 0) return table;
  const allowed = new Set(selectedColumns);
  const columns = table.columns.filter((c) => allowed.has(c.key));
  const rows = table.rows.map((r) => {
    const next: Record<string, string | number | boolean | null> = {};
    for (const col of columns) next[col.key] = r[col.key] ?? null;
    return next;
  });
  return { ...table, columns, rows };
}

function escapeCsv(val: unknown): string {
  if (val === null || val === undefined) return "";
  const str = String(val);
  if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

export function toCsv(table: GeneratedTable, selectedColumns?: string[]): string {
  const filtered = filterTable(table, selectedColumns);
  const header = filtered.columns.map((c) => escapeCsv(c.key)).join(",");
  const body = filtered.rows.map((row) => filtered.columns.map((c) => escapeCsv(row[c.key])).join(","));
  return [header, ...body].join("\n");
}

export function toJson(table: GeneratedTable, selectedColumns?: string[]): string {
  const filtered = filterTable(table, selectedColumns);
  return JSON.stringify(filtered.rows, null, 2);
}

export function toApiReadyJson(dataset: GeneratedDataset, tableIndex = 0, selectedColumns?: string[]): string {
  const target = filterTable(dataset.tables[tableIndex] ?? dataset.tables[0]!, selectedColumns);
  return JSON.stringify(
    {
      meta: {
        generator: "DataForge Synthetic Data Platform",
        synthetic: true,
        disclaimer:
          "100% synthetic test data. Not derived from real individuals. Synthetic data is not automatically GDPR-compliant in every possible use case.",
        category: dataset.category,
        table: target.name,
        recordCount: target.rows.length,
        generatedAt: dataset.generatedAt,
      },
      data: target.rows,
    },
    null,
    2,
  );
}

function escapeXml(val: unknown): string {
  if (val === null || val === undefined) return "";
  return String(val)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function toXml(table: GeneratedTable, selectedColumns?: string[]): string {
  const filtered = filterTable(table, selectedColumns);
  const items = filtered.rows
    .map((row) => {
      const cols = filtered.columns
        .map((c) => `    <${c.key}>${escapeXml(row[c.key])}</${c.key}>`)
        .join("\n");
      return `  <record>\n${cols}\n  </record>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<dataset name="${escapeXml(filtered.name)}" synthetic="true">\n${items}\n</dataset>`;
}

function sqlLiteral(val: unknown): string {
  if (val === null || val === undefined) return "NULL";
  if (typeof val === "number") return String(val);
  if (typeof val === "boolean") return val ? "TRUE" : "FALSE";
  return `'${String(val).replace(/'/g, "''")}'`;
}

export function toSql(table: GeneratedTable, selectedColumns?: string[]): string {
  const filtered = filterTable(table, selectedColumns);
  const safeTable = filtered.name.replace(/[^a-zA-Z0-9_]/g, "_");
  const colList = filtered.columns.map((c) => `"${c.key}"`).join(", ");
  const header = `-- DataForge Synthetic SQL Export (100% fictional test records)\n`;
  const lines = filtered.rows.map(
    (row) => `INSERT INTO "${safeTable}" (${colList}) VALUES (${filtered.columns.map((c) => sqlLiteral(row[c.key])).join(", ")});`,
  );
  return header + lines.join("\n");
}

export function serializeExport(
  dataset: GeneratedDataset,
  format: Exclude<ExportFormat, "xlsx">,
  tableIndex = 0,
  selectedColumns?: string[],
): string {
  const table = dataset.tables[tableIndex] ?? dataset.tables[0]!;
  switch (format) {
    case "csv":
      return toCsv(table, selectedColumns);
    case "json":
      return toJson(table, selectedColumns);
    case "api-json":
      return toApiReadyJson(dataset, tableIndex, selectedColumns);
    case "xml":
      return toXml(table, selectedColumns);
    case "sql":
      return toSql(table, selectedColumns);
  }
}

export function downloadExport(
  dataset: GeneratedDataset,
  format: ExportFormat,
  tableIndex = 0,
  selectedColumns?: string[],
): void {
  const table = dataset.tables[tableIndex] ?? dataset.tables[0]!;
  const baseName = `${table.name}_${dataset.generatedAt.slice(0, 10)}`;

  if (format === "xlsx") {
    const wb = XLSX.utils.book_new();
    dataset.tables.forEach((t, idx) => {
      const target = idx === tableIndex ? filterTable(t, selectedColumns) : t;
      const sheet = XLSX.utils.json_to_sheet(target.rows);
      XLSX.utils.book_append_sheet(wb, sheet, target.name.slice(0, 31));
    });
    XLSX.writeFile(wb, `${baseName}.xlsx`);
    return;
  }

  const content = serializeExport(dataset, format, tableIndex, selectedColumns);
  const mimeMap: Record<Exclude<ExportFormat, "xlsx">, { mime: string; ext: string }> = {
    csv: { mime: "text/csv;charset=utf-8", ext: "csv" },
    json: { mime: "application/json;charset=utf-8", ext: "json" },
    "api-json": { mime: "application/json;charset=utf-8", ext: "api.json" },
    xml: { mime: "application/xml;charset=utf-8", ext: "xml" },
    sql: { mime: "text/sql;charset=utf-8", ext: "sql" },
  };
  const { mime, ext } = mimeMap[format];
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${baseName}.${ext}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}