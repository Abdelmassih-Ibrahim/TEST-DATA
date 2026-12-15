import { strToU8, zipSync } from "fflate";
import {
  GENERATOR_CATEGORY_IDS,
  type FieldType,
  type GeneratedDataset,
  type GeneratedTable,
  type GeneratorConfig,
} from "@/lib/generator/types";
import type { TestCase, TestSeverity, ExpectedValidation } from "@/lib/test-intelligence/core";
import { isGeneratorConfig } from "@/lib/test-intelligence/workflows";
import {
  analyzeDatasetQuality,
  serializeTestCases,
  validateRelationships,
} from "@/lib/test-intelligence/core";

export interface TestRecipe {
  id: string;
  name: string;
  description: string;
  config: GeneratorConfig;
  cases: TestCase[];
  createdAt: string;
  updatedAt: string;
}

export interface DatasetSnapshotRow {
  identity: string;
  fingerprint: string;
}

export interface DatasetSnapshotTable {
  name: string;
  columns: GeneratedTable["columns"];
  rows: DatasetSnapshotRow[];
}

export interface DatasetSnapshot {
  id: string;
  name: string;
  createdAt: string;
  category: GeneratedDataset["category"];
  seed: number;
  tables: DatasetSnapshotTable[];
}

export interface SnapshotDiffTable {
  name: string;
  added: boolean;
  removed: boolean;
  addedColumns: string[];
  removedColumns: string[];
  changedColumnTypes: Array<{ field: string; before: string; after: string }>;
  rowsAdded: number;
  rowsRemoved: number;
  rowsChanged: number;
}

export interface SnapshotDiff {
  tables: SnapshotDiffTable[];
  summary: {
    tablesAdded: number;
    tablesRemoved: number;
    rowsAdded: number;
    rowsRemoved: number;
    rowsChanged: number;
    columnsAdded: number;
    columnsRemoved: number;
    columnTypesChanged: number;
  };
}

const CASES_KEY = "dataforge:test_intelligence:cases:v1";
const RECIPES_KEY = "dataforge:test_intelligence:recipes:v1";
const SNAPSHOTS_KEY = "dataforge:test_intelligence:snapshots:v1";
const MAX_SNAPSHOTS = 10;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isTestCase(value: unknown): value is TestCase {
  return (
    isObject(value) &&
    typeof value["id"] === "string" &&
    typeof value["fieldName"] === "string" &&
    (value["value"] === null || ["string", "number", "boolean"].includes(typeof value["value"])) &&
    (value["payload"] === undefined ||
      (isObject(value["payload"]) &&
        Object.values(value["payload"]).every(
          (item) => item === null || ["string", "number", "boolean"].includes(typeof item),
        ))) &&
    (value["http"] === undefined ||
      (isObject(value["http"]) &&
        typeof value["http"]["method"] === "string" &&
        typeof value["http"]["path"] === "string")) &&
    typeof value["category"] === "string" &&
    typeof value["description"] === "string" &&
    ["accept", "reject", "review"].includes(String(value["expectedValidation"])) &&
    ["low", "medium", "high", "critical"].includes(String(value["severity"])) &&
    (value["omitted"] === undefined || typeof value["omitted"] === "boolean")
  );
}

function isFieldType(value: unknown): value is FieldType {
  return [
    "string",
    "number",
    "date",
    "boolean",
    "email",
    "phone",
    "currency",
    "id",
    "json",
  ].includes(String(value));
}

function isColumn(value: unknown): value is GeneratedTable["columns"][number] {
  return (
    isObject(value) &&
    typeof value["key"] === "string" &&
    typeof value["label"] === "string" &&
    isFieldType(value["type"]) &&
    typeof value["required"] === "boolean"
  );
}

function isSnapshot(value: unknown): value is DatasetSnapshot {
  return (
    isObject(value) &&
    typeof value["id"] === "string" &&
    typeof value["name"] === "string" &&
    typeof value["createdAt"] === "string" &&
    GENERATOR_CATEGORY_IDS.includes(value["category"] as GeneratedDataset["category"]) &&
    typeof value["seed"] === "number" &&
    Array.isArray(value["tables"]) &&
    value["tables"].every(
      (table) =>
        isObject(table) &&
        typeof table["name"] === "string" &&
        Array.isArray(table["columns"]) &&
        table["columns"].every(isColumn) &&
        Array.isArray(table["rows"]) &&
        table["rows"].every(
          (row) =>
            isObject(row) &&
            typeof row["identity"] === "string" &&
            typeof row["fingerprint"] === "string",
        ),
    )
  );
}

function readList<T>(key: string, validate: (value: unknown) => value is T): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every(validate))
      throw new Error("Saved artifact data is invalid.");
    return parsed;
  } catch (error) {
    throw new Error(
      `Could not load Test Intelligence artifacts: ${error instanceof Error ? error.message : "storage error"}`,
    );
  }
}

