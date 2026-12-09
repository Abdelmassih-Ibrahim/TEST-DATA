import {
  GENERATOR_CATEGORY_IDS,
  type FieldType,
  type GeneratorConfig,
} from "@/lib/generator/types";

export type ScenarioStatus = "draft" | "passed" | "failed" | "blocked";
export type BugPriority = "low" | "medium" | "high" | "critical";
export type BugStatus = "open" | "in_progress" | "fixed" | "retest";
export type ApiMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface TestScenario {
  id: string;
  title: string;
  description: string;
  preconditions: string;
  steps: string[];
  expectedResults: string;
  actualResults: string;
  status: ScenarioStatus;
  datasetId: string | null;
  seed: number;
  updatedAt: string;
}

export interface BugReport {
  id: string;
  title: string;
  description: string;
  environment: string;
  expectedResult: string;
  actualResult: string;
  reproductionSteps: string[];
  priority: BugPriority;
  status: BugStatus;
  datasetId: string | null;
  seed: number;
  config: GeneratorConfig;
  evidence?: Array<{
    id: string;
    name: string;
    mimeType: string;
    size: number;
    dataUrl: string;
    addedAt: string;
  }>;
  updatedAt: string;
}

export interface ApiFixture {
  id: string;
  name: string;
  input: ApiSimulationInput;
  createdAt: string;
  updatedAt: string;
}

export interface ApiSimulationInput {
  method: ApiMethod;
  endpoint: string;
  requestHeaders: string;
  responseHeaders: string;
  requestBody: string;
  statusCode: number;
  delayMs: number;
  responseBody: string;
}

export interface ApiSimulationResult {
  method: ApiMethod;
  endpoint: string;
  statusCode: number;
  delayMs: number;
  requestHeaders: Record<string, string>;
  responseHeaders: Record<string, string>;
  requestBody: string;
  requestJsonValid: boolean;
  responseBody: string;
  responseJsonValid: boolean;
}

const SCENARIOS_KEY = "dataforge:test_intelligence:scenarios:v1";
const BUGS_KEY = "dataforge:test_intelligence:bugs:v1";
const API_FIXTURES_KEY = "dataforge:test_intelligence:api_fixtures:v1";
export const SIMULATED_STATUS_CODES = [
  200, 201, 204, 400, 401, 403, 404, 409, 422, 429, 500, 503,
] as const;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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

