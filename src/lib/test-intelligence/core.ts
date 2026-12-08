import type { FieldType, GeneratedTable } from "@/lib/generator/types";

export type TestSeverity = "low" | "medium" | "high" | "critical";
export type ExpectedValidation = "accept" | "reject" | "review";
export type TestValue = string | number | boolean | null;

export interface TestCase {
  id: string;
  fieldName: string;
  value: TestValue;
  category: string;
  description: string;
  expectedValidation: ExpectedValidation;
  severity: TestSeverity;
  omitted?: boolean;
}

export interface EdgeCaseOptions {
  fieldName: string;
  fieldType: FieldType;
  required: boolean;
  unique?: boolean;
  min?: number;
  max?: number;
  maxLength?: number;
}

export interface QualityIssue {
  severity: TestSeverity;
  table: string;
  rowIndex?: number;
  field?: string;
  message: string;
}

export interface QualityDimension {
  name: "Completeness" | "Validity" | "Uniqueness" | "Referential integrity";
  score: number | null;
  checked: number;
  passed: number;
}

export interface DatasetQualityReport {
  score: number;
  dimensions: QualityDimension[];
  issues: QualityIssue[];
  rowsChecked: number;
}

export interface RelationshipReport {
  relationsChecked: number;
  referencesChecked: number;
  validReferences: number;
  issues: QualityIssue[];
}

function makeCase(
  index: number,
  fieldName: string,
  value: TestValue,
  category: string,
  description: string,
  expectedValidation: ExpectedValidation,
  severity: TestSeverity,
  omitted = false,
): TestCase {
  return {
    id: `TI-${String(index + 1).padStart(4, "0")}`,
    fieldName,
    value,
    category,
    description,
    expectedValidation,
    severity,
    ...(omitted ? { omitted: true } : {}),
  };
}

export function generateEdgeCases(options: EdgeCaseOptions): TestCase[] {
  const { fieldName, fieldType, required, unique = false, min, max } = options;
  const maxLength = options.maxLength ?? 256;
  if (!Number.isInteger(maxLength) || maxLength < 1 || maxLength > 10_000) {
    throw new Error("Maximum length must be an integer between 1 and 10000.");
  }
  if (
    (min !== undefined && !Number.isFinite(min)) ||
    (max !== undefined && !Number.isFinite(max)) ||
    (min !== undefined && max !== undefined && min > max)
  ) {
    throw new Error("Numeric minimum and maximum must be finite and ordered.");
  }
  const cases: Array<Omit<TestCase, "id">> = [];
  const add = (
    value: TestValue,
    category: string,
    description: string,
    expectedValidation: ExpectedValidation,
    severity: TestSeverity = "medium",
    omitted = false,
  ) => cases.push({ fieldName, value, category, description, expectedValidation, severity, ...(omitted ? { omitted: true } : {}) });
  const missingExpectation: ExpectedValidation = required ? "reject" : "review";

  add(null, "Missing", "Omit the field from the request.", missingExpectation, "high", true);
  add(null, "Null", "Send an explicit null value.", missingExpectation, "medium");

  if (fieldType === "string" || fieldType === "id" || fieldType === "phone") {
    add("", "Empty", "Send an empty string.", missingExpectation);
    add(" ".repeat(3), "Whitespace", "Send whitespace without visible characters.", "review");
    add("x".repeat(maxLength + 1), "Length", `Send ${maxLength + 1} characters.`, options.maxLength ? "reject" : "review", "high");
    add("Åäö 漢字 مرحبا 🙂", "Unicode", "Mix scripts, diacritics, and emoji.", "review");
    add(`!?@#$%^&*()[]{};:'",.<>/?`, "Punctuation", "Send common punctuation and delimiters.", "review");
    if (unique) add("DUPLICATE-TEST-VALUE", "Duplicate", "Reuse a value that should be unique.", "reject", "high");
  } else if (fieldType === "email") {
    add("", "Empty", "Send an empty email value.", missingExpectation);
    add("qa.user@example.test", "Reserved email", "Use a reserved test-domain address.", "accept", "low");
    add("missing-at-sign.example.test", "Malformed email", "Omit the @ separator.", "reject", "high");
    add("qa@@example.test", "Malformed email", "Use repeated @ separators.", "reject", "high");
    add("qa.user@invalid-domain", "Malformed email", "Use a domain without a suffix separator.", "reject");
    add("tést.user@example.test", "Unicode email", "Use a non-ASCII local part.", "review");
  } else if (fieldType === "number" || fieldType === "currency") {
    add(-1, "Negative", "Send a negative number.", min !== undefined && min >= 0 ? "reject" : "review", "high");
    add(0, "Zero", "Send zero.", min !== undefined && min > 0 ? "reject" : "review");
    add(Number.MAX_SAFE_INTEGER, "Large number", "Send the largest safely representable integer.", max !== undefined ? "reject" : "review", "high");
    add(0.12345678901234568, "Precision", "Send a high-precision decimal.", "review");
    add("not-a-number", "Wrong type", "Send text where a number is expected.", "reject", "high");
    add("NaN", "Non-finite", "Send a non-finite numeric value representation.", "reject", "critical");
  } else if (fieldType === "date") {
    add("", "Empty", "Send an empty date.", missingExpectation);
    add("1900-01-01", "Historical date", "Use a date far in the past.", "review");
    add("2000-02-29", "Leap day", "Use a valid leap-day date.", "review");
    add("2999-12-31", "Future date", "Use a date far in the future.", "review");
    add("2026-02-30", "Invalid date", "Use a calendar date that does not exist.", "reject", "high");
    add("not-a-date", "Malformed date", "Send text that is not an ISO date.", "reject", "high");
  } else if (fieldType === "boolean") {
    add("true", "Wrong type", "Send a string instead of a boolean.", "reject", "high");
    add(1, "Wrong type", "Send a number instead of a boolean.", "reject", "high");
  } else if (fieldType === "json") {
    add("{}", "Empty object", "Send an empty JSON object.", "review");
    add('{"incomplete":', "Malformed JSON", "Send incomplete JSON text.", "reject", "high");
    add("[]", "Wrong shape", "Send an array where an object may be expected.", "review");
    add("null", "Null JSON", "Send the JSON null literal.", missingExpectation);
  }

  return cases.map((testCase, index) =>
    makeCase(
      index,
      testCase.fieldName,
      testCase.value,
      testCase.category,
      testCase.description,
      testCase.expectedValidation,
      testCase.severity,
      testCase.omitted,
    ),
  );
}

