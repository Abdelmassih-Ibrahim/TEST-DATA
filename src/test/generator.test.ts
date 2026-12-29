import { PRESET_TEMPLATES, templateSize } from "@/lib/generator/templates";
import type { ChaosConfig } from "@/lib/generator/types";
import { describe, expect, it } from "vitest";
import { createDefaultConfig } from "@/lib/generator/defaults";
import { generateDataset } from "@/lib/generator/engine";
import { serializeExport } from "@/lib/generator/exporters";
import { forgeBusinessScenario } from "@/lib/generator/scenario-forge";
import { FLOWER_NAMES, FRUIT_NAMES } from "@/lib/generator/pools";
import { GENERATOR_CATEGORY_IDS } from "@/lib/generator/types";

describe("synthetic data generator", () => {
  it("uses only reserved test domains for generated personal emails", () => {
    const config = { ...createDefaultConfig("personal"), count: 100 };
    const dataset = generateDataset(config);
    const emails = dataset.tables.flatMap((table) =>
      table.rows
        .map((row) => row["email"])
        .filter((email): email is string => typeof email === "string"),
    );

    expect(emails).toHaveLength(100);
    expect(emails.every((email) => /\.(test|example)$/.test(email))).toBe(true);
    expect(dataset.validation.reservedDomainsOnly).toBe(true);
  });

  it.each(GENERATOR_CATEGORY_IDS)("generates synthetic rows for the %s category", (category) => {
    const dataset = generateDataset({ ...createDefaultConfig(category), count: 12 });

    expect(dataset.tables[0]?.rows).toHaveLength(12);
    expect(dataset.validation.syntheticVerified).toBe(true);
  });

  it("can generate personal records without using personal-name pools", () => {
    const config = {
      ...createDefaultConfig("personal"),
      count: 30,
      nameStyle: "fruit-flower" as const,
      randomization: "deterministic" as const,
    };
    const first = generateDataset(config);
    const second = generateDataset(config);
    const rows = first.tables[0]!.rows;

    expect(
      rows.every(
        (row) =>
          typeof row["first_name"] === "string" &&
          FRUIT_NAMES.sv.includes(row["first_name"]) &&
          typeof row["last_name"] === "string" &&
          FLOWER_NAMES.sv.includes(row["last_name"]),
      ),
    ).toBe(true);
    expect(rows).toEqual(second.tables[0]!.rows);
  });

  it("keeps test phone values inside reserved ranges or clearly non-dialable", () => {
    const usRows = generateDataset({
      ...createDefaultConfig("personal"),
      country: "US",
      count: 100,
      nullPercentage: 0,
    }).tables[0]!.rows;
    const gbRows = generateDataset({
      ...createDefaultConfig("personal"),
      country: "GB",
      count: 100,
      nullPercentage: 0,
    }).tables[0]!.rows;
    const seRows = generateDataset({
      ...createDefaultConfig("personal"),
      country: "SE",
      count: 100,
      nullPercentage: 0,
    }).tables[0]!.rows;

    expect(usRows.every((row) => /^\+1 202-555-01\d{2}$/.test(String(row["phone"])))).toBe(true);
    expect(gbRows.every((row) => /^\+44 7700 900\d{3}$/.test(String(row["phone"])))).toBe(true);
    expect(seRows.every((row) => /^TEST-SE-\d{6}$/.test(String(row["phone"])))).toBe(true);
  });

  it("keeps insurance report dates on or after incident dates", () => {
    const rows = generateDataset({ ...createDefaultConfig("insurance"), count: 100 }).tables[0]!
      .rows;

    expect(rows.every((row) => String(row["reported_date"]) >= String(row["incident_date"]))).toBe(
      true,
    );
  });

  it("generates IoT readings outside the sensor range when marked out of range", () => {
    const rows = generateDataset({
      ...createDefaultConfig("iot"),
      count: 1000,
      randomization: "deterministic",
    }).tables[0]!.rows;
    const ranges: Record<string, [number, number]> = {
      temperature: [-10, 45],
      humidity: [10, 95],
      pressure: [80, 120],
      vibration: [0, 30],
    };
    const outOfRangeRows = rows.filter((row) => row["quality"] === "out_of_range");

    expect(outOfRangeRows.length).toBeGreaterThan(0);
    expect(
      outOfRangeRows.every((row) => {
        const [min, max] = ranges[String(row["sensor_type"])]!;
        return Number(row["reading_value"]) < min || Number(row["reading_value"]) > max;
      }),
    ).toBe(true);
  });

  it("declares and validates the generated customer, order and transaction relationships", () => {
    const config = {
      ...createDefaultConfig("ecommerce"),
      count: 3,
      nullPercentage: 0,
      randomization: "deterministic" as const,
      relational: {
        enabled: true,
        ordersPerCustomer: 2,
        transactionsPerOrder: 2,
      },
    };
    const dataset = generateDataset(config);

    expect(dataset.tables.map((table) => table.name)).toEqual([
      "synthetic_customers",
      "synthetic_orders",
      "synthetic_transactions",
    ]);
    expect(dataset.integrity?.relationships).toHaveLength(3);
    expect(
      dataset.integrity?.relationships.every((relationship) => relationship.status === "pass"),
    ).toBe(true);
    expect(
      dataset.integrity?.checks
        .filter((check) => check.id.startsWith("primary:"))
        .every((check) => check.status === "pass"),
    ).toBe(true);

    const sql = serializeExport(dataset, "sql", 0, undefined, {
      dialect: "sqlite",
      allTables: true,
    });
    expect(sql).toContain('PRIMARY KEY ("customer_id")');
    expect(sql).toContain(
      'FOREIGN KEY ("customer_id") REFERENCES "synthetic_customers" ("customer_id")',
    );
  });

  it("injects deterministic chaos and reports the integrity failures it creates", () => {
    const config = {
      ...createDefaultConfig("ecommerce"),
      count: 4,
      nullPercentage: 0,
      randomization: "deterministic" as const,
      relational: {
        enabled: true,
        ordersPerCustomer: 2,
        transactionsPerOrder: 2,
      },
    };
    const chaos: ChaosConfig = {
      intensity: 30,
      enabled: [
        "missing_values",
        "duplicate_identifiers",
        "invalid_formats",
        "extreme_values",
        "broken_relationships",
        "inconsistent_timestamps",
      ],
    };
    const first = generateDataset(config, chaos);
    const second = generateDataset(config, chaos);

    expect(first.tables).toEqual(second.tables);
    expect(first.chaos?.outcomes).toEqual(second.chaos?.outcomes);
    expect(first.chaos?.outcomes.every((outcome) => outcome.affected > 0)).toBe(true);
    expect(first.validation.nullCells).toBeGreaterThan(0);
    expect(
      first.integrity?.checks.some(
        (check) => check.id.startsWith("primary:") && check.status === "fail",
      ),
    ).toBe(true);
    expect(
      first.integrity?.relationships.some((relationship) => relationship.orphanReferences > 0),
    ).toBe(true);
    expect(
      first.integrity?.checks.some(
        (check) => check.id.startsWith("format:") && check.status === "fail",
      ),
    ).toBe(true);
    expect(
      first.integrity?.checks.some(
        (check) => check.id === "extreme-values" && check.status === "fail",
      ),
    ).toBe(true);
    expect(
      first.integrity?.checks.some((check) => check.id === "date-range" && check.status === "fail"),
    ).toBe(true);
  });

  it("reports relationship corruption as unavailable when the generator has no declared foreign keys", () => {
    const config = {
      ...createDefaultConfig("personal"),
      count: 4,
      relational: {
        enabled: false,
        ordersPerCustomer: 2,
        transactionsPerOrder: 1,
      },
    };
    const dataset = generateDataset(config, {
      intensity: 40,
      enabled: ["broken_relationships"],
    });

    expect(dataset.integrity?.relationships).toHaveLength(0);
    expect(dataset.chaos?.outcomes[0]?.affected).toBe(0);
    expect(dataset.chaos?.outcomes[0]?.unavailableReason).toMatch(/foreign keys/i);
  });

  it("maps supported scenario requirements and calls out unsupported business events", () => {
    const model = forgeBusinessScenario(
      "A customer orders three products, cancels one, receives a partial refund and makes another purchase.",
      "en",
    );

    expect(model?.config.count).toBe(1);
    expect(model?.config.relational.ordersPerCustomer).toBe(2);
    expect(model?.entities.map((entity) => entity.tableName)).toEqual([
      "synthetic_customers",
      "synthetic_orders",
      "synthetic_transactions",
    ]);
    expect(model?.relationships).toHaveLength(3);
    expect(model?.limitations).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/refund/i),
        expect.stringMatching(/cancellation/i),
        expect.stringMatching(/products are fields/i),
      ]),
    );
    expect(model?.candidates).toHaveLength(3);
  });
});

