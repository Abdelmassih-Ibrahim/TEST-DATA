import type { TestCase, TestSeverity, TestValue } from "@/lib/test-intelligence/core";

export type ContractValueType =
  "string" | "number" | "integer" | "boolean" | "object" | "array" | "unknown";
export type ContractMethod = "get" | "post" | "put" | "patch" | "delete";

export interface ContractFieldRule {
  operation: string;
  propertyPath: string;
  fieldName: string;
  method?: ContractMethod;
  endpoint?: string;
  type: ContractValueType;
  required: boolean;
  nullable: boolean;
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
  enum?: TestValue[];
  format?: string;
  pattern?: string;
}

export interface ContractOperation {
  operation: string;
  method: ContractMethod;
  path: string;
}

export interface ParsedContract {
  title: string;
  kind: "openapi" | "json-schema";
  operations: ContractOperation[];
  rules: ContractFieldRule[];
}

export interface ContractTestResult {
  caseId: string;
  fieldName: string;
  expected: "accept" | "reject";
  actual: boolean | null;
  status: "passed" | "failed" | "skipped";
  message: string;
}

export interface ContractTestRun {
  id: string;
  createdAt: string;
  source: string;
  passed: number;
  failed: number;
  skipped: number;
  total: number;
  fieldCoverage: number;
  coveredFields: number;
  totalFields: number;
  minimumCoverage: number;
  maximumFailures: number;
  gatePassed: boolean;
  results: ContractTestResult[];
}

const TEST_RUNS_KEY = "dataforge:test_intelligence:contract_runs:v1";
const METHODS: ContractMethod[] = ["get", "post", "put", "patch", "delete"];
const MAX_SOURCE_CHARS = 1_000_000;
const MAX_RULES = 2_000;
const MAX_TEST_RUNS = 25;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isTestValue(value: unknown): value is TestValue {
  return (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  );
}

function asRecord(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function resolveLocalRefs(
  value: unknown,
  document: Record<string, unknown>,
  stack = new Set<string>(),
  depth = 0,
): unknown {
  if (depth > 20) throw new Error("Schema references exceed the supported nesting depth.");
  if (Array.isArray(value))
    return value.map((item) => resolveLocalRefs(item, document, stack, depth + 1));
  if (!isRecord(value)) return value;

  const reference = value["$ref"];
  if (typeof reference === "string") {
    if (!reference.startsWith("#/"))
      throw new Error(
        "Only local #/ references are supported; external references are not fetched.",
      );
    if (stack.has(reference)) return { type: "object" };
    const target = reference
      .slice(2)
      .split("/")
      .map((part) => part.replace(/~1/g, "/").replace(/~0/g, "~"))
      .reduce<unknown>(
        (current, part) => (isRecord(current) ? current[part] : undefined),
        document,
      );
    if (target === undefined) throw new Error(`Schema reference was not found: ${reference}`);
    const nextStack = new Set(stack);
    nextStack.add(reference);
    const resolved = resolveLocalRefs(target, document, nextStack, depth + 1);
    const siblings = Object.fromEntries(Object.entries(value).filter(([key]) => key !== "$ref"));
    return { ...asRecord(resolved), ...siblings };
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [
      key,
      resolveLocalRefs(child, document, stack, depth + 1),
    ]),
  );
}

function resolveSingleRef(
  value: unknown,
  document: Record<string, unknown>,
): Record<string, unknown> {
  const record = asRecord(value);
  const reference = record["$ref"];
  if (typeof reference !== "string") return record;
  if (!reference.startsWith("#/"))
    throw new Error("Only local #/ references are supported; external references are not fetched.");
  const target = reference
    .slice(2)
    .split("/")
    .map((part) => part.replace(/~1/g, "/").replace(/~0/g, "~"))
    .reduce<unknown>((current, part) => (isRecord(current) ? current[part] : undefined), document);
  if (!isRecord(target)) throw new Error(`Schema reference was not found: ${reference}`);
  return {
    ...target,
    ...Object.fromEntries(Object.entries(record).filter(([key]) => key !== "$ref")),
  };
}

function schemaType(schema: Record<string, unknown>): ContractValueType {
  const typeValue = schema["type"];
  const type = Array.isArray(typeValue) ? typeValue.find((item) => item !== "null") : typeValue;
  if (
    type === "string" ||
    type === "number" ||
    type === "integer" ||
    type === "boolean" ||
    type === "object" ||
    type === "array"
  ) {
    return type;
  }
  if (isRecord(schema["properties"])) return "object";
  return "unknown";
}