export function generateNumericBoundaries(fieldName: string, min: number, max: number): TestCase[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || min > max) {
    throw new Error("Boundary minimum must be finite and no greater than the maximum.");
  }
  const step = Number.isInteger(min) && Number.isInteger(max) ? 1 : 0.01;
  const rawMidpoint = (min + max) / 2;
  const midpoint = Number((Number.isInteger(min) && Number.isInteger(max) ? Math.floor(rawMidpoint) : rawMidpoint).toFixed(8));
  const values = Array.from(new Set([min - step, min, min + step, midpoint, max - step, max, max + step]));

  return values.map((value, index) =>
    makeCase(
      index,
      fieldName,
      Number(value.toFixed(8)),
      value < min || value > max ? "Outside boundary" : value === min || value === max ? "Exact boundary" : "Inside boundary",
      `Value ${value} against inclusive range ${min}–${max}.`,
      value >= min && value <= max ? "accept" : "reject",
      value < min || value > max ? "high" : "medium",
    ),
  );
}

export function generateLengthBoundaries(fieldName: string, maxLength: number): TestCase[] {
  if (!Number.isInteger(maxLength) || maxLength < 1 || maxLength > 10_000) {
    throw new Error("Maximum length must be an integer between 1 and 10000.");
  }
  const lengths = Array.from(new Set([0, 1, Math.max(0, maxLength - 1), maxLength, maxLength + 1]));
  return lengths.map((length, index) =>
    makeCase(
      index,
      fieldName,
      "x".repeat(length),
      length > maxLength ? "Above maximum length" : length === maxLength ? "Exact maximum length" : "Within length",
      `String length ${length} against maximum ${maxLength}.`,
      length <= maxLength ? "accept" : "reject",
      length > maxLength ? "high" : "medium",
    ),
  );
}

function isValidValue(type: FieldType, value: unknown): boolean {
  if (type === "number" || type === "currency") return typeof value === "number" && Number.isFinite(value);
  if (type === "boolean") return typeof value === "boolean";
  if (type === "date") {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value)) return false;
    const datePart = value.slice(0, 10);
    const midnight = new Date(`${datePart}T00:00:00.000Z`);
    return (
      !Number.isNaN(Date.parse(value)) &&
      !Number.isNaN(midnight.getTime()) &&
      midnight.toISOString().slice(0, 10) === datePart
    );
  }
  if (type === "email") {
    return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }
  if (type === "json") {
    if (typeof value !== "string") return false;
    try {
      JSON.parse(value);
      return true;
    } catch {
      return false;
    }
  }
  return typeof value === "string" && value.length > 0;
}

function normalizeTableName(name: string): string {
  return name.toLowerCase().replace(/^synthetic_/, "").replace(/[^a-z0-9]/g, "");
}

function relationTargetName(field: string): string {
  return field.toLowerCase().replace(/_id$/, "").replace(/[^a-z0-9]/g, "");
}

