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
  const body = filtered.rows.map((row) =>
    filtered.columns.map((c) => escapeCsv(row[c.key])).join(","),
  );
  return [header, ...body].join("\r\n");
}

export function toJson(table: GeneratedTable, selectedColumns?: string[]): string {
  const filtered = filterTable(table, selectedColumns);
  return JSON.stringify(filtered.rows, null, 2);
}

export function toApiReadyJson(
  dataset: GeneratedDataset,
  tableIndex = 0,
  selectedColumns?: string[],
): string {
  const meta = {
    generator: "DataForge Synthetic Data Platform",
    synthetic: true,
    disclaimer:
      "100% synthetic test data. Not derived from real individuals. Synthetic data is not automatically GDPR-compliant in every possible use case.",
    category: dataset.category,
    seed: dataset.config.seed,
    generatorVersion: dataset.config.generatorVersion,
    configVersion: dataset.config.configVersion,
    generatedAt: dataset.generatedAt,
  };

  if (tableIndex === -1) {
    const tables = dataset.tables.map((table) => filterTable(table, selectedColumns));
    return JSON.stringify(
      {
        meta: {
          ...meta,
          recordCount: tables.reduce((sum, table) => sum + table.rows.length, 0),
        },
        tables: tables.map((table) => ({
          name: table.name,
          recordCount: table.rows.length,
          data: table.rows,
        })),
      },
      null,
      2,
    );
  }

  const target = filterTable(dataset.tables[tableIndex] ?? dataset.tables[0]!, selectedColumns);
  return JSON.stringify(
    {
      meta: { ...meta, table: target.name, recordCount: target.rows.length },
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

function toXmlName(value: string): string {
  const normalized = value.trim().replace(/[^a-zA-Z0-9_.-]/g, "_");
  const safe = normalized || "field";
  return /^[a-zA-Z_]/.test(safe) ? safe : `field_${safe}`;
}

export function toXml(table: GeneratedTable, selectedColumns?: string[]): string {
  const filtered = filterTable(table, selectedColumns);
  const items = filtered.rows
    .map((row) => {
      const cols = filtered.columns
        .map((c) => {
          const key = toXmlName(c.key);
          return `    <${key}>${escapeXml(row[c.key])}</${key}>`;
        })
        .join("\n");
      return `  <record>\n${cols}\n  </record>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<dataset name="${escapeXml(filtered.name)}" synthetic="true">\n${items}\n</dataset>`;
}

export type SqlDialect = "sqlserver" | "postgres" | "mysql" | "sqlite";

export interface SqlExportOptions {
  dialect?: SqlDialect;
  createTable?: boolean;
  allTables?: boolean;
}

function sqlLiteral(val: unknown, dialect: SqlDialect): string {
  if (val === null || val === undefined) return "NULL";
  if (typeof val === "number") return String(val);
  if (typeof val === "boolean") {
    if (dialect === "sqlserver" || dialect === "mysql" || dialect === "sqlite")
      return val ? "1" : "0";
    return val ? "TRUE" : "FALSE";
  }
  const escaped = String(val).replace(/'/g, "''");
  return dialect === "sqlserver" ? `N'${escaped}'` : `'${escaped}'`;
}

function quoteSqlIdentifier(value: string, dialect: SqlDialect): string {
  if (dialect === "sqlserver") {
    const escaped = value.replace(/]/g, "]]");
    return `[${escaped}]`;
  }
  if (dialect === "mysql") return `\`${value.replace(/`/g, "``")}\``;
  return `"${value.replace(/"/g, '""')}"`;
}

function sqlType(type: GeneratedTable["columns"][number]["type"], dialect: SqlDialect): string {
  switch (type) {
    case "number":
    case "currency":
      return dialect === "mysql"
        ? "DECIMAL(18,4)"
        : dialect === "sqlite"
          ? "NUMERIC"
          : "DECIMAL(18,4)";
    case "date":
      return dialect === "sqlite" ? "TEXT" : "DATE";
    case "boolean":
      return dialect === "sqlserver"
        ? "BIT"
        : dialect === "mysql"
          ? "BOOLEAN"
          : dialect === "sqlite"
            ? "INTEGER"
            : "BOOLEAN";
    case "json":
      return dialect === "sqlserver" ? "NVARCHAR(MAX)" : dialect === "mysql" ? "LONGTEXT" : "TEXT";
    default:
      return dialect === "sqlserver"
        ? "NVARCHAR(MAX)"
        : dialect === "mysql"
          ? "LONGTEXT"
          : dialect === "sqlite"
            ? "TEXT"
            : "TEXT";
  }
}

function sqlTableName(tableName: string, dialect: SqlDialect): string {
  const name = tableName.replace(/[^a-zA-Z0-9_]/g, "_") || "synthetic_data";
  if (dialect === "sqlserver") return `[dbo].${quoteSqlIdentifier(name, dialect)}`;
  if (dialect === "postgres") return `"public".${quoteSqlIdentifier(name, dialect)}`;
  return quoteSqlIdentifier(name, dialect);
}

export function toSql(
  table: GeneratedTable,
  selectedColumns?: string[],
  options: SqlExportOptions = {},
): string {
  const filtered = filterTable(table, selectedColumns);
  const dialect = options.dialect ?? "sqlserver";
  const target = sqlTableName(filtered.name, dialect);
  const colList = filtered.columns.map((c) => quoteSqlIdentifier(c.key, dialect)).join(", ");
  const header = `-- DataForge synthetic test data; dialect: ${dialect}\n`;
  const tableDefinition = [
    ...filtered.columns.map(
      (column) =>
        `  ${quoteSqlIdentifier(column.key, dialect)} ${sqlType(column.type, dialect)} NULL`,
    ),
    ...(options.allTables && filtered.primaryKey?.length
      ? [
          `  CONSTRAINT ${quoteSqlIdentifier(`pk_${filtered.name}`, dialect)} PRIMARY KEY (${filtered.primaryKey
            .map((column) => quoteSqlIdentifier(column, dialect))
            .join(", ")})`,
        ]
      : []),
    ...(options.allTables
      ? (filtered.foreignKeys ?? []).map(
          (foreignKey) =>
            `  CONSTRAINT ${quoteSqlIdentifier(
              `fk_${filtered.name}_${foreignKey.column}`,
              dialect,
            )} FOREIGN KEY (${quoteSqlIdentifier(foreignKey.column, dialect)}) REFERENCES ${sqlTableName(
              foreignKey.referencedTable,
              dialect,
            )} (${quoteSqlIdentifier(foreignKey.referencedColumn, dialect)})`,
        )
      : []),
  ].join(",\n");
  let create = "";
  if (options.createTable !== false) {
    if (dialect === "sqlserver") {
      const objectName =
        `dbo.${filtered.name.replace(/[^a-zA-Z0-9_]/g, "_") || "synthetic_data"}`.replace(
          /'/g,
          "''",
        );
      create = `IF OBJECT_ID(N'${objectName}', N'U') IS NULL\nBEGIN\n  CREATE TABLE ${target} (\n${tableDefinition}\n  );\nEND;\n\n`;
    } else {
      create = `CREATE TABLE IF NOT EXISTS ${target} (\n${tableDefinition}\n);\n\n`;
    }
  }
  const lines = filtered.rows.map(
    (row) =>
      `INSERT INTO ${target} (${colList}) VALUES (${filtered.columns.map((c) => sqlLiteral(row[c.key], dialect)).join(", ")});`,
  );
  return header + create + lines.join("\n");
}

export function serializeExport(
  dataset: GeneratedDataset,
  format: Exclude<ExportFormat, "xlsx">,
  tableIndex = 0,
  selectedColumns?: string[],
  sqlOptions?: SqlExportOptions,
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
      return sqlOptions?.allTables
        ? dataset.tables.map((item) => toSql(item, undefined, sqlOptions)).join("\n\n")
        : toSql(table, selectedColumns, sqlOptions);
  }
}

export function downloadExport(
  dataset: GeneratedDataset,
  format: ExportFormat,
  tableIndex = 0,
  selectedColumns?: string[],
  sqlOptions?: SqlExportOptions,
): void {
  const table = dataset.tables[tableIndex] ?? dataset.tables[0]!;
  const safeBaseTableName = table.name.replace(/[^a-zA-Z0-9_-]/g, "_") || "synthetic_data";
  const baseName = `${safeBaseTableName}_${dataset.generatedAt.slice(0, 10)}`;

  if (format === "xlsx") {
    const wb = XLSX.utils.book_new();
    dataset.tables.forEach((t, idx) => {
      const target = idx === tableIndex ? filterTable(t, selectedColumns) : t;
      const sheet = XLSX.utils.json_to_sheet(target.rows);
      const sheetName = target.name.replace(/[\\/*?:[\]]/g, "_").slice(0, 31) || `Sheet${idx + 1}`;
      XLSX.utils.book_append_sheet(wb, sheet, sheetName);
    });
    XLSX.writeFile(wb, `${baseName}.xlsx`);
    return;
  }

  const content = serializeExport(dataset, format, tableIndex, selectedColumns, sqlOptions);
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