function collectRules(
  schemaValue: unknown,
  operation: string,
  document: Record<string, unknown>,
  method?: ContractMethod,
  endpoint?: string,
): ContractFieldRule[] {
  const resolved = resolveLocalRefs(schemaValue, document);
  const rules: ContractFieldRule[] = [];

  const walk = (nodeValue: unknown, path: string[], required: boolean, depth: number) => {
    if (depth > 10 || rules.length >= MAX_RULES) return;
    const node = asRecord(nodeValue);
    const properties = asRecord(node["properties"]);
    const requiredNames = new Set(
      Array.isArray(node["required"])
        ? node["required"].filter((item): item is string => typeof item === "string")
        : [],
    );

    if (Object.keys(properties).length > 0) {
      for (const [name, child] of Object.entries(properties)) {
        walk(child, [...path, name], requiredNames.has(name), depth + 1);
      }
      return;
    }

    for (const key of ["minimum", "maximum"] as const) {
      if (
        node[key] !== undefined &&
        (typeof node[key] !== "number" || !Number.isFinite(node[key]))
      ) {
        throw new Error(`Schema field "${[...path, key].join(".")}" has an invalid numeric bound.`);
      }
    }
    for (const key of ["minLength", "maxLength"] as const) {
      if (
        node[key] !== undefined &&
        (typeof node[key] !== "number" ||
          !Number.isInteger(node[key]) ||
          node[key] < 0 ||
          node[key] > 10_000)
      ) {
        throw new Error(
          `Schema field "${[...path, key].join(".")}" must use a string length between 0 and 10000.`,
        );
      }
    }
    if (
      typeof node["minimum"] === "number" &&
      typeof node["maximum"] === "number" &&
      node["minimum"] > node["maximum"]
    ) {
      throw new Error(`Schema field "${path.join(".")}" has minimum greater than maximum.`);
    }
    if (
      typeof node["minLength"] === "number" &&
      typeof node["maxLength"] === "number" &&
      node["minLength"] > node["maxLength"]
    ) {
      throw new Error(`Schema field "${path.join(".")}" has minLength greater than maxLength.`);
    }

    const propertyPath = path.join(".") || "value";
    const fieldName = `${operation} :: ${propertyPath}`;
    const rule: ContractFieldRule = {
      operation,
      propertyPath,
      fieldName,
      type: schemaType(node),
      required,
      ...(method ? { method } : {}),
      ...(endpoint ? { endpoint } : {}),
      nullable:
        node["nullable"] === true || (Array.isArray(node["type"]) && node["type"].includes("null")),
      ...(typeof node["minimum"] === "number" ? { minimum: node["minimum"] } : {}),
      ...(typeof node["maximum"] === "number" ? { maximum: node["maximum"] } : {}),
      ...(typeof node["minLength"] === "number" ? { minLength: node["minLength"] } : {}),
      ...(typeof node["maxLength"] === "number" ? { maxLength: node["maxLength"] } : {}),
      ...(typeof node["format"] === "string" ? { format: node["format"] } : {}),
      ...(typeof node["pattern"] === "string" ? { pattern: node["pattern"] } : {}),
      ...(Array.isArray(node["enum"]) && node["enum"].every(isTestValue)
        ? { enum: node["enum"] }
        : {}),
    };
    rules.push(rule);
  };

  walk(resolved, [], false, 0);
  return rules;
}

function findJsonSchema(content: unknown, document: Record<string, unknown>): unknown | null {
  const root = asRecord(content);
  const requestBody = resolveSingleRef(root["requestBody"], document);
  const contentTypes = asRecord(requestBody["content"]);
  const jsonContent = Object.entries(contentTypes).find(
    ([key]) => key === "application/json" || key.endsWith("+json"),
  )?.[1];
  return isRecord(jsonContent) && jsonContent["schema"] !== undefined
    ? jsonContent["schema"]
    : null;
}