function writeList<T>(key: string, items: T[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch (error) {
    throw new Error(
      `Could not save Test Intelligence artifacts: ${error instanceof Error ? error.message : "browser storage is unavailable"}`,
    );
  }
}

export function loadTestCases(): TestCase[] {
  return readList(CASES_KEY, isTestCase);
}

export function saveTestCases(cases: TestCase[]): void {
  writeList(CASES_KEY, cases);
}

function isRecipe(value: unknown): value is TestRecipe {
  return (
    isObject(value) &&
    typeof value["id"] === "string" &&
    typeof value["name"] === "string" &&
    typeof value["description"] === "string" &&
    isGeneratorConfig(value["config"]) &&
    Array.isArray(value["cases"]) &&
    value["cases"].every(isTestCase) &&
    typeof value["createdAt"] === "string" &&
    typeof value["updatedAt"] === "string"
  );
}

export function loadRecipes(): TestRecipe[] {
  return readList(RECIPES_KEY, isRecipe);
}

export function saveRecipes(recipes: TestRecipe[]): void {
  writeList(RECIPES_KEY, recipes);
}

export function loadDatasetSnapshots(): DatasetSnapshot[] {
  return readList(SNAPSHOTS_KEY, isSnapshot);
}

export function saveDatasetSnapshots(snapshots: DatasetSnapshot[]): void {
  if (snapshots.length > MAX_SNAPSHOTS) {
    throw new Error(`Keep at most ${MAX_SNAPSHOTS} comparison snapshots in this browser.`);
  }
  const encoded = JSON.stringify(snapshots);
  if (new TextEncoder().encode(encoded).byteLength > 3_000_000) {
    throw new Error(
      "Comparison snapshots exceed the 3 MB local-storage limit. Delete older baselines.",
    );
  }
  writeList(SNAPSHOTS_KEY, snapshots);
}

function stableKeyColumn(table: GeneratedTable): string | null {
  const candidates = table.columns.filter(
    (column) => column.key === "id" || column.key.endsWith("_id"),
  );
  return (
    candidates.find((column) => {
      const values = table.rows.map((row) => row[column.key]);
      return (
        values.every((value) => value !== null && value !== undefined && value !== "") &&
        new Set(values.map((value) => `${typeof value}:${String(value)}`)).size === values.length
      );
    })?.key ?? null
  );
}

async function sha256(value: string): Promise<string> {
  if (!globalThis.crypto?.subtle)
    throw new Error("Secure browser hashing is unavailable; dataset snapshot was not saved.");
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function createDatasetSnapshot(
  name: string,
  dataset: GeneratedDataset,
): Promise<DatasetSnapshot> {
  const snapshotTables: DatasetSnapshotTable[] = [];
  for (const table of dataset.tables) {
    const keyField = stableKeyColumn(table);
    const duplicateKeys = new Map<string, number>();
    const rows: DatasetSnapshotRow[] = [];
    for (const row of table.rows) {
      const fingerprint = await sha256(
        JSON.stringify(table.columns.map((column) => [column.key, row[column.key] ?? null])),
      );
      const rawIdentity = keyField
        ? `${typeof row[keyField]}:${String(row[keyField])}`
        : `row:${fingerprint}`;
      const occurrence = duplicateKeys.get(rawIdentity) ?? 0;
      duplicateKeys.set(rawIdentity, occurrence + 1);
      rows.push({
        identity: await sha256(`${rawIdentity}:${occurrence}`),
        fingerprint,
      });
    }
    snapshotTables.push({ name: table.name, columns: table.columns, rows });
  }
  return {
    id: `snapshot_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name: name.trim(),
    createdAt: new Date().toISOString(),
    category: dataset.category,
    seed: dataset.config.seed,
    tables: snapshotTables,
  };
}

export function compareSnapshots(before: DatasetSnapshot, after: DatasetSnapshot): SnapshotDiff {
  const beforeTables = new Map(before.tables.map((table) => [table.name, table]));
  const afterTables = new Map(after.tables.map((table) => [table.name, table]));
  const names = Array.from(new Set([...beforeTables.keys(), ...afterTables.keys()])).sort();
  const tables = names.map((name): SnapshotDiffTable => {
    const oldTable = beforeTables.get(name);
    const newTable = afterTables.get(name);
    if (!oldTable) {
      return {
        name,
        added: true,
        removed: false,
        addedColumns: newTable!.columns.map((column) => column.key),
        removedColumns: [],
        changedColumnTypes: [],
        rowsAdded: newTable!.rows.length,
        rowsRemoved: 0,
        rowsChanged: 0,
      };
    }
    if (!newTable) {
      return {
        name,
        added: false,
        removed: true,
        addedColumns: [],
        removedColumns: oldTable.columns.map((column) => column.key),
        changedColumnTypes: [],
        rowsAdded: 0,
        rowsRemoved: oldTable.rows.length,
        rowsChanged: 0,
      };
    }
    const oldColumns = new Map(oldTable.columns.map((column) => [column.key, column]));
    const newColumns = new Map(newTable.columns.map((column) => [column.key, column]));
    const oldRows = new Map(oldTable.rows.map((row) => [row.identity, row.fingerprint]));
    const newRows = new Map(newTable.rows.map((row) => [row.identity, row.fingerprint]));
    let rowsAdded = 0;
    let rowsRemoved = 0;
    let rowsChanged = 0;
    for (const [identity, fingerprint] of newRows) {
      if (!oldRows.has(identity)) rowsAdded++;
      else if (oldRows.get(identity) !== fingerprint) rowsChanged++;
    }
    for (const identity of oldRows.keys()) if (!newRows.has(identity)) rowsRemoved++;
    return {
      name,
      added: false,
      removed: false,
      addedColumns: Array.from(newColumns.keys()).filter((key) => !oldColumns.has(key)),
      removedColumns: Array.from(oldColumns.keys()).filter((key) => !newColumns.has(key)),
      changedColumnTypes: Array.from(oldColumns.keys()).flatMap((key) => {
        const oldColumn = oldColumns.get(key)!;
        const newColumn = newColumns.get(key);
        return newColumn && newColumn.type !== oldColumn.type
          ? [{ field: key, before: oldColumn.type, after: newColumn.type }]
          : [];
      }),
      rowsAdded,
      rowsRemoved,
      rowsChanged,
    };
  });
  return {
    tables,
    summary: {
      tablesAdded: tables.filter((table) => table.added).length,
      tablesRemoved: tables.filter((table) => table.removed).length,
      rowsAdded: tables.reduce((sum, table) => sum + table.rowsAdded, 0),
      rowsRemoved: tables.reduce((sum, table) => sum + table.rowsRemoved, 0),
      rowsChanged: tables.reduce((sum, table) => sum + table.rowsChanged, 0),
      columnsAdded: tables.reduce((sum, table) => sum + table.addedColumns.length, 0),
      columnsRemoved: tables.reduce((sum, table) => sum + table.removedColumns.length, 0),
      columnTypesChanged: tables.reduce((sum, table) => sum + table.changedColumnTypes.length, 0),
    },
  };
}

export function createEnvironmentPackArchive(
  dataset: GeneratedDataset,
  cases: TestCase[],
): Uint8Array {
  const files: Record<string, string> = {
    "manifest.json": JSON.stringify(
      {
        product: "DataForge",
        kind: "synthetic-qa-environment",
        synthetic: true,
        generatedAt: dataset.generatedAt,
        datasetId: dataset.id,
        category: dataset.category,
        seed: dataset.config.seed,
        recordCount: dataset.validation.totalRows,
        fileList: [
          "dataset.json",
          "test-cases.json",
          "test-cases.csv",
          "quality-report.json",
          "relationship-report.json",
          "README.txt",
        ],
      },
      null,
      2,
    ),
    "dataset.json": JSON.stringify(
      {
        category: dataset.category,
        generatedAt: dataset.generatedAt,
        validation: dataset.validation,
        config: dataset.config,
        tables: dataset.tables,
      },
      null,
      2,
    ),
    "test-cases.json": serializeTestCases(cases, "json"),
    "test-cases.csv": serializeTestCases(cases, "csv"),
    "quality-report.json": JSON.stringify(analyzeDatasetQuality(dataset.tables), null, 2),
    "relationship-report.json": JSON.stringify(validateRelationships(dataset.tables), null, 2),
    "README.txt": [
      "DataForge synthetic QA environment pack",
      "",
      "All records in this pack are intended to be synthetic test data.",
      "Do not add real personal information, credentials, or payment details.",
      "Synthetic data is not automatically GDPR-compliant in every use case.",
      `Generator seed: ${dataset.config.seed}`,
    ].join("\n"),
  };
  const totalBytes = Object.values(files).reduce(
    (sum, content) => sum + new TextEncoder().encode(content).byteLength,
    0,
  );
  if (totalBytes > 25_000_000)
    throw new Error(
      "Environment pack exceeds the 25 MB safety limit. Reduce the generated record count.",
    );
  return zipSync(
    Object.fromEntries(Object.entries(files).map(([name, content]) => [name, strToU8(content)])),
    { level: 4 },
  );
}

export const TEST_CASE_SEVERITIES: TestSeverity[] = ["low", "medium", "high", "critical"];
export const TEST_CASE_EXPECTATIONS: ExpectedValidation[] = ["accept", "reject", "review"];