export function isGeneratorConfig(value: unknown): value is GeneratorConfig {
  if (
    !isObject(value) ||
    !GENERATOR_CATEGORY_IDS.includes(value["category"] as GeneratorConfig["category"])
  )
    return false;
  const fieldTypesValid =
    Array.isArray(value["fields"]) &&
    value["fields"].every(
      (field) =>
        isObject(field) &&
        typeof field["key"] === "string" &&
        typeof field["labelSv"] === "string" &&
        typeof field["labelEn"] === "string" &&
        isFieldType(field["type"]) &&
        (field["customName"] === undefined || typeof field["customName"] === "string") &&
        typeof field["enabled"] === "boolean" &&
        typeof field["required"] === "boolean",
    );
  const customFieldsValid =
    Array.isArray(value["customFields"]) &&
    value["customFields"].every(
      (field) =>
        isObject(field) &&
        typeof field["id"] === "string" &&
        typeof field["name"] === "string" &&
        Array.isArray(field["values"]) &&
        field["values"].every((item) => typeof item === "string"),
    );
  const relational = value["relational"];
  const genderDistribution = value["genderDistribution"];
  const relationalValid =
    isObject(relational) &&
    typeof relational["enabled"] === "boolean" &&
    Number.isInteger(relational["ordersPerCustomer"]) &&
    Number.isInteger(relational["transactionsPerOrder"]);
  const genderDistributionValid =
    isObject(genderDistribution) &&
    Number.isFinite(genderDistribution["female"]) &&
    Number.isFinite(genderDistribution["male"]) &&
    Number.isFinite(genderDistribution["nonbinary"]);
  return (
    typeof value["count"] === "number" &&
    typeof value["ageMin"] === "number" &&
    typeof value["ageMax"] === "number" &&
    typeof value["numMin"] === "number" &&
    typeof value["numMax"] === "number" &&
    typeof value["seed"] === "number" &&
    typeof value["nullPercentage"] === "number" &&
    typeof value["duplicatePercentage"] === "number" &&
    Number.isInteger(value["count"]) &&
    value["count"] >= 1 &&
    value["count"] <= 5000 &&
    Number.isFinite(value["ageMin"]) &&
    Number.isFinite(value["ageMax"]) &&
    value["ageMin"] <= value["ageMax"] &&
    Number.isFinite(value["numMin"]) &&
    Number.isFinite(value["numMax"]) &&
    value["numMin"] <= value["numMax"] &&
    Number.isInteger(value["seed"]) &&
    Number.isFinite(value["nullPercentage"]) &&
    value["nullPercentage"] >= 0 &&
    value["nullPercentage"] <= 100 &&
    Number.isFinite(value["duplicatePercentage"]) &&
    value["duplicatePercentage"] >= 0 &&
    value["duplicatePercentage"] <= 100 &&
    ["SE", "NO", "DK", "FI", "DE", "GB", "US"].includes(String(value["country"])) &&
    ["sv", "en"].includes(String(value["language"])) &&
    ["random", "female", "male", "nonbinary", "custom"].includes(String(value["genderMode"])) &&
    genderDistributionValid &&
    ["standard", "fruit-flower"].includes(String(value["nameStyle"])) &&
    typeof value["dateStart"] === "string" &&
    typeof value["dateEnd"] === "string" &&
    ["basic", "standard", "enterprise"].includes(String(value["complexity"])) &&
    ["deterministic", "balanced", "high"].includes(String(value["randomization"])) &&
    fieldTypesValid &&
    customFieldsValid &&
    relationalValid &&
    typeof value["tableName"] === "string"
  );
}

function readList<T>(key: string, isItem: (value: unknown) => value is T): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every(isItem)) {
      throw new Error("Stored work items have an invalid shape.");
    }
    return parsed;
  } catch (error) {
    throw new Error(
      `Could not load saved test work: ${error instanceof Error ? error.message : "unknown storage error"}`,
    );
  }
}

function writeList<T>(key: string, values: T[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(values));
  } catch (error) {
    throw new Error(
      `Could not save test work: ${error instanceof Error ? error.message : "browser storage is unavailable"}`,
    );
  }
}

function isScenario(value: unknown): value is TestScenario {
  return (
    isObject(value) &&
    typeof value["id"] === "string" &&
    typeof value["title"] === "string" &&
    typeof value["description"] === "string" &&
    typeof value["preconditions"] === "string" &&
    Array.isArray(value["steps"]) &&
    value["steps"].every((step) => typeof step === "string") &&
    typeof value["expectedResults"] === "string" &&
    typeof value["actualResults"] === "string" &&
    ["draft", "passed", "failed", "blocked"].includes(String(value["status"])) &&
    (value["datasetId"] === null || typeof value["datasetId"] === "string") &&
    typeof value["seed"] === "number" &&
    typeof value["updatedAt"] === "string"
  );
}

function isBugReport(value: unknown): value is BugReport {
  return (
    isObject(value) &&
    typeof value["id"] === "string" &&
    typeof value["title"] === "string" &&
    typeof value["description"] === "string" &&
    typeof value["environment"] === "string" &&
    typeof value["expectedResult"] === "string" &&
    typeof value["actualResult"] === "string" &&
    Array.isArray(value["reproductionSteps"]) &&
    value["reproductionSteps"].every((step) => typeof step === "string") &&
    ["low", "medium", "high", "critical"].includes(String(value["priority"])) &&
    ["open", "in_progress", "fixed", "retest"].includes(String(value["status"])) &&
    (value["datasetId"] === null || typeof value["datasetId"] === "string") &&
    typeof value["seed"] === "number" &&
    isGeneratorConfig(value["config"]) &&
    typeof value["updatedAt"] === "string"
  );
}