export function parseContractDocument(source: string): ParsedContract {
  if (!source.trim()) throw new Error("Paste or upload an OpenAPI JSON document or JSON Schema.");
  if (source.length > MAX_SOURCE_CHARS)
    throw new Error("Contract documents must be 1 MB or smaller.");

  let parsed: unknown;
  try {
    parsed = JSON.parse(source);
  } catch {
    throw new Error("The contract file must contain valid JSON. YAML is not supported yet.");
  }
  if (!isRecord(parsed)) throw new Error("The contract root must be a JSON object.");

  const openApi = typeof parsed["openapi"] === "string" && parsed["openapi"].startsWith("3.");
  const rules: ContractFieldRule[] = [];
  const operations: ContractOperation[] = [];

  if (openApi) {
    const paths = asRecord(parsed["paths"]);
    for (const [path, pathItemValue] of Object.entries(paths)) {
      if (!path.startsWith("/") || path.startsWith("//") || /[\r\n]/.test(path)) {
        throw new Error("OpenAPI path keys must be local paths beginning with a single /.");
      }
      const pathItem = asRecord(pathItemValue);
      for (const method of METHODS) {
        const operationDefinition = pathItem[method];
        if (!isRecord(operationDefinition)) continue;
        const operation =
          asString(operationDefinition["operationId"]) || `${method.toUpperCase()} ${path}`;
        const schema = findJsonSchema(operationDefinition, parsed);
        if (!schema) continue;
        operations.push({ operation, method, path });
        rules.push(...collectRules(schema, operation, parsed, method, path));
      }
    }
    if (operations.length === 0 || rules.length === 0) {
      throw new Error("No OpenAPI JSON request-body schemas with testable fields were found.");
    }
    return {
      title: asString(asRecord(parsed["info"])["title"]) || "Imported OpenAPI contract",
      kind: "openapi",
      operations,
      rules: rules.slice(0, MAX_RULES),
    };
  }

  const isJsonSchema =
    parsed["$schema"] !== undefined ||
    parsed["properties"] !== undefined ||
    parsed["type"] !== undefined;
  if (!isJsonSchema)
    throw new Error("The JSON is neither an OpenAPI 3.x document nor a recognizable JSON Schema.");
  const schemaRules = collectRules(parsed, "JSON Schema", parsed);
  if (schemaRules.length === 0)
    throw new Error("The JSON Schema contains no supported properties to test.");
  return {
    title: asString(parsed["title"]) || "Imported JSON Schema",
    kind: "json-schema",
    operations: [],
    rules: schemaRules.slice(0, MAX_RULES),
  };
}

function sampleValue(rule: ContractFieldRule): TestValue {
  if (rule.enum?.length) {
    const validEnum = rule.enum.find((value) => validateContractValue(rule, value) === true);
    if (validEnum !== undefined) return validEnum;
  }
  if (rule.type === "number" || rule.type === "integer") {
    const minimum = rule.minimum ?? 1;
    const maximum = rule.maximum ?? minimum + 10;
    const midpoint = minimum + (maximum - minimum) / 2;
    return rule.type === "integer" ? Math.round(midpoint) : midpoint;
  }
  if (rule.type === "boolean") return true;
  if (rule.type === "object") return "{}";
  if (rule.type === "array") return "[]";
  if (rule.format === "email")
    return (rule.maxLength ?? 20) < 14 ? "a@b.c" : "qa.user@example.test";
  if (rule.format === "date") return "2026-01-15";
  if (rule.format === "date-time") return "2026-01-15T12:00:00Z";
  if (rule.format === "uuid") return "00000000-0000-4000-8000-000000000001";
  const length = Math.min(Math.max(rule.minLength ?? 1, 0), rule.maxLength ?? 128);
  return "x".repeat(length);
}

function makeAdvancedCase(
  id: string,
  rule: ContractFieldRule,
  value: TestValue,
  category: string,
  description: string,
  expectedValidation: TestCase["expectedValidation"],
  severity: TestSeverity,
  omitted = false,
): TestCase {
  const http =
    rule.method && rule.endpoint ? { method: rule.method, path: rule.endpoint } : undefined;
  return {
    id,
    fieldName: rule.fieldName,
    value,
    category,
    description,
    expectedValidation,
    severity,
    payload: { [rule.propertyPath]: value },
    ...(http ? { http } : {}),
    ...(omitted ? { omitted: true } : {}),
  };
}

