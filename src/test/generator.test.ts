import { describe, expect, it } from "vitest";
import { createDefaultConfig } from "@/lib/generator/defaults";
import { generateDataset } from "@/lib/generator/engine";
import { FLOWER_NAMES, FRUIT_NAMES } from "@/lib/generator/pools";
import { GENERATOR_CATEGORY_IDS } from "@/lib/generator/types";

describe("synthetic data generator", () => {
  it("uses only reserved test domains for generated personal emails", () => {
    const config = { ...createDefaultConfig("personal"), count: 100 };
    const dataset = generateDataset(config);
    const emails = dataset.tables.flatMap((table) =>
      table.rows
        .map((row) => row.email)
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
          typeof row.first_name === "string" &&
          FRUIT_NAMES.sv.includes(row.first_name) &&
          typeof row.last_name === "string" &&
          FLOWER_NAMES.sv.includes(row.last_name),
      ),
    ).toBe(true);
    expect(rows).toEqual(second.tables[0]!.rows);
  });
});
