import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import type { GeneratedDataset, GeneratedTable } from "@/lib/generator/types";
import {
  analyzeDatasetQuality,
  analyzeTestCoverage,
  compareDatasets,
  generateEdgeCases,
  generateDateBoundaries,
  generateLengthBoundaries,
  generateNumericBoundaries,
  serializeTestCases,
  validateRelationships,
} from "@/lib/test-intelligence/core";
import { simulateApiResponse } from "@/lib/test-intelligence/workflows";
import { compareSnapshots, createEnvironmentPackArchive, type DatasetSnapshot } from "@/lib/test-intelligence/artifacts";
import { createDefaultConfig } from "@/lib/generator/defaults";
import { generateDataset } from "@/lib/generator/engine";

describe("test intelligence core", () => {
  it("generates field-aware edge cases with explicit expectations", () => {
    const cases = generateEdgeCases({
      fieldName: "email",
      fieldType: "email",
      required: true,
    });

    expect(cases.some((testCase) => testCase.omitted && testCase.expectedValidation === "reject")).toBe(true);
    expect(cases.some((testCase) => testCase.category === "Reserved email" && testCase.expectedValidation === "accept")).toBe(true);
    expect(cases.filter((testCase) => testCase.category === "Malformed email").every((testCase) => testCase.expectedValidation === "reject")).toBe(true);
  });

  it("creates inclusive numeric boundary cases and rejects invalid ranges", () => {
    const cases = generateNumericBoundaries("quantity", 1, 100);

    expect(cases.map((testCase) => testCase.value)).toEqual([0, 1, 2, 50, 99, 100, 101]);
    expect(cases.filter((testCase) => testCase.expectedValidation === "accept").map((testCase) => testCase.value)).toEqual([
      1, 2, 50, 99, 100,
    ]);
    expect(() => generateNumericBoundaries("quantity", 100, 1)).toThrow();
  });

  it("creates text length boundary cases", () => {
    const cases = generateLengthBoundaries("name", 5);

    expect(cases.map((testCase) => (testCase.value as string).length)).toEqual([0, 1, 4, 5, 6]);
    expect(cases[cases.length - 1]?.expectedValidation).toBe("reject");
  });

  it("creates inclusive date boundaries and rejects invalid dates", () => {
    const cases = generateDateBoundaries("created_at", "2024-02-28", "2024-03-01");

    expect(cases.some((testCase) => testCase.value === "2024-02-27" && testCase.expectedValidation === "reject")).toBe(true);
    expect(cases.some((testCase) => testCase.value === "2024-02-29" && testCase.expectedValidation === "accept")).toBe(true);
    expect(cases.some((testCase) => testCase.value === "2024-03-02" && testCase.expectedValidation === "reject")).toBe(true);
    expect(() => generateDateBoundaries("created_at", "2024-02-30", "2024-03-01")).toThrow();
  });

  it("reports unresolved foreign-key references from actual table rows", () => {
    const customers: GeneratedTable = {
      name: "synthetic_customers",
      labelSv: "Kunder",
      labelEn: "Customers",
      columns: [{ key: "customer_id", label: "customer_id", type: "id", required: true }],
      rows: [{ customer_id: "C-1" }],
    };
    const orders: GeneratedTable = {
      name: "synthetic_orders",
      labelSv: "Ordrar",
      labelEn: "Orders",
      columns: [
        { key: "order_id", label: "order_id", type: "id", required: true },
        { key: "customer_id", label: "customer_id", type: "id", required: true },
      ],
      rows: [{ order_id: "O-1", customer_id: "missing-customer" }],
    };
    const report = validateRelationships([customers, orders]);

    expect(report.relationsChecked).toBe(1);
    expect(report.referencesChecked).toBe(1);
    expect(report.validReferences).toBe(0);
    expect(report.issues[0]?.field).toBe("customer_id");
  });

  it("computes quality scores and validation issues from real data", () => {
    const table: GeneratedTable = {
      name: "synthetic_accounts",
      labelSv: "Konton",
      labelEn: "Accounts",
      columns: [
        { key: "account_id", label: "account_id", type: "id", required: true },
        { key: "balance", label: "balance", type: "number", required: true },
      ],
      rows: [
        { account_id: "A-1", balance: 12 },
        { account_id: "A-2", balance: "invalid" },
        { account_id: "A-2", balance: "invalid" },
      ],
    };
    const report = analyzeDatasetQuality([table]);

    expect(report.score).toBeLessThan(100);
    expect(report.rowsChecked).toBe(3);
    expect(report.dimensions.find((dimension) => dimension.name === "Validity")?.score).toBeLessThan(100);
    expect(report.issues.some((issue) => issue.message.includes("Duplicate row"))).toBe(true);
    expect(report.issues.some((issue) => issue.field === "balance")).toBe(true);
  });

  it("exports generated test cases as JSON and CSV", () => {
    const cases = generateEdgeCases({ fieldName: "name", fieldType: "string", required: true });

    expect(JSON.parse(serializeTestCases(cases, "json"))).toHaveLength(cases.length);
    expect(serializeTestCases(cases, "csv").startsWith("id,fieldName,value,category")).toBe(true);
  });

  it("compares row and schema changes between generated datasets", () => {
    const before: GeneratedTable = {
      name: "synthetic_orders",
      labelSv: "Ordrar",
      labelEn: "Orders",
      columns: [
        { key: "order_id", label: "order_id", type: "id", required: true },
        { key: "total", label: "total", type: "number", required: true },
      ],
      rows: [{ order_id: "O-1", total: 10 }, { order_id: "O-2", total: 20 }],
    };
    const after: GeneratedTable = {
      ...before,
      columns: [
        ...before.columns,
        { key: "currency", label: "currency", type: "string", required: true },
      ],
      rows: [{ order_id: "O-1", total: 12, currency: "SEK" }, { order_id: "O-3", total: 30, currency: "SEK" }],
    };
    const report = compareDatasets([before], [after]);

    expect(report.summary.rowsAdded).toBe(1);
    expect(report.summary.rowsRemoved).toBe(1);
    expect(report.summary.rowsChanged).toBe(1);
    expect(report.summary.columnsAdded).toBe(1);
  });

  it("calculates field-level test coverage from real columns and cases", () => {
    const table: GeneratedTable = {
      name: "synthetic_users",
      labelSv: "Användare",
      labelEn: "Users",
      columns: [
        { key: "email", label: "email", type: "email", required: true },
        { key: "age", label: "age", type: "number", required: true },
      ],
      rows: [],
    };
    const coverage = analyzeTestCoverage([table], generateEdgeCases({ fieldName: "email", fieldType: "email", required: true }));

    expect(coverage.coveragePercent).toBe(50);
    expect(coverage.fields.find((field) => field.field === "age")?.covered).toBe(false);
  });

  it("compares saved snapshots and exports a valid QA environment ZIP", () => {
    const before: DatasetSnapshot = {
      id: "before", name: "Before", createdAt: "2026-01-01", category: "personal", seed: 1,
      tables: [{
        name: "synthetic_people",
        columns: [{ key: "person_id", label: "person_id", type: "id", required: true }],
        rows: [{ identity: "person-1", fingerprint: "hash-a" }],
      }],
    };
    const after: DatasetSnapshot = {
      ...before,
      id: "after",
      tables: [{
        ...before.tables[0]!,
        rows: [{ identity: "person-1", fingerprint: "hash-b" }, { identity: "person-2", fingerprint: "hash-c" }],
      }],
    };
    const snapshotDiff = compareSnapshots(before, after);
    expect(snapshotDiff.summary.rowsAdded).toBe(1);
    expect(snapshotDiff.summary.rowsChanged).toBe(1);

    const config = { ...createDefaultConfig("personal"), count: 2, randomization: "deterministic" as const, seed: 91 };
    const dataset: GeneratedDataset = generateDataset(config);
    const archive = unzipSync(createEnvironmentPackArchive(dataset, []));
    const manifest = JSON.parse(strFromU8(archive["manifest.json"]!)) as { synthetic: boolean; seed: number };

    expect(manifest.synthetic).toBe(true);
    expect(manifest.seed).toBe(91);
    expect(archive["test-cases.csv"]).toBeDefined();
    expect(archive["quality-report.json"]).toBeDefined();
  });

  it("simulates a local API response without making a network request", async () => {
    const result = await simulateApiResponse({
      method: "POST",
      endpoint: "/api/orders",
      requestHeaders: "Content-Type: application/json\nX-Test: true",
      responseHeaders: "Content-Type: application/json\nX-Mock: true",
      requestBody: '{"orderId":"synthetic-1"}',
      statusCode: 201,
      delayMs: 0,
      responseBody: '{"created":true}',
    });

    expect(result.statusCode).toBe(201);
    expect(result.requestHeaders["X-Test"]).toBe("true");
    expect(result.responseHeaders["X-Mock"]).toBe("true");
    expect(result.requestJsonValid).toBe(true);
    expect(result.responseJsonValid).toBe(true);
  });

  it("rejects external endpoints and malformed headers in the local API simulator", async () => {
    const input = {
      method: "GET" as const,
      endpoint: "https://example.com/api",
      requestHeaders: "",
      responseHeaders: "",
      requestBody: "",
      statusCode: 200,
      delayMs: 0,
      responseBody: "{}",
    };

    await expect(simulateApiResponse(input)).rejects.toThrow("external URLs are not sent");
    await expect(simulateApiResponse({ ...input, endpoint: "/api", requestHeaders: "Invalid header" })).rejects.toThrow("Header line 1");
    const invalidRequest = await simulateApiResponse({ ...input, endpoint: "/api", requestBody: "{invalid" });
    expect(invalidRequest.requestJsonValid).toBe(false);
  });
});