export function generateRuleTestCases(rules: ContractFieldRule[]): TestCase[] {
  const cases: TestCase[] = [];
  const baselinePayloads = new Map<string, Record<string, TestValue>>();
  for (const rule of rules) {
    const payload = baselinePayloads.get(rule.operation) ?? {};
    payload[rule.propertyPath] = sampleValue(rule);
    baselinePayloads.set(rule.operation, payload);
  }
  const append = (
    rule: ContractFieldRule,
    value: TestValue,
    category: string,
    description: string,
    expected: TestCase["expectedValidation"],
    severity: TestSeverity,
    omitted = false,
  ) => {
    const testCase = makeAdvancedCase(
      `TI-RULE-${String(cases.length + 1).padStart(5, "0")}`,
      rule,
      value,
      category,
      description,
      expected,
      severity,
      omitted,
    );
    const payload = { ...(baselinePayloads.get(rule.operation) ?? {}) };
    if (omitted) delete payload[rule.propertyPath];
    else payload[rule.propertyPath] = value;
    cases.push({ ...testCase, payload });
  };

  for (const rule of rules) {
    append(
      rule,
      sampleValue(rule),
      "Schema valid value",
      "Use a synthetic value that satisfies the imported rule.",
      "accept",
      "low",
    );
    append(
      rule,
      null,
      "Explicit null",
      "Send an explicit JSON null value.",
      rule.nullable ? "accept" : "reject",
      "medium",
    );
    if (rule.required)
      append(
        rule,
        null,
        "Required field omitted",
        "Omit a required property from the request.",
        "reject",
        "high",
        true,
      );
    if (rule.minimum !== undefined) {
      append(
        rule,
        rule.minimum - 1,
        "Below minimum",
        `Use a value below minimum ${rule.minimum}.`,
        "reject",
        "high",
      );
    }
    if (rule.maximum !== undefined) {
      append(
        rule,
        rule.maximum + 1,
        "Above maximum",
        `Use a value above maximum ${rule.maximum}.`,
        "reject",
        "high",
      );
    }
    if (rule.minLength !== undefined && rule.minLength > 0) {
      append(
        rule,
        "x".repeat(Math.min(rule.minLength - 1, 128)),
        "Below minimum length",
        `Use fewer than ${rule.minLength} characters.`,
        "reject",
        "high",
      );
    }
    if (rule.maxLength !== undefined) {
      append(
        rule,
        "x".repeat(rule.maxLength + 1),
        "Above maximum length",
        `Use more than ${rule.maxLength} characters.`,
        "reject",
        "high",
      );
    }
    if (rule.enum?.length) {
      const firstAllowed = rule.enum[0];
      let invalid: TestValue =
        typeof firstAllowed === "number"
          ? firstAllowed + 1
          : typeof firstAllowed === "boolean"
            ? !firstAllowed
            : "__not_an_allowed_value__";
      if (typeof invalid === "number" && rule.enum.includes(invalid)) {
        const largest = rule.enum
          .filter((value): value is number => typeof value === "number")
          .reduce((max, value) => Math.max(max, value), invalid);
        invalid = largest + 1;
      }
      while (typeof invalid === "string" && rule.enum.includes(invalid)) invalid += "_";
      append(
        rule,
        invalid,
        "Outside enum",
        "Use a synthetic value outside the allowed enum.",
        "reject",
        "medium",
      );
    }
    if (rule.type === "string")
      append(
        rule,
        123,
        "Wrong type",
        "Send a number where a string is required.",
        "reject",
        "high",
      );
    else if (rule.type === "number" || rule.type === "integer")
      append(
        rule,
        "not-a-number",
        "Wrong type",
        "Send text where a number is required.",
        "reject",
        "high",
      );
    else if (rule.type === "boolean")
      append(
        rule,
        "true",
        "Wrong type",
        "Send text where a boolean is required.",
        "reject",
        "high",
      );
    else if (rule.type === "object")
      append(
        rule,
        "[]",
        "Wrong type",
        "Send an array where an object is required.",
        "reject",
        "high",
      );
    else if (rule.type === "array")
      append(
        rule,
        "{}",
        "Wrong type",
        "Send an object where an array is required.",
        "reject",
        "high",
      );
    if (rule.pattern)
      append(
        rule,
        sampleValue(rule),
        "Pattern review",
        "Pattern constraints are imported but not executed locally; review this case.",
        "review",
        "medium",
      );
  }
  return cases;
}

function decodeStructuredValue(value: TestValue, type: ContractValueType): unknown {
  if (typeof value !== "string" || (type !== "object" && type !== "array")) return value;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return value;
  }
}

function validateFormat(value: unknown, format: string): boolean | null {
  if (format === "email")
    return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  if (format === "date") {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }
  if (format === "date-time")
    return (
      typeof value === "string" &&
      /^\d{4}-\d{2}-\d{2}T/.test(value) &&
      Number.isFinite(Date.parse(value))
    );
  if (format === "uuid")
    return (
      typeof value === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
    );
  return null;
}