function isApiFixture(value: unknown): value is ApiFixture {
  if (!isObject(value) || !isObject(value["input"])) return false;
  const input = value["input"];
  return (
    typeof value["id"] === "string" &&
    typeof value["name"] === "string" &&
    ["GET", "POST", "PUT", "PATCH", "DELETE"].includes(String(input["method"])) &&
    typeof input["endpoint"] === "string" &&
    typeof input["requestHeaders"] === "string" &&
    typeof input["responseHeaders"] === "string" &&
    typeof input["requestBody"] === "string" &&
    typeof input["statusCode"] === "number" &&
    typeof input["delayMs"] === "number" &&
    typeof input["responseBody"] === "string" &&
    typeof value["createdAt"] === "string" &&
    typeof value["updatedAt"] === "string"
  );
}

export function loadScenarios(): TestScenario[] {
  return readList(SCENARIOS_KEY, isScenario);
}

export function saveScenarios(scenarios: TestScenario[]): void {
  writeList(SCENARIOS_KEY, scenarios);
}

export function loadBugReports(): BugReport[] {
  return readList(BUGS_KEY, isBugReport);
}

export function saveBugReports(reports: BugReport[]): void {
  writeList(BUGS_KEY, reports);
}

export function loadApiFixtures(): ApiFixture[] {
  return readList(API_FIXTURES_KEY, isApiFixture);
}

export function saveApiFixtures(fixtures: ApiFixture[]): void {
  writeList(API_FIXTURES_KEY, fixtures);
}

export function createWorkItemId(prefix: "scenario" | "bug"): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function parseHeaders(source: string): Record<string, string> {
  const entries: Array<[string, string]> = [];
  for (const [index, rawLine] of source.split(/\r?\n/).entries()) {
    const line = rawLine.trim();
    if (!line) continue;
    const separator = line.indexOf(":");
    if (separator <= 0)
      throw new Error(`Header line ${index + 1} must use the format Name: value.`);
    const name = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim();
    if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
      throw new Error(`Header name on line ${index + 1} is invalid.`);
    }
    entries.push([name, value]);
  }
  return Object.fromEntries(entries);
}

function isOptionalJsonBody(value: string): boolean {
  if (!value.trim()) return true;
  try {
    JSON.parse(value);
    return true;
  } catch {
    return false;
  }
}

export async function simulateApiResponse(input: ApiSimulationInput): Promise<ApiSimulationResult> {
  const endpoint = input.endpoint.trim();
  if (!["GET", "POST", "PUT", "PATCH", "DELETE"].includes(input.method)) {
    throw new Error("Choose a supported HTTP method.");
  }
  if (!endpoint.startsWith("/") || endpoint.startsWith("//")) {
    throw new Error("Use a local path beginning with /; external URLs are not sent.");
  }
  if (!SIMULATED_STATUS_CODES.some((status) => status === input.statusCode)) {
    throw new Error("Choose a supported response status code.");
  }
  if (!Number.isInteger(input.delayMs) || input.delayMs < 0 || input.delayMs > 5000) {
    throw new Error("Simulated delay must be an integer between 0 and 5000 ms.");
  }
  const requestHeaders = parseHeaders(input.requestHeaders);
  const responseHeaders = parseHeaders(input.responseHeaders);
  if (input.delayMs > 0) {
    await new Promise<void>((resolve) => globalThis.setTimeout(resolve, input.delayMs));
  }
  return {
    method: input.method,
    endpoint,
    statusCode: input.statusCode,
    delayMs: input.delayMs,
    requestHeaders,
    responseHeaders,
    requestBody: input.requestBody,
    requestJsonValid: isOptionalJsonBody(input.requestBody),
    responseBody: input.responseBody,
    responseJsonValid: isOptionalJsonBody(input.responseBody),
  };
}
