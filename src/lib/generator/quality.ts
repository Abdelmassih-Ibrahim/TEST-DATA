import type {
  ChaosAnomaly,
  ChaosConfig,
  ChaosOutcome,
  ChaosReport,
  DatasetIntegrityReport,
  DatasetRelationship,
  GeneratedTable,
  GeneratorConfig,
  IntegrityStatus,
} from "./types";

export const DEFAULT_CHAOS_CONFIG: ChaosConfig = {
  intensity: 20,
  enabled: [],
};

const CHAOS_ORDER: ChaosAnomaly[] = [
  "missing_values",
  "duplicate_identifiers",
  "invalid_formats",
  "extreme_values",
  "broken_relationships",
  "inconsistent_timestamps",
];
const CHAOS_METADATA_KEY = "__dataforgeChaos";

function isChaosAnomaly(value: unknown): value is ChaosAnomaly {
  return typeof value === "string" && CHAOS_ORDER.includes(value as ChaosAnomaly);
}

export function isChaosConfig(value: unknown): value is ChaosConfig {
  if (typeof value !== "object" || !value) return false;
  const { intensity, enabled } = value as Partial<ChaosConfig>;
  return (
    typeof intensity === "number" &&
    intensity >= 0 &&
    intensity <= 100 &&
    Array.isArray(enabled) &&
    enabled.every(isChaosAnomaly)
  );
}

export function configWithChaosMetadata(
  config: GeneratorConfig,
  chaos: ChaosReport | undefined,
): Record<string, unknown> {
  return chaos ? { ...config, [CHAOS_METADATA_KEY]: chaos } : { ...config };
}

export function stripChaosMetadata(config: unknown): unknown {
  if (typeof config !== "object" || config === null || Array.isArray(config)) return config;
  const cleaned = { ...(config as Record<string, unknown>) };
  delete cleaned[CHAOS_METADATA_KEY];
  const legacyReport = readChaosReportFromConfig(config);
  if (!cleaned["chaos"] && legacyReport) {
    cleaned["chaos"] = { intensity: legacyReport.intensity, enabled: legacyReport.enabled };
  }
  return cleaned;
}

export function readChaosReportFromConfig(config: unknown): ChaosReport | undefined {
  if (typeof config !== "object" || config === null || Array.isArray(config)) return undefined;
  const candidate = (config as Record<string, unknown>)[CHAOS_METADATA_KEY];
  if (typeof candidate !== "object" || candidate === null || Array.isArray(candidate)) {
    return undefined;
  }
  const report = candidate as Record<string, unknown>;
  if (
    typeof report["intensity"] !== "number" ||
    !Number.isFinite(report["intensity"]) ||
    report["intensity"] < 0 ||
    report["intensity"] > 100 ||
    !Array.isArray(report["enabled"]) ||
    !report["enabled"].every(isChaosAnomaly) ||
    !Array.isArray(report["outcomes"])
  ) {
    return undefined;
  }
  const enabled = report["enabled"].filter(isChaosAnomaly);
  const outcomes: ChaosOutcome[] = [];
  for (const outcome of report["outcomes"]) {
    if (typeof outcome !== "object" || outcome === null || Array.isArray(outcome)) return undefined;
    const item = outcome as Record<string, unknown>;
    if (
      !isChaosAnomaly(item["anomaly"]) ||
      typeof item["affected"] !== "number" ||
      !Number.isInteger(item["affected"]) ||
      item["affected"] < 0
    ) {
      return undefined;
    }
    outcomes.push({
      anomaly: item["anomaly"],
      affected: item["affected"],
      ...(typeof item["unavailableReason"] === "string"
        ? { unavailableReason: item["unavailableReason"] }
        : {}),
    });
  }
  return {
    intensity: report["intensity"],
    enabled,
    outcomes,
  };
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    let value = Math.imul(a ^ (a >>> 15), 1 | a);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function sample<T>(items: T[], count: number, rng: () => number): T[] {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(rng() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex]!, shuffled[index]!];
  }
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(value)) return false;
  const parsed = new Date(value);
  return (
    Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value.slice(0, 10)
  );
}