export function validateContractValue(
  rule: ContractFieldRule,
  value: TestValue,
  omitted = false,
): boolean | null {
  if (omitted) return !rule.required;
  if (value === null) return rule.nullable;
  const candidate = decodeStructuredValue(value, rule.type);

  if (rule.type === "string" && typeof candidate !== "string") return false;
  if (rule.type === "number" && (typeof candidate !== "number" || !Number.isFinite(candidate)))
    return false;
  if (rule.type === "integer" && (typeof candidate !== "number" || !Number.isInteger(candidate)))
    return false;
  if (rule.type === "boolean" && typeof candidate !== "boolean") return false;
  if (rule.type === "object" && !isRecord(candidate)) return false;
  if (rule.type === "array" && !Array.isArray(candidate)) return false;
  if (rule.type === "unknown") return null;

  if (
    rule.enum &&
    !rule.enum.some((allowed) => JSON.stringify(allowed) === JSON.stringify(candidate))
  )
    return false;
  if (typeof candidate === "number" && rule.minimum !== undefined && candidate < rule.minimum)
    return false;
  if (typeof candidate === "number" && rule.maximum !== undefined && candidate > rule.maximum)
    return false;
  if (
    typeof candidate === "string" &&
    rule.minLength !== undefined &&
    candidate.length < rule.minLength
  )
    return false;
  if (
    typeof candidate === "string" &&
    rule.maxLength !== undefined &&
    candidate.length > rule.maxLength
  )
    return false;
  if (rule.format) {
    const formatResult = validateFormat(candidate, rule.format);
    if (formatResult === false) return false;
    if (formatResult === null) return null;
  }
  if (rule.pattern) return null;
  return true;
}

export function generatePairwiseCases(dimensions: Record<string, string[]>): TestCase[] {
  const entries = Object.entries(dimensions).map(
    ([name, values]) =>
      [name.trim(), [...new Set(values.map((value) => value.trim()).filter(Boolean))]] as const,
  );
  if (entries.length < 2 || entries.length > 8)
    throw new Error("Pairwise testing requires between 2 and 8 dimensions.");
  if (entries.some(([name, values]) => !name || values.length < 2 || values.length > 6)) {
    throw new Error("Each pairwise dimension needs a name and 2–6 distinct values.");
  }
  const combinationCount = entries.reduce((total, [, values]) => total * values.length, 1);
  if (combinationCount > 10_000)
    throw new Error("This combination space exceeds 10,000 rows. Reduce the values per dimension.");

  const combinations: Array<Record<string, string>> = [];
  const build = (index: number, row: Record<string, string>) => {
    if (index === entries.length) {
      combinations.push(row);
      return;
    }
    const [name, values] = entries[index]!;
    for (const value of values) build(index + 1, { ...row, [name]: value });
  };
  build(0, {});

  const coverageFor = (row: Record<string, string>) => {
    const pairs: string[] = [];
    for (let left = 0; left < entries.length; left++) {
      for (let right = left + 1; right < entries.length; right++) {
        const [leftName] = entries[left]!;
        const [rightName] = entries[right]!;
        pairs.push(JSON.stringify([leftName, row[leftName], rightName, row[rightName]]));
      }
    }
    return pairs;
  };
  const uncovered = new Set<string>();
  const candidatePairs = combinations.map(coverageFor);
  for (const pairs of candidatePairs) for (const pair of pairs) uncovered.add(pair);

  const chosen: number[] = [];
  const selected = new Set<number>();
  while (uncovered.size > 0) {
    let bestIndex = -1;
    let bestCount = 0;
    for (let index = 0; index < candidatePairs.length; index++) {
      if (selected.has(index)) continue;
      let count = 0;
      for (const pair of candidatePairs[index]!) if (uncovered.has(pair)) count++;
      if (count > bestCount) {
        bestCount = count;
        bestIndex = index;
      }
    }
    if (bestIndex < 0 || bestCount === 0) break;
    selected.add(bestIndex);
    chosen.push(bestIndex);
    for (const pair of candidatePairs[bestIndex]!) uncovered.delete(pair);
  }

  const timestamp = Date.now().toString(36);
  return chosen.map((index, rowIndex) => {
    const payload = combinations[index]!;
    return {
      id: `TI-PW-${timestamp}-${String(rowIndex + 1).padStart(3, "0")}`,
      fieldName: "pairwise combination",
      value: JSON.stringify(payload),
      payload,
      category: "Pairwise combination",
      description: `Cover interactions across ${entries.length} test dimensions.`,
      expectedValidation: "review",
      severity: "medium",
    };
  });
}

export function generateWorkflowCase(
  title: string,
  steps: string[],
  expectedResult: string,
): TestCase {
  const cleanSteps = steps.map((step) => step.trim()).filter(Boolean);
  if (!title.trim() || cleanSteps.length < 2 || !expectedResult.trim()) {
    throw new Error("A workflow needs a title, at least two steps, and an expected result.");
  }
  return {
    id: `TI-FLOW-${Date.now().toString(36)}`,
    fieldName: "workflow",
    value: title.trim(),
    category: "Workflow sequence",
    description: `${cleanSteps.map((step, index) => `${index + 1}. ${step}`).join("\n")}\nExpected: ${expectedResult.trim()}`,
    expectedValidation: "review",
    severity: "medium",
    payload: { steps: cleanSteps.join("\n"), expectedResult: expectedResult.trim() },
  };
}