describe("template preview", () => {
  it.each(PRESET_TEMPLATES)("reports the actual table and row counts for $id", (preset) => {
    const dataset = generateDataset({
      ...createDefaultConfig(preset.category),
      ...preset.config,
      randomization: "deterministic",
    });
    expect(templateSize(preset)).toEqual({
      rows: dataset.validation.totalRows,
      tables: dataset.tables.length,
    });
  });
});

describe("reopening generated data", () => {
  it.each(GENERATOR_CATEGORY_IDS)("replays %s from its recorded settings", (category) => {
    const input = { ...createDefaultConfig(category), count: 8 };
    const first = generateDataset(input, {
      intensity: 35,
      enabled: ["missing_values", "broken_relationships"],
    });
    const saved = JSON.parse(JSON.stringify(first.config));
    const replay = generateDataset(saved);
    expect(input.randomization).toBe("balanced");
    expect(saved.randomization).toBe("deterministic");
    expect(replay.tables).toEqual(first.tables);
    expect(replay.chaos).toEqual(first.chaos);
    expect(replay.validation).toEqual(first.validation);
    expect(JSON.parse(serializeExport(first, "api-json")).meta).toMatchObject({
      seed: saved.seed,
      generatorVersion: "1.0.0",
      configVersion: 1,
    });
  });
});

it("validates renamed birth dates against ages and still detects injected date errors", () => {
  const config = createDefaultConfig("personal");
  config.fields.find((field) => field.key === "date_of_birth")!.customName = "dob";
  const clean = generateDataset(config);
  const invalid = generateDataset(clean.config, {
    intensity: 20,
    enabled: ["inconsistent_timestamps"],
  });
  const dates = (data: typeof clean) =>
    data.integrity?.checks.find((check) => check.id === "date-range");
  expect(dates(clean)).toMatchObject({ status: "pass", affected: 0 });
  expect(dates(invalid)).toMatchObject({ status: "fail", affected: 10 });
});