export function validateRelationships(tables: GeneratedTable[]): RelationshipReport {
  const issues: QualityIssue[] = [];
  let relationsChecked = 0;
  let referencesChecked = 0;
  let validReferences = 0;

  for (const source of tables) {
    for (const column of source.columns.filter((candidate) => candidate.key.endsWith("_id"))) {
      const targetName = relationTargetName(column.key);
      const candidates = tables.filter(
        (candidate) =>
          candidate.name !== source.name &&
          candidate.columns.some((targetColumn) => targetColumn.key === column.key) &&
          normalizeTableName(candidate.name).includes(targetName),
      );
      if (candidates.length !== 1) continue;

      const target = candidates[0]!;
      const targetValues = new Set(
        target.rows
          .map((row) => row[column.key])
          .filter((value): value is string | number | boolean => value !== null && value !== undefined),
      );
      relationsChecked++;

      for (const [rowIndex, row] of source.rows.entries()) {
        referencesChecked++;
        const value = row[column.key];
        if (value !== null && value !== undefined && targetValues.has(value)) {
          validReferences++;
          continue;
        }
        issues.push({
          severity: "high",
          table: source.name,
          rowIndex,
          field: column.key,
          message: `Reference does not exist in ${target.name}.${column.key}.`,
        });
      }
    }
  }

  return { relationsChecked, referencesChecked, validReferences, issues };
}

export function analyzeDatasetQuality(tables: GeneratedTable[]): DatasetQualityReport {
  const issues: QualityIssue[] = [];
  let requiredCells = 0;
  let completeCells = 0;
  let checkedValues = 0;
  let validValues = 0;
  let totalRows = 0;
  let distinctRows = 0;

  for (const table of tables) {
    totalRows += table.rows.length;
    const seenRows = new Set<string>();
    for (const [rowIndex, row] of table.rows.entries()) {
      const fingerprint = JSON.stringify(table.columns.map((column) => row[column.key] ?? null));
      if (!seenRows.has(fingerprint)) {
        distinctRows++;
        seenRows.add(fingerprint);
      } else {
        issues.push({
          severity: "medium",
          table: table.name,
          rowIndex,
          message: "Duplicate row detected.",
        });
      }

      for (const column of table.columns) {
        const value = row[column.key];
        const missing = value === null || value === undefined || value === "";
        if (column.required) {
          requiredCells++;
          if (!missing) completeCells++;
          else {
            issues.push({
              severity: "high",
              table: table.name,
              rowIndex,
              field: column.key,
              message: "Required value is missing.",
            });
          }
        }
        if (missing && !column.required) continue;
        checkedValues++;
        if (isValidValue(column.type, value)) validValues++;
        else {
          issues.push({
            severity: "high",
            table: table.name,
            rowIndex,
            field: column.key,
            message: `Value does not match the declared ${column.type} type.`,
          });
        }
      }
    }
  }

  const relationships = validateRelationships(tables);
  issues.push(...relationships.issues);
  const dimensions: QualityDimension[] = [
    {
      name: "Completeness",
      score: requiredCells === 0 ? null : Math.round((completeCells / requiredCells) * 100),
      checked: requiredCells,
      passed: completeCells,
    },
    {
      name: "Validity",
      score: checkedValues === 0 ? null : Math.round((validValues / checkedValues) * 100),
      checked: checkedValues,
      passed: validValues,
    },
    {
      name: "Uniqueness",
      score: totalRows === 0 ? null : Math.round((distinctRows / totalRows) * 100),
      checked: totalRows,
      passed: distinctRows,
    },
    {
      name: "Referential integrity",
      score:
        relationships.referencesChecked === 0
          ? null
          : Math.round((relationships.validReferences / relationships.referencesChecked) * 100),
      checked: relationships.referencesChecked,
      passed: relationships.validReferences,
    },
  ];
  const scoredDimensions = dimensions.filter((dimension) => dimension.score !== null);
  const score =
    scoredDimensions.length === 0
      ? 0
      : Math.round(scoredDimensions.reduce((sum, dimension) => sum + dimension.score!, 0) / scoredDimensions.length);

  return { score, dimensions, issues, rowsChecked: totalRows };
}

export function serializeTestCases(cases: TestCase[], format: "csv" | "json"): string {
  if (format === "json") return JSON.stringify(cases, null, 2);

  const headers = ["id", "fieldName", "value", "category", "description", "expectedValidation", "severity"];
  const escapeCell = (value: unknown) => {
    let text = value === null || value === undefined ? "" : String(value);
    if (typeof value === "string" && /^[=+\-@]/.test(text)) text = `'${text}`;
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const rows = cases.map((testCase) =>
    headers
      .map((header) => {
        if (header === "value" && testCase.omitted) return escapeCell("[field omitted]");
        return escapeCell(testCase[header as keyof TestCase]);
      })
      .join(","),
  );
  return [headers.join(","), ...rows].join("\r\n");
}