export function runContractTests(
  source: string,
  rules: ContractFieldRule[],
  cases: TestCase[],
  minimumCoverage: number,
  maximumFailures: number,
): ContractTestRun {
  if (!Number.isInteger(minimumCoverage) || minimumCoverage < 0 || minimumCoverage > 100) {
    throw new Error("Minimum field coverage must be between 0 and 100.");
  }
  if (!Number.isInteger(maximumFailures) || maximumFailures < 0 || maximumFailures > 100_000) {
    throw new Error("Maximum failures must be a non-negative integer.");
  }
  const rulesByName = new Map(rules.map((rule) => [rule.fieldName, rule]));
  const eligible = cases.filter((testCase) => rulesByName.has(testCase.fieldName));
  const results: ContractTestResult[] = eligible.map((testCase) => {
    const rule = rulesByName.get(testCase.fieldName)!;
    if (testCase.expectedValidation === "review") {
      return {
        caseId: testCase.id,
        fieldName: testCase.fieldName,
        expected: "accept",
        actual: null,
        status: "skipped",
        message: "Expected result requires human review.",
      };
    }
    const expected = testCase.expectedValidation;
    const actual = validateContractValue(rule, testCase.value, testCase.omitted);
    if (actual === null) {
      return {
        caseId: testCase.id,
        fieldName: testCase.fieldName,
        expected,
        actual: null,
        status: "skipped",
        message: "The imported rule is not supported by the local validator.",
      };
    }
    const passed = (expected === "accept") === actual;
    return {
      caseId: testCase.id,
      fieldName: testCase.fieldName,
      expected,
      actual,
      status: passed ? "passed" : "failed",
      message: passed
        ? "Actual validation matched the expected result."
        : `Expected ${expected}, but contract validation returned ${actual ? "accept" : "reject"}.`,
    };
  });
  const passed = results.filter((result) => result.status === "passed").length;
  const failed = results.filter((result) => result.status === "failed").length;
  const skipped = results.filter((result) => result.status === "skipped").length;
  const totalFields = rules.length;
  const coveredFieldNames = new Set(
    results.filter((result) => result.status !== "skipped").map((result) => result.fieldName),
  );
  const coveredFields = rules.filter((rule) => coveredFieldNames.has(rule.fieldName)).length;
  const fieldCoverage = totalFields === 0 ? 0 : Math.round((coveredFields / totalFields) * 100);
  const executed = passed + failed;
  return {
    id: `contract-run-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    source,
    passed,
    failed,
    skipped,
    total: results.length,
    fieldCoverage,
    coveredFields,
    totalFields,
    minimumCoverage,
    maximumFailures,
    gatePassed: executed > 0 && failed <= maximumFailures && fieldCoverage >= minimumCoverage,
    results,
  };
}

export function loadContractRunHistory(): ContractTestRun[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(TEST_RUNS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    const isResult = (result: unknown) =>
      isRecord(result) &&
      typeof result["caseId"] === "string" &&
      typeof result["fieldName"] === "string" &&
      ["accept", "reject"].includes(String(result["expected"])) &&
      (result["actual"] === null || typeof result["actual"] === "boolean") &&
      ["passed", "failed", "skipped"].includes(String(result["status"])) &&
      typeof result["message"] === "string";
    const isRun = (item: unknown): item is ContractTestRun =>
      isRecord(item) &&
      typeof item["id"] === "string" &&
      typeof item["createdAt"] === "string" &&
      typeof item["source"] === "string" &&
      [
        "passed",
        "failed",
        "skipped",
        "total",
        "fieldCoverage",
        "coveredFields",
        "totalFields",
        "minimumCoverage",
        "maximumFailures",
      ].every((key) => typeof item[key] === "number" && Number.isFinite(item[key])) &&
      typeof item["gatePassed"] === "boolean" &&
      Array.isArray(item["results"]) &&
      item["results"].every(isResult);
    if (!Array.isArray(parsed) || !parsed.every(isRun))
      throw new Error("Stored run history has an invalid shape.");
    return parsed.slice(0, MAX_TEST_RUNS);
  } catch (error) {
    throw new Error(
      `Could not load contract test history: ${error instanceof Error ? error.message : "storage error"}`,
    );
  }
}

export function saveContractRunHistory(runs: ContractTestRun[]): void {
  if (typeof window === "undefined")
    throw new Error("Contract test history is only available in a browser.");
  try {
    window.localStorage.setItem(TEST_RUNS_KEY, JSON.stringify(runs.slice(0, MAX_TEST_RUNS)));
  } catch (error) {
    throw new Error(
      `Could not save contract test history: ${error instanceof Error ? error.message : "browser storage is unavailable"}`,
    );
  }
}

export type TestExportFormat =
  "playwright" | "cypress" | "gherkin" | "postman" | "junit" | "github-actions";

function payloadForCase(testCase: TestCase): Record<string, unknown> {
  if (testCase.payload) {
    const nested: Record<string, unknown> = {};
    for (const [path, value] of Object.entries(testCase.payload)) {
      const parts = path.split(".").filter(Boolean);
      if (parts.length === 0) continue;
      let cursor = nested;
      for (const part of parts.slice(0, -1)) {
        if (!isRecord(cursor[part])) cursor[part] = {};
        cursor = cursor[part] as Record<string, unknown>;
      }
      cursor[parts[parts.length - 1]!] = value;
    }
    return nested;
  }
  if (testCase.omitted) return {};
  const field = testCase.fieldName.split(" :: ").at(-1)?.split(".").at(-1) || testCase.fieldName;
  return { [field]: testCase.value };
}

function isWorkflow(testCase: TestCase): boolean {
  return testCase.category === "Workflow sequence";
}

function validateEndpointPath(path: string): string {
  const clean = path.trim();
  if (!clean.startsWith("/") || clean.startsWith("//") || /[\r\n"'`]/.test(clean)) {
    throw new Error("Use a local API path such as /api/validate, without quotes or line breaks.");
  }
  return clean;
}

