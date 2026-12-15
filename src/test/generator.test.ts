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

    expect(usRows.every((row) => /^\+1 202-555-01\d{2}$/.test(String(row.phone)))).toBe(true);
    expect(gbRows.every((row) => /^\+44 7700 900\d{3}$/.test(String(row.phone)))).toBe(true);
    expect(seRows.every((row) => /^TEST-SE-\d{6}$/.test(String(row.phone)))).toBe(true);
  });

  it("keeps insurance report dates on or after incident dates", () => {
    const rows = generateDataset({ ...createDefaultConfig("insurance"), count: 100 }).tables[0]!
      .rows;

    expect(rows.every((row) => String(row.reported_date) >= String(row.incident_date))).toBe(true);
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
    const outOfRangeRows = rows.filter((row) => row.quality === "out_of_range");

    expect(outOfRangeRows.length).toBeGreaterThan(0);
    expect(
      outOfRangeRows.every((row) => {
        const [min, max] = ranges[String(row.sensor_type)]!;
        return Number(row.reading_value) < min || Number(row.reading_value) > max;
      }),
    ).toBe(true);
  });
});
