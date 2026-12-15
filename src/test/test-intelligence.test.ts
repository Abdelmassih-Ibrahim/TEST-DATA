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
import {
  generateE2EFlow,
  serializeScenarioAsPlaywright,
  simulateApiResponse,
} from "@/lib/test-intelligence/workflows";
import {
  compareSnapshots,
  createEnvironmentPackArchive,
  type DatasetSnapshot,
} from "@/lib/test-intelligence/artifacts";
import { createDefaultConfig } from "@/lib/generator/defaults";
import { generateDataset } from "@/lib/generator/engine";
import {
  generatePairwiseCases,
  generateRuleTestCases,
  generateWorkflowCase,
  parseContractDocument,
  runContractTests,
  serializeJUnit,
  serializeTestExport,
  validateContractValue,
} from "@/lib/test-intelligence/advanced";

describe("test intelligence core", () => {
  it("generates field-aware edge cases with explicit expectations", () => {
    const cases = generateEdgeCases({
      fieldName: "email",
      fieldType: "email",
      required: true,
    });

    expect(
      cases.some((testCase) => testCase.omitted && testCase.expectedValidation === "reject"),
    ).toBe(true);
    expect(
      cases.some(
        (testCase) =>
          testCase.category === "Reserved email" && testCase.expectedValidation === "accept",
      ),
    ).toBe(true);
    expect(
      cases
        .filter((testCase) => testCase.category === "Malformed email")
        .every((testCase) => testCase.expectedValidation === "reject"),
    ).toBe(true);
  });

  it("creates inclusive numeric boundary cases and rejects invalid ranges", () => {
    const cases = generateNumericBoundaries("quantity", 1, 100);

    expect(cases.map((testCase) => testCase.value)).toEqual([0, 1, 2, 50, 99, 100, 101]);
    expect(
      cases
        .filter((testCase) => testCase.expectedValidation === "accept")
        .map((testCase) => testCase.value),
    ).toEqual([1, 2, 50, 99, 100]);
    expect(() => generateNumericBoundaries("quantity", 100, 1)).toThrow();
  });

  it("creates text length boundary cases", () => {
    const cases = generateLengthBoundaries("name", 5);

    expect(cases.map((testCase) => (testCase.value as string).length)).toEqual([0, 1, 4, 5, 6]);
    expect(cases[cases.length - 1]?.expectedValidation).toBe("reject");
  });

  it("creates inclusive date boundaries and rejects invalid dates", () => {
    const cases = generateDateBoundaries("created_at", "2024-02-28", "2024-03-01");

    expect(
      cases.some(
        (testCase) => testCase.value === "2024-02-27" && testCase.expectedValidation === "reject",
      ),
    ).toBe(true);
    expect(
      cases.some(
        (testCase) => testCase.value === "2024-02-29" && testCase.expectedValidation === "accept",
      ),
    ).toBe(true);
    expect(
      cases.some(
        (testCase) => testCase.value === "2024-03-02" && testCase.expectedValidation === "reject",
      ),
    ).toBe(true);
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
    expect(
      report.dimensions.find((dimension) => dimension.name === "Validity")?.score,
    ).toBeLessThan(100);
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
      rows: [
        { order_id: "O-1", total: 10 },
        { order_id: "O-2", total: 20 },
      ],
    };
    const after: GeneratedTable = {
      ...before,
      columns: [
        ...before.columns,
        { key: "currency", label: "currency", type: "string", required: true },
      ],
      rows: [
        { order_id: "O-1", total: 12, currency: "SEK" },
        { order_id: "O-3", total: 30, currency: "SEK" },
      ],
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
    const coverage = analyzeTestCoverage(
      [table],
      generateEdgeCases({ fieldName: "email", fieldType: "email", required: true }),
    );

    expect(coverage.coveragePercent).toBe(50);
    expect(coverage.fields.find((field) => field.field === "age")?.covered).toBe(false);
  });

  it("compares saved snapshots and exports a valid QA environment ZIP", () => {
    const before: DatasetSnapshot = {
      id: "before",
      name: "Before",
      createdAt: "2026-01-01",
      category: "personal",
      seed: 1,
      tables: [
        {
          name: "synthetic_people",
          columns: [{ key: "person_id", label: "person_id", type: "id", required: true }],
          rows: [{ identity: "person-1", fingerprint: "hash-a" }],
        },
      ],
    };
    const after: DatasetSnapshot = {
      ...before,
      id: "after",
      tables: [
        {
          ...before.tables[0]!,
          rows: [
            { identity: "person-1", fingerprint: "hash-b" },
            { identity: "person-2", fingerprint: "hash-c" },
          ],
        },
      ],
    };
    const snapshotDiff = compareSnapshots(before, after);
    expect(snapshotDiff.summary.rowsAdded).toBe(1);
    expect(snapshotDiff.summary.rowsChanged).toBe(1);

    const config = {
      ...createDefaultConfig("personal"),
      count: 2,
      randomization: "deterministic" as const,
      seed: 91,
    };
    const dataset: GeneratedDataset = generateDataset(config);
    const archive = unzipSync(createEnvironmentPackArchive(dataset, []));
    const manifest = JSON.parse(strFromU8(archive["manifest.json"]!)) as {
      synthetic: boolean;
      seed: number;
    };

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
    await expect(
      simulateApiResponse({ ...input, endpoint: "/api", requestHeaders: "Invalid header" }),
    ).rejects.toThrow("Header line 1");
    const invalidRequest = await simulateApiResponse({
      ...input,
      endpoint: "/api",
      requestBody: "{invalid",
    });
    expect(invalidRequest.requestJsonValid).toBe(false);
  });

  it("imports JSON Schema rules and generates passing and failing contract cases", () => {
    const schema = JSON.stringify({
      $schema: "https://json-schema.org/draft/2020-12/schema",
      title: "Checkout",
      type: "object",
      required: ["quantity"],
      properties: {
        quantity: { type: "integer", minimum: 1, maximum: 5 },
        email: { type: "string", format: "email", maxLength: 254 },
      },
    });
    const contract = parseContractDocument(schema);
    const cases = generateRuleTestCases(contract.rules);
    const run = runContractTests(contract.title, contract.rules, cases, 100, 0);

    expect(contract.kind).toBe("json-schema");
    expect(contract.rules.map((rule) => rule.fieldName)).toContain("JSON Schema :: quantity");
    expect(cases.some((testCase) => testCase.category === "Below minimum")).toBe(true);
    expect(run.gatePassed).toBe(true);
    expect(run.failed).toBe(0);
    expect(run.coveredFields).toBe(2);
  });

  it("imports OpenAPI request schemas and keeps operation paths on generated cases", () => {
    const openApi = JSON.stringify({
      openapi: "3.0.3",
      info: { title: "Checkout API" },
      paths: {
        "/orders": {
          post: {
            operationId: "createOrder",
            requestBody: {
              required: true,
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    required: ["quantity"],
                    properties: { quantity: { type: "integer", minimum: 1 } },
                  },
                },
              },
            },
          },
        },
      },
    });
    const contract = parseContractDocument(openApi);
    const cases = generateRuleTestCases(contract.rules);
    const collection = JSON.parse(serializeTestExport("postman", cases)) as {
      item: Array<{
        name: string;
        request: { method: string; url: { raw: string }; body: { raw: string } };
      }>;
    };

    expect(contract.operations[0]).toEqual({
      operation: "createOrder",
      method: "post",
      path: "/orders",
    });
    expect(cases[0]?.http).toEqual({ method: "post", path: "/orders" });
    expect(collection.item[0]?.request.method).toBe("POST");
    expect(collection.item[0]?.request.url.raw).toContain("/orders");
    const body = JSON.parse(collection.item[0]!.request.body.raw) as { quantity: number };
    expect(body.quantity).toBeGreaterThanOrEqual(1);
    const omittedCase = cases.find((testCase) => testCase.category === "Required field omitted")!;
    const omittedItem = collection.item.find((item) =>
      item.name.includes("Required field omitted"),
    )!;
    expect(JSON.parse(omittedItem.request.body.raw)).toEqual({});
    expect(cases.find((testCase) => testCase.id === omittedCase.id)?.payload).toEqual({});
  });

  it("resolves local OpenAPI references and refuses external references", () => {
    const referenced = {
      openapi: "3.0.3",
      info: { title: "Ref API" },
      paths: {
        "/items": {
          post: {
            operationId: "createItem",
            requestBody: { $ref: "#/components/requestBodies/Item" },
          },
        },
      },
      components: {
        requestBodies: {
          Item: {
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Item" },
              },
            },
          },
        },
        schemas: {
          Item: {
            type: "object",
            required: ["name"],
            properties: { name: { type: "string", minLength: 2 } },
          },
        },
      },
    };
    expect(parseContractDocument(JSON.stringify(referenced)).rules[0]?.fieldName).toBe(
      "createItem :: name",
    );
    expect(() =>
      parseContractDocument(
        JSON.stringify({
          openapi: "3.0.3",
          paths: {
            "/items": { post: { requestBody: { $ref: "https://example.test/schema.json" } } },
          },
        }),
      ),
    ).toThrow("external references are not fetched");
  });

  it("creates pairwise rows that cover every pair and produces workflow cases", () => {
    const cases = generatePairwiseCases({
      browser: ["chromium", "firefox"],
      role: ["viewer", "editor"],
      locale: ["sv", "en"],
    });
    const rows = cases.map(
      (testCase) => JSON.parse(String(testCase.value)) as Record<string, string>,
    );
    for (const left of ["browser", "role", "locale"]) {
      for (const right of ["browser", "role", "locale"]) {
        if (left >= right) continue;
        const leftValues =
          left === "browser"
            ? ["chromium", "firefox"]
            : left === "role"
              ? ["viewer", "editor"]
              : ["sv", "en"];
        const rightValues =
          right === "browser"
            ? ["chromium", "firefox"]
            : right === "role"
              ? ["viewer", "editor"]
              : ["sv", "en"];
        for (const leftValue of leftValues) {
          for (const rightValue of rightValues) {
            expect(rows.some((row) => row[left] === leftValue && row[right] === rightValue)).toBe(
              true,
            );
          }
        }
      }
    }

    const workflow = generateWorkflowCase(
      "Checkout",
      ["Create customer", "Place order"],
      "Order is created",
    );
    expect(workflow.category).toBe("Workflow sequence");
    expect(serializeTestExport("gherkin", [workflow])).toContain(
      "Scenario: workflow - Workflow sequence",
    );
  });

  it("generates editable E2E drafts and Playwright handoff files", () => {
    const login = generateE2EFlow("Användaren loggar in och öppnar sin profil", "login", "sv");
    expect(login.title).toBe("E2E: Logga in och öppna rätt skyddad vy");
    expect(login.steps.length).toBeGreaterThanOrEqual(4);
    expect(login.expectedResults).toContain("autentiserad");

    const checkout = generateE2EFlow("Customer completes purchase", "checkout", "en");
    expect(checkout.title).toBe("E2E: Complete checkout and confirm the order");
    expect(checkout.steps.some((step) => step.includes("cart") || step.includes("order"))).toBe(
      true,
    );

    const auto = generateE2EFlow("User updates delivery address", "auto", "en");
    expect(auto.title).toBe("E2E: Update delivery address in the profile");

    const custom = generateE2EFlow("User updates delivery address", "custom", "en");
    expect(custom.title).toBe("E2E: Update delivery address in the profile");
    expect(custom.description).toContain("delivery address");
    expect(custom.expectedResults).toContain("User updates delivery address");
    expect(custom.steps.length).toBeGreaterThanOrEqual(3);

    const addressWithWrongTemplate = generateE2EFlow(
      "User updates the delivery address in their profile",
      "login",
      "en",
    );
    expect(addressWithWrongTemplate.title).toContain("delivery address");
    expect(
      addressWithWrongTemplate.steps.some(
        (step) => step.includes("profile") || step.includes("address"),
      ),
    ).toBe(true);
    expect(addressWithWrongTemplate.expectedResults).toContain("new synthetic delivery address");

    const scenario = {
      id: "scenario-test",
      title: "Login journey",
      description: "A complete login flow",
      preconditions: "A synthetic user exists",
      steps: ["Open sign-in", "Enter credentials", "Submit"],
      expectedResults: "The dashboard is displayed",
      actualResults: "",
      status: "draft" as const,
      datasetId: null,
      seed: 42,
      updatedAt: "2026-01-01T00:00:00Z",
    };
    const playwright = serializeScenarioAsPlaywright(scenario, "http://127.0.0.1:3000/", "en");
    expect(playwright).toContain("@playwright/test");
    expect(playwright).toContain("http://127.0.0.1:3000");
    expect(playwright).toContain("Open sign-in");
  });

  it("exports runnable suites, CI workflow, and JUnit results with quality-gate failures", () => {
    const cases = generateRuleTestCases(
      parseContractDocument(
        JSON.stringify({
          type: "object",
          required: ["quantity"],
          properties: { quantity: { type: "integer", minimum: 1, maximum: 5 } },
        }),
      ).rules,
    );
    const playwright = serializeTestExport("playwright", cases, "/api/orders");
    const cypress = serializeTestExport("cypress", cases, "/api/orders");
    const postman = JSON.parse(serializeTestExport("postman", cases, "/api/orders")) as {
      item: unknown[];
    };
    const action = serializeTestExport("github-actions", cases);
    const invalid = cases.find((testCase) => testCase.category === "Below minimum")!;
    const invalidRun = runContractTests(
      "Quantity API",
      parseContractDocument(
        JSON.stringify({
          type: "object",
          properties: { quantity: { type: "integer", minimum: 1 } },
        }),
      ).rules,
      [{ ...invalid, expectedValidation: "accept" }],
      100,
      0,
    );

    expect(playwright).toContain("request.fetch");
    expect(playwright).toContain("/api/orders");
    expect(cypress).toContain("cy.request");
    expect(postman.item.length).toBeGreaterThan(0);
    expect(action).toContain("upload-artifact@v4");
    expect(() => new Function(playwright.replace(/^import[^\n]*\n/, ""))).not.toThrow();
    expect(() => new Function(cypress)).not.toThrow();
    expect(invalidRun.gatePassed).toBe(false);
    const junit = serializeJUnit(invalidRun);
    expect(junit).toContain("<failure");
    expect(
      new DOMParser().parseFromString(junit, "application/xml").querySelector("parsererror"),
    ).toBeNull();
    expect(serializeTestExport("junit", cases, "/api/orders", invalidRun)).toContain("testsuite");
  });

  it("skips imported regex rules rather than executing untrusted patterns", () => {
    const [rule] = parseContractDocument(
      JSON.stringify({
        type: "object",
        properties: { code: { type: "string", pattern: "^(a+)+$" } },
      }),
    ).rules;
    expect(validateContractValue(rule!, "aaaa")).toBeNull();
    const reviewCase = generateRuleTestCases([rule!]).find(
      (testCase) => testCase.expectedValidation === "review",
    )!;
    const skippedRun = runContractTests("pattern", [rule!], [reviewCase], 0, 0);
    expect(skippedRun.skipped).toBe(1);
    expect(skippedRun.fieldCoverage).toBe(0);
    expect(skippedRun.gatePassed).toBe(false);
  });

  it("distinguishes optional null values from omitted and required properties", () => {
    const optionalString = parseContractDocument(
      JSON.stringify({
        type: "object",
        properties: { note: { type: "string" } },
      }),
    ).rules[0]!;
    const nullableString = parseContractDocument(
      JSON.stringify({
        type: "object",
        properties: { note: { type: ["string", "null"] } },
      }),
    ).rules[0]!;
    const requiredString = parseContractDocument(
      JSON.stringify({
        type: "object",
        required: ["note"],
        properties: { note: { type: "string" } },
      }),
    ).rules[0]!;

    expect(validateContractValue(optionalString, null)).toBe(false);
    expect(validateContractValue(nullableString, null)).toBe(true);
    expect(validateContractValue(requiredString, null, true)).toBe(false);
  });
});