function exportData(cases: TestCase[]) {
  return cases.map((testCase) => ({
    id: testCase.id,
    name: `${testCase.fieldName} — ${testCase.category}`,
    fieldName: testCase.fieldName,
    expected: testCase.expectedValidation,
    body: payloadForCase(testCase),
    method: testCase.http?.method ?? "post",
    path: testCase.http?.path?.replace(/\{[^}]+\}/g, "synthetic-id"),
    omitted: Boolean(testCase.omitted),
    workflow: isWorkflow(testCase),
    description: testCase.description,
  }));
}

function playwrightSource(cases: TestCase[], endpoint: string): string {
  return `import { test, expect } from "@playwright/test";

const baseUrl = () => process.env.TEST_BASE_URL ?? "http://127.0.0.1:3000";
const cases = ${JSON.stringify(exportData(cases), null, 2)};

for (const testCase of cases) {
  test(testCase.name, async ({ request }) => {
    if (testCase.expected === "review" || testCase.workflow) test.skip(true, "Review this case and add application-specific steps.");
    const method = testCase.method.toUpperCase();
    const response = await request.fetch(\`\${baseUrl()}\${testCase.path ?? ${JSON.stringify(endpoint)}}\`, {
      method,
      ...(method === "GET" || method === "DELETE" ? {} : { data: testCase.body }),
    });
    const accepted = response.status() >= 200 && response.status() < 300;
    expect(accepted).toBe(testCase.expected === "accept");
  });
}
`;
}

function cypressSource(cases: TestCase[], endpoint: string): string {
  return `const cases = ${JSON.stringify(exportData(cases), null, 2)};

describe("DataForge generated contract cases", () => {
  for (const testCase of cases) {
    if (testCase.expected === "review" || testCase.workflow) {
      it.skip(testCase.name, () => {});
      continue;
    }
    it(testCase.name, () => {
      const base = Cypress.env("TEST_BASE_URL") || "http://127.0.0.1:3000";
      cy.request({
        method: testCase.http?.method.toUpperCase() ?? "POST",
        url: \`\${base}\${testCase.path ?? ${JSON.stringify(endpoint)}}\`,
        body: testCase.body,
        failOnStatusCode: false,
      }).then((response) => {
        const accepted = response.status >= 200 && response.status < 300;
        expect(accepted).to.eq(testCase.expected === "accept");
      });
    });
  }
});
`;
}