function isValidFormat(type: GeneratedTable["columns"][number]["type"], value: unknown): boolean {
  if (value === null || value === undefined) return true;
  switch (type) {
    case "email":
      return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    case "date":
      return validDate(value);
    case "number":
    case "currency":
      return typeof value === "number" && Number.isFinite(value);
    case "boolean":
      return typeof value === "boolean";
    case "phone":
      return (
        typeof value === "string" &&
        (/^\+[\d\s()-]+$/.test(value) || /^TEST-[A-Z]{2}-\d{6}$/.test(value))
      );
    case "json":
      if (typeof value !== "string") return false;
      try {
        JSON.parse(value);
        return true;
      } catch {
        return false;
      }
    case "id":
    case "string":
      return typeof value === "string" && value.length > 0;
  }
}

function supportsFormatChaos(type: GeneratedTable["columns"][number]["type"]): boolean {
  return type !== "string";
}

function checkStatus(affected: number, total: number): IntegrityStatus {
  return total === 0 ? "unavailable" : affected === 0 ? "pass" : "fail";
}

export function inspectDataset(
  tables: GeneratedTable[],
  config: GeneratorConfig,
): DatasetIntegrityReport {
  const checks: DatasetIntegrityReport["checks"] = [];
  const relationships: DatasetRelationship[] = [];

  for (const table of tables) {
    if (table.primaryKey?.length) {
      const seen = new Set<string>();
      let invalidKeys = 0;
      for (const row of table.rows) {
        const values = table.primaryKey.map((column) => row[column]);
        if (values.some((value) => value === null || value === undefined || value === "")) {
          invalidKeys += 1;
          continue;
        }
        const key = JSON.stringify(values);
        if (seen.has(key)) invalidKeys += 1;
        seen.add(key);
      }
      checks.push({
        id: `primary:${table.name}`,
        label: `${table.name} primary key`,
        status: checkStatus(invalidKeys, table.rows.length),
        affected: invalidKeys,
        total: table.rows.length,
      });
    } else {
      checks.push({
        id: `primary:${table.name}`,
        label: `${table.name} primary key`,
        status: "unavailable",
        affected: 0,
        total: table.rows.length,
      });
    }

    let missingRequired = 0;
    let requiredCells = 0;
    for (const row of table.rows) {
      for (const column of table.columns) {
        if (!column.required) continue;
        requiredCells += 1;
        if (row[column.key] === null || row[column.key] === undefined || row[column.key] === "") {
          missingRequired += 1;
        }
      }
    }
    checks.push({
      id: `required:${table.name}`,
      label: `${table.name} required fields`,
      status: checkStatus(missingRequired, requiredCells),
      affected: missingRequired,
      total: requiredCells,
    });

    let invalidFormats = 0;
    let checkedFormats = 0;
    for (const row of table.rows) {
      for (const column of table.columns) {
        const value = row[column.key];
        if (value === null || value === undefined) continue;
        checkedFormats += 1;
        if (!isValidFormat(column.type, value)) invalidFormats += 1;
      }
    }
    checks.push({
      id: `format:${table.name}`,
      label: `${table.name} field formats`,
      status: checkStatus(invalidFormats, checkedFormats),
      affected: invalidFormats,
      total: checkedFormats,
    });
  }

  const numericCells = tables.flatMap((table) =>
    table.columns
      .filter((column) => column.type === "number" || column.type === "currency")
      .flatMap((column) =>
        table.rows.map((row) => row[column.key]).filter((value) => typeof value === "number"),
      ),
  );
  const extremeValues = numericCells.filter(
    (value) => Math.abs(value as number) >= 1_000_000_000_000,
  ).length;
  checks.push({
    id: "extreme-values",
    label: "Extreme numeric values (±1e12)",
    status: checkStatus(extremeValues, numericCells.length),
    affected: extremeValues,
    total: numericCells.length,
  });

  const dateCells = tables.flatMap((table) =>
    table.columns
      .filter((column) => column.type === "date")
      .flatMap((column) =>
        table.rows.map((row) => ({
          value: row[column.key],
          start: column.dateRange?.start ?? config.dateStart,
          end: column.dateRange?.end ?? config.dateEnd,
        })),
      ),
  );
  const datedCells = dateCells.filter((cell) => validDate(cell.value));
  const outOfRange = datedCells.filter(
    (cell) =>
      String(cell.value).slice(0, 10) < cell.start || String(cell.value).slice(0, 10) > cell.end,
  ).length;
  checks.push({
    id: "date-range",
    label: "Configured date range",
    status: checkStatus(outOfRange, datedCells.length),
    affected: outOfRange,
    total: datedCells.length,
  });

  for (const source of tables) {
    for (const foreignKey of source.foreignKeys ?? []) {
      const target = tables.find((table) => table.name === foreignKey.referencedTable);
      const references = source.rows
        .map((row) => row[foreignKey.column])
        .filter((value) => value !== null && value !== undefined && value !== "");
      if (!target || !target.columns.some((column) => column.key === foreignKey.referencedColumn)) {
        relationships.push({
          id: `${source.name}.${foreignKey.column}`,
          sourceTable: source.name,
          sourceColumn: foreignKey.column,
          targetTable: foreignKey.referencedTable,
          targetColumn: foreignKey.referencedColumn,
          cardinality: "one-to-many",
          references: references.length,
          orphanReferences: 0,
          status: "unavailable",
        });
        continue;
      }

      const targetKeys = new Set(
        target.rows
          .map((row) => row[foreignKey.referencedColumn])
          .filter((value) => value !== null && value !== undefined && value !== "")
          .map(String),
      );
      const orphanReferences = references.filter((value) => !targetKeys.has(String(value))).length;
      const uniqueReferences = new Set(references.map(String)).size;
      const relationship: DatasetRelationship = {
        id: `${source.name}.${foreignKey.column}`,
        sourceTable: source.name,
        sourceColumn: foreignKey.column,
        targetTable: target.name,
        targetColumn: foreignKey.referencedColumn,
        cardinality: uniqueReferences === references.length ? "one-to-one" : "one-to-many",
        references: references.length,
        orphanReferences,
        status: references.length === 0 ? "unavailable" : orphanReferences === 0 ? "pass" : "fail",
      };
      relationships.push(relationship);
      checks.push({
        id: `foreign:${relationship.id}`,
        label: `${source.name}.${foreignKey.column} → ${target.name}.${foreignKey.referencedColumn}`,
        status: relationship.status,
        affected: orphanReferences,
        total: references.length,
      });
    }
  }

  return { checks, relationships };
}

