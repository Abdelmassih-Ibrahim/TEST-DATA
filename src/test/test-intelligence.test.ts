import { describe, expect, it } from "vitest";
import type { GeneratedTable } from "@/lib/generator/types";
import {
  analyzeDatasetQuality,
  generateEdgeCases,
  generateLengthBoundaries,
  generateNumericBoundaries,
  serializeTestCases,
  validateRelationships,
} from "@/lib/test-intelligence/core";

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
});