function gherkinSource(cases: TestCase[]): string {
  const escape = (value: string) => value.replace(/[\r\n]/g, " ").replace(/"/g, '\\"');
  return `Feature: Synthetic contract and workflow tests
  # Review the expected behavior against your application's business rules.

${cases
  .map((testCase) => {
    const name = escape(`${testCase.fieldName} - ${testCase.category}`);
    if (isWorkflow(testCase)) {
      const steps = testCase.payload?.["steps"];
      const stepLines =
        typeof steps === "string"
          ? steps
              .split("\n")
              .map((step) => `    And ${escape(step)}`)
              .join("\n")
          : "    And complete the workflow steps";
      return `  Scenario: ${name}\n    Given the test environment is available\n${stepLines}\n    Then ${escape(testCase.description.split("\n").at(-1) || "the expected result is observed")}`;
    }
    return `  Scenario: ${name}\n    Given the API endpoint accepts synthetic payloads\n    When I submit ${escape(JSON.stringify(payloadForCase(testCase)))}\n    Then the case should be ${testCase.expectedValidation === "review" ? "reviewed manually" : testCase.expectedValidation === "accept" ? "accepted" : "rejected"}`;
  })
  .join("\n\n")}
`;
}

function postmanCollection(cases: TestCase[], endpoint: string): string {
  return JSON.stringify(
    {
      info: {
        name: "DataForge synthetic contract tests",
        schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
      },
      variable: [{ key: "baseUrl", value: "http://127.0.0.1:3000" }],
      item: cases.map((testCase) => ({
        name: `${testCase.fieldName} — ${testCase.category}`,
        request: {
          method: testCase.http?.method.toUpperCase() ?? "POST",
          header: [{ key: "Content-Type", value: "application/json" }],
          url: {
            raw: `{{baseUrl}}${testCase.http?.path?.replace(/\{[^}]+\}/g, "synthetic-id") ?? endpoint}`,
            host: ["{{baseUrl}}"],
            path: (testCase.http?.path?.replace(/\{[^}]+\}/g, "synthetic-id") ?? endpoint)
              .split("/")
              .filter(Boolean),
          },
          body: {
            mode: "raw",
            raw: JSON.stringify(payloadForCase(testCase), null, 2),
            options: { raw: { language: "json" } },
          },
        },
        event: [
          {
            listen: "test",
            script: {
              type: "text/javascript",
              exec:
                testCase.expectedValidation === "review" || isWorkflow(testCase)
                  ? [`pm.test.skip("manual review required", function () {});`]
                  : [
                      `pm.test("response matches expected validation", function () {`,
                      `  const accepted = pm.response.code >= 200 && pm.response.code < 300;`,
                      `  pm.expect(accepted).to.eql(${testCase.expectedValidation === "accept"});`,
                      `});`,
                    ],
            },
          },
        ],
      })),
    },
    null,
    2,
  );
}

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function serializeJUnit(run: ContractTestRun): string {
  const cases = run.results.map((result) => {
    const name = xmlEscape(`${result.fieldName} [${result.caseId}]`);
    if (result.status === "skipped")
      return `<testcase classname="dataforge.contract" name="${name}"><skipped message="${xmlEscape(result.message)}"/></testcase>`;
    if (result.status === "failed")
      return `<testcase classname="dataforge.contract" name="${name}"><failure message="${xmlEscape(result.message)}">${xmlEscape(result.message)}</failure></testcase>`;
    return `<testcase classname="dataforge.contract" name="${name}"/>`;
  });
  const gate = run.gatePassed
    ? `<testcase classname="dataforge.quality-gate" name="coverage and failure thresholds"/>`
    : `<testcase classname="dataforge.quality-gate" name="coverage and failure thresholds"><failure message="Quality gate failed">${run.passed + run.failed === 0 ? "No executable contract tests were run. " : ""}Field coverage ${run.fieldCoverage}% (minimum ${run.minimumCoverage}%), failures ${run.failed} (maximum ${run.maximumFailures}).</failure></testcase>`;
  const failures = run.failed + (run.gatePassed ? 0 : 1);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<testsuite name="DataForge contract checks" tests="${cases.length + 1}" failures="${failures}" skipped="${run.skipped}">\n${[...cases, gate].map((item) => `  ${item}`).join("\n")}\n</testsuite>\n`;
}

function githubActionsWorkflow(): string {
  return `name: DataForge contract tests
on:
  workflow_dispatch:
  push:
    branches: [main]
jobs:
  contract-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: mkdir -p test-results
      - name: Run generated contract suite
        run: npx playwright test tests/dataforge-contract.spec.ts --reporter=junit > test-results/junit.xml
        env:
          TEST_BASE_URL: \${{ vars.TEST_BASE_URL }}
      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: dataforge-junit
          path: test-results/junit.xml
`;
}

export function serializeTestExport(
  format: TestExportFormat,
  cases: TestCase[],
  endpointPath = "/api/validate",
  latestRun?: ContractTestRun,
): string {
  if (cases.length === 0 && format !== "github-actions" && format !== "junit")
    throw new Error("Generate or import test cases before exporting a suite.");
  const endpoint = validateEndpointPath(endpointPath);
  if (format === "playwright") return playwrightSource(cases, endpoint);
  if (format === "cypress") return cypressSource(cases, endpoint);
  if (format === "gherkin") return gherkinSource(cases);
  if (format === "postman") return postmanCollection(cases, endpoint);
  if (format === "github-actions") return githubActionsWorkflow();
  if (!latestRun) throw new Error("Run the contract checks before exporting a JUnit report.");
  return serializeJUnit(latestRun);
}