interface CellTarget {
  table: GeneratedTable;
  row: Record<string, string | number | boolean | null>;
  column: GeneratedTable["columns"][number];
}

function targetCount(totalRows: number, intensity: number): number {
  return totalRows > 0 && intensity > 0
    ? Math.max(1, Math.ceil((totalRows * Math.min(100, Math.max(0, intensity))) / 100))
    : 0;
}

function previousDate(value: string): string {
  const date = new Date(`${value}T12:00:00.000Z`);
  if (!Number.isFinite(date.getTime())) return "1900-01-01";
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

function invalidValue(type: GeneratedTable["columns"][number]["type"]): string {
  switch (type) {
    case "email":
      return "invalid-email";
    case "date":
      return "not-a-date";
    case "number":
    case "currency":
      return "not-a-number";
    case "boolean":
      return "not-a-boolean";
    case "id":
      return "";
    case "json":
      return "{invalid-json";
    case "phone":
      return "invalid-phone";
    case "string":
      return "INVALID<>FORMAT";
  }
}

export function applyChaos(
  tables: GeneratedTable[],
  config: GeneratorConfig,
  chaos: ChaosConfig,
): {
  tables: GeneratedTable[];
  outcomes: ChaosOutcome[];
  intensity: number;
  enabled: ChaosAnomaly[];
} {
  const clonedTables = tables.map((table) => ({
    ...table,
    rows: table.rows.map((row) => ({ ...row })),
  }));
  const outcomes: ChaosOutcome[] = [];
  const intensity = Number.isFinite(chaos.intensity)
    ? Math.max(0, Math.min(100, chaos.intensity))
    : 0;
  const enabled = CHAOS_ORDER.filter(
    (anomaly) => Array.isArray(chaos.enabled) && chaos.enabled.includes(anomaly),
  );
  const totalRows = clonedTables.reduce((sum, table) => sum + table.rows.length, 0);
  const count = targetCount(totalRows, intensity);
  const rng = mulberry32((config.seed ^ 0x9e3779b9) >>> 0);

  for (const anomaly of enabled) {
    if (anomaly === "missing_values") {
      const cells = clonedTables.flatMap((table) =>
        table.rows.flatMap((row) =>
          table.columns
            .filter((column) => supportsFormatChaos(column.type))
            .map((column) => ({ table, row, column })),
        ),
      );
      for (const target of sample(cells, count, rng)) target.row[target.column.key] = null;
      outcomes.push({ anomaly, affected: Math.min(count, cells.length) });
      continue;
    }

    if (anomaly === "duplicate_identifiers") {
      const candidates = clonedTables.flatMap((table) =>
        table.primaryKey?.length && table.rows.length > 1
          ? table.rows.slice(1).map((row) => ({ table, row, original: table.rows[0]! }))
          : [],
      );
      const selected = sample(candidates, count, rng);
      for (const target of selected) {
        for (const key of target.table.primaryKey ?? []) {
          target.row[key] = target.original[key] ?? null;
        }
      }
      outcomes.push({
        anomaly,
        affected: selected.length,
        ...(selected.length === 0
          ? { unavailableReason: "No declared primary key has enough rows to duplicate." }
          : {}),
      });
      continue;
    }

    if (anomaly === "invalid_formats") {
      const cells = clonedTables.flatMap((table) =>
        table.rows.flatMap((row) => table.columns.map((column) => ({ table, row, column }))),
      );
      const selected = sample(cells, count, rng);
      for (const target of selected) {
        target.row[target.column.key] = invalidValue(target.column.type);
      }
      outcomes.push({
        anomaly,
        affected: selected.length,
        ...(selected.length === 0
          ? { unavailableReason: "No generated fields have a defined format to violate." }
          : {}),
      });
      continue;
    }

    if (anomaly === "extreme_values") {
      const cells = clonedTables.flatMap((table) =>
        table.rows.flatMap((row) =>
          table.columns
            .filter((column) => column.type === "number" || column.type === "currency")
            .map((column) => ({ table, row, column })),
        ),
      );
      const selected = sample(cells, count, rng);
      for (const target of selected) target.row[target.column.key] = Number.MAX_SAFE_INTEGER;
      outcomes.push({
        anomaly,
        affected: selected.length,
        ...(selected.length === 0
          ? { unavailableReason: "This dataset has no numeric or currency fields." }
          : {}),
      });
      continue;
    }

    if (anomaly === "broken_relationships") {
      const candidates = clonedTables.flatMap((table) =>
        (table.foreignKeys ?? []).flatMap((foreignKey) =>
          table.rows.map((row) => ({ table, row, foreignKey })),
        ),
      );
      const selected = sample(candidates, count, rng);
      selected.forEach((target, index) => {
        target.row[target.foreignKey.column] = `SYN-CHAOS-ORPHAN-${index + 1}`;
      });
      outcomes.push({
        anomaly,
        affected: selected.length,
        ...(selected.length === 0
          ? { unavailableReason: "Enable relational generation to create declared foreign keys." }
          : {}),
      });
      continue;
    }

    const cells = clonedTables.flatMap((table) =>
      table.rows.flatMap((row) =>
        table.columns
          .filter((column) => column.type === "date")
          .map((column) => ({ table, row, column })),
      ),
    );
    const selected = sample(cells, count, rng);
    for (const { row, column } of selected)
      row[column.key] = previousDate(column.dateRange?.start ?? config.dateStart);
    outcomes.push({
      anomaly,
      affected: selected.length,
      ...(selected.length === 0
        ? {
            unavailableReason:
              "This dataset has no date fields to move outside the configured window.",
          }
        : {}),
    });
  }

  return { tables: clonedTables, outcomes, intensity, enabled };
}
